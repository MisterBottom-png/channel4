"""One experiment = one recipe (data + network), run with 5 song folds and several seeds.

Everything is scored from the saved model files (INT8), never from the float network.
Results go to /home/user/drums-data/runs/<name>/.
"""
from __future__ import annotations
import json, os, time, hashlib
from pathlib import Path
from multiprocessing import Pool
import numpy as np
from . import sd50
from .data import manifest, SPLIT
from .evalset import EvalSet, pooled_f1, per_class_f1
from .match import CLASSES
from .net import train, gain_codes, shift_codes
from .pack import pack, context_dim

RUNS = Path("/home/user/drums-data/runs")
STORE = Path("/home/user/drums-data/store")
NEVER_TRAIN = ("kit-reserve", "add-dev", "kit-dev", "enst")     # dataset name prefixes that must never be trained on
FP_LIMIT = 6.0                                                    # false hits per minute on development music without drums
T6_BYTES = None


def folds():
    """5 folds of 3 development songs, fixed."""
    dev = sorted(SPLIT["development"])
    order = np.random.default_rng(50000).permutation(len(dev))
    return [[dev[i] for i in order[k::5]] for k in range(5)]


def t6_bytes():
    import base64
    f = Path(__file__).resolve().parents[3] / "scripts/research/listening/triple/candidate.json"
    return base64.b64decode(json.load(open(f))["data"])


def song_of(item):
    """The MDB song an item comes from (its own song, or the one mixed into a "hard case" item), else None."""
    if item["group"].startswith("mdb/"):
        return item["kit"]
    return (item.get("tags") or {}).get("mdb_song")


def features(d, recipe, rows=slice(None)):
    """Input columns for a pack: 361 features [+ context] [+ T6 log-odds / 14]."""
    cols = [d["x"][rows]]
    if recipe.get("context"):
        cols.append(d[recipe["context"]][rows])
    if recipe.get("t6"):
        p = np.clip(d["p"][rows].astype(np.float64), 1e-12, 1 - 1e-12)
        cols.append((np.clip(np.log(p / (1 - p)), -14, 14) / 14).astype(np.float16))
    return np.concatenate(cols, axis=1) if len(cols) > 1 else cols[0]


def input_dim(recipe):
    return 361 + (context_dim(recipe["context"]) if recipe.get("context") else 0) + (3 if recipe.get("t6") else 0)


def build_store(recipe):
    """Concatenate all training sources into memory-mapped arrays (shared by the worker processes)."""
    key = hashlib.sha1(json.dumps([recipe["sources"], recipe.get("context"), recipe.get("t6", False)], sort_keys=True).encode()).hexdigest()[:16]
    folder = STORE / key
    meta = folder / "meta.json"
    if meta.exists():
        return folder, json.load(open(meta))
    folder.mkdir(parents=True, exist_ok=True)
    locked = set(SPLIT["locked"])
    dev = sorted(SPLIT["development"])
    xs, ys, ws, songs = [], [], [], []
    info = []
    for name, mass in recipe["sources"]:
        assert not any(name.startswith(p) for p in NEVER_TRAIN), name
        d = pack(name)
        items = manifest(name)
        assert not any(any(it["dataset"].startswith(p) for p in NEVER_TRAIN) for it in items)
        song = np.array([(-2 if song_of(it) in locked else dev.index(song_of(it))) if song_of(it) else -1 for it in items])
        row_song = song[d["item"]]
        keep = row_song != -2                                     # locked songs never enter a training store
        x = features(d, recipe)[keep]
        xs.append(x); ys.append(d["y"][keep]); songs.append(row_song[keep])
        ws.append(np.full(keep.sum(), mass / max(1, keep.sum())))
        info.append(dict(source=name, mass=mass, rows=int(keep.sum()), positives=(d["y"][keep] == 1).sum(axis=0).tolist()))
    n = sum(len(x) for x in xs)
    dim = xs[0].shape[1]
    X = np.lib.format.open_memmap(folder / "x.npy", mode="w+", dtype=np.float16, shape=(n, dim))
    o = 0
    for x in xs:
        X[o:o + len(x)] = x
        o += len(x)
    X.flush()
    np.save(folder / "y.npy", np.concatenate(ys))
    np.save(folder / "w.npy", np.concatenate(ws).astype(np.float64))
    np.save(folder / "song.npy", np.concatenate(songs).astype(np.int16))
    m = dict(rows=n, dim=dim, sources=info)
    json.dump(m, open(meta, "w"), indent=1)
    return folder, m


_EVAL = {}


def eval_sets(recipe, held):
    """Scoring sets for one fold: held-out development songs + the development kits."""
    out = {}
    for kind in ("drum_only", "full_mix", "no_drums"):
        out[kind] = EvalSet(f"mdb_{kind}", keep=lambda it: it["kit"] in held)
    for name in recipe.get("dev_kits", ["add-dev", "kit-dev"]):
        if name not in _EVAL:
            _EVAL[name] = EvalSet(name)
        out[name] = _EVAL[name]
    return out


def model_scores(model, es, recipe):
    d = es.d
    idx = es.index
    ctx = d[model.context][idx].astype(np.float64) if model.context else None
    p = d["p"][idx] if model.t6 is not None else None
    return model.scores(d["x"][idx].astype(np.float64), ctx, p).astype(np.float32)


def run_fold(args):
    recipe, seed, fold, out = args
    out = Path(out)
    tag = f"s{seed}f{fold}"
    done = out / f"{tag}.done"
    if done.exists():
        return tag
    t0 = time.time()
    folder, meta = build_store(recipe)
    X = np.load(folder / "x.npy", mmap_mode="r")
    Y = np.load(folder / "y.npy")
    w = np.load(folder / "w.npy")
    song = np.load(folder / "song.npy")
    dev = sorted(SPLIT["development"])
    held = folds()[fold] if fold >= 0 else []                       # fold -1 = train on all development songs
    prob = w * ~np.isin(song, [dev.index(s) for s in held])
    assert prob.sum() > 0
    rng = np.random.default_rng(1000 * seed + fold + 7)
    usable = np.flatnonzero(prob > 0)
    sample = np.sort(rng.choice(usable, size=min(len(usable), 200000), replace=False))
    xs = np.asarray(X[sample], dtype=np.float32)
    shift = shift_codes(xs.mean(axis=0))
    gain = gain_codes(xs.std(axis=0))
    dim = meta["dim"]
    if recipe.get("specialists"):                                   # one small network per drum
        nets = [[dim] + list(recipe["specialists"]) + [1] for _ in range(3)]
    else:
        nets = [[dim] + list(recipe["hidden"]) + [3]]
    skip_cols = [dim - 3, dim - 2, dim - 1] if recipe.get("t6") else None
    net = train(X, Y, prob, nets, shift=shift.astype(np.float32) / 32, gain=2.0 ** (gain.astype(np.float32) / 8),
                skip_cols=skip_cols, relu=recipe.get("relu", False), epochs=recipe.get("epochs", 30),
                epoch_rows=recipe.get("epoch_rows", 200000), batch=recipe.get("batch", 512), lr=recipe.get("lr", 2e-3),
                wd=recipe.get("wd", 1e-4), pos_weight=recipe.get("pos_weight", (2.0, 2.0, 2.0)), seed=1000 * seed + fold)
    path = out / f"{tag}.json"
    size = sd50.write(path, net.export(), shift, gain, cuts=[0.5, 0.5, 0.5], gaps=[0.070, 0.040, 0.026],
                      relu=recipe.get("relu", False), context=recipe.get("context"),
                      t6=t6_bytes() if recipe.get("t6") else None,
                      skip=net.skip_value().detach().numpy() if recipe.get("t6") else None)
    model = sd50.Model(path)                                       # read the saved file back; all scores come from it
    if fold >= 0:
        for name, es in eval_sets(recipe, held).items():
            np.save(out / f"{tag}.{name}.npy", model_scores(model, es, recipe))
    json.dump(dict(bytes=size, packed=model.packed, seconds=time.time() - t0, rows=int((prob > 0).sum())), open(done, "w"))
    return tag


GRID = np.round(np.concatenate([np.arange(0.04, 0.2, 0.02), np.arange(0.2, 0.96, 0.05),
                                [0.97, 0.98, 0.99, 0.995, 0.998, 0.999]]), 3)


def load_cv(recipe, out, seed):
    """Per fold: scoring sets and the saved scores of that fold's model."""
    data = []
    for k, held in enumerate(folds()):
        es = eval_sets(recipe, held)
        data.append({name: (e, e.split(np.load(Path(out) / f"s{seed}f{k}.{name}.npy"))) for name, e in es.items()})
    return data


def measure(data, cuts, gaps, kits=("add-dev", "kit-dev"), classes=(0, 1, 2)):
    """Counts over all folds. Returns dict name -> [3 drums, 3]; kit counts are summed over the 5 fold models."""
    out = {}
    for name in ("drum_only", "full_mix", "no_drums") + tuple(kits):
        tot = np.zeros((3, 3), dtype=np.int64)
        for fold in data:
            e, s = fold[name]
            tot += e.counts(s, cuts, gaps, classes=classes).sum(axis=0)
        out[name] = tot
    return out


def summary(data, cuts, gaps, kits=("add-dev", "kit-dev")):
    c = measure(data, cuts, gaps, kits)
    minutes = sum(fold["no_drums"][0].length.sum() for fold in data) / 60
    kit = sum(c[k] for k in kits) if kits else np.zeros((3, 3), dtype=np.int64)
    r = dict(drum_only=pooled_f1(c["drum_only"]), full_mix=pooled_f1(c["full_mix"]), kits=pooled_f1(kit),
             fp_per_min=float(c["no_drums"][:, 1].sum() / minutes),
             fp_per_min_class=(c["no_drums"][:, 1] / minutes).tolist(),
             drum_only_class=per_class_f1(c["drum_only"]), full_mix_class=per_class_f1(c["full_mix"]), kits_class=per_class_f1(kit))
    r["S"] = (r["drum_only"] + r["full_mix"] + r["kits"]) / 3 if kits else (r["drum_only"] + r["full_mix"]) / 2
    return r


def choose_cuts(data, gaps, kits=("add-dev", "kit-dev"), limit=FP_LIMIT):
    """Pick one cutoff per drum: best S inside the false-hit limit, over every combination of GRID values.
    If no combination meets the limit, take the one with the fewest false hits (ties: best S)."""
    minutes = sum(fold["no_drums"][0].length.sum() for fold in data) / 60
    names = ("drum_only", "full_mix", "no_drums") + tuple(kits)
    G = len(GRID)
    tab = {name: np.zeros((3, G, 3)) for name in names}           # [drum, grid value, (tp, fp, fn)]
    for j, g in enumerate(GRID):
        m = measure(data, [float(g)] * 3, gaps, kits)
        for name in names:
            tab[name][:, j] = m[name]

    def f1_all(t):                                                # pooled F1 for every (i, j, k) combination
        c = t[0][:, None, None, :] + t[1][None, :, None, :] + t[2][None, None, :, :]
        tp, fp, fn = c[..., 0], c[..., 1], c[..., 2]
        return 2 * tp / np.maximum(2 * tp + fp + fn, 1)

    parts = [f1_all(tab["drum_only"]), f1_all(tab["full_mix"])]
    if kits:
        parts.append(f1_all(sum(tab[k] for k in kits)))
    S = sum(parts) / len(parts)
    f = tab["no_drums"][:, :, 1]
    FP = (f[0][:, None, None] + f[1][None, :, None] + f[2][None, None, :]) / minutes
    ok = FP <= limit
    if ok.any():
        i = np.unravel_index(np.argmax(np.where(ok, S, -1.0)), S.shape)
    else:
        low = FP <= FP.min() + 1e-9
        i = np.unravel_index(np.argmax(np.where(low, S, -1.0)), S.shape)
    return [float(GRID[j]) for j in i]


def run(recipe, seeds=(1, 2, 3), procs=4, final=True):
    out = RUNS / recipe["name"]
    out.mkdir(parents=True, exist_ok=True)
    json.dump(recipe, open(out / "recipe.json", "w"), indent=1)
    build_store(recipe)
    for name in recipe.get("dev_kits", ["add-dev", "kit-dev"]) + ["mdb_drum_only", "mdb_full_mix", "mdb_no_drums"]:
        pack(name)
    jobs = [(recipe, s, k, str(out)) for s in seeds for k in range(5)]
    if final:
        jobs.append((recipe, seeds[0], -1, str(out)))
    with Pool(procs) as pool:
        for tag in pool.imap_unordered(run_fold, jobs):
            pass
    gaps = recipe.get("gaps", [0.070, 0.040, 0.026])
    kits = tuple(recipe.get("dev_kits", ["add-dev", "kit-dev"]))
    res = {}
    for s in seeds:
        data = load_cv(recipe, out, s)
        cuts = choose_cuts(data, gaps, kits)
        r = summary(data, cuts, gaps, kits)
        r["cuts"] = cuts
        r["at_half"] = summary(data, [0.5, 0.5, 0.5], gaps, kits)
        res[str(s)] = r
    keys = ("S", "drum_only", "full_mix", "kits", "fp_per_min")
    agg = {k: dict(mean=float(np.mean([res[str(s)][k] for s in seeds])),
                   worst=float((np.max if k == "fp_per_min" else np.min)([res[str(s)][k] for s in seeds]))) for k in keys}
    done = json.load(open(out / f"s{seeds[0]}f0.done"))
    result = dict(name=recipe["name"], bytes=done["bytes"], seeds=res, summary=agg)
    json.dump(result, open(out / "result.json", "w"), indent=1)
    return result


def line(result):
    a = result["summary"]
    return (f"{result['name']:28s} {result['bytes']:6d} B  S {100 * a['S']['mean']:.2f} (worst {100 * a['S']['worst']:.2f})  "
            f"drum_only {100 * a['drum_only']['mean']:.2f} ({100 * a['drum_only']['worst']:.2f})  "
            f"full_mix {100 * a['full_mix']['mean']:.2f} ({100 * a['full_mix']['worst']:.2f})  "
            f"kits {100 * a['kits']['mean']:.2f} ({100 * a['kits']['worst']:.2f})  "
            f"no-drum FP/min {a['fp_per_min']['mean']:.2f} (worst {a['fp_per_min']['worst']:.2f})")
