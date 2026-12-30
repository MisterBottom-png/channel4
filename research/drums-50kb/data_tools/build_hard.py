"""Build "hard case" training mixes from data that may be trained on. Writes manifests only (no audio is saved).

  hard_mix    drums of one source over music of another source, drums at a random level (-20 .. +3 dB RMS)
  hard_ring   a drum excerpt (half of them with music) plus 1-3 loud single cymbal hits that keep ringing
  hard_quiet  a drum excerpt (half of them with music) plus 3-8 quiet single snare hits (ghost-note level)

Sources (all training-allowed): E-GMD part, IDMT, Slakh drum stems, MDB development drum stems;
music = Slakh without drums, Slakh bass, MDB development songs without drums.
Single hits = "train" fold of the public sample banks (rusty, unruly, vcsl) in /home/user/drums-data/lab.
Rules: an item uses at most ONE MDB song (stored in tags.mdb_song so song folds stay clean); locked MDB songs,
the development kits (gogodze, wilkinson), the kit-reserve kits and ENST are never used.

Usage: python data_tools/build_hard.py [--mix 600] [--ring 400] [--quiet 300] [--seed 50000]
"""
from __future__ import annotations
import argparse, json, sys
from pathlib import Path
import numpy as np
import soundfile as sf

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
MAN = Path("/home/user/drums-data/manifests")
LAB = Path("/home/user/drums-data/lab")
SPLIT = json.load(open(Path(__file__).resolve().parents[1] / "splits" / "mdb_split.json"))
SECONDS = 20.0


def load(name):
    f = MAN / f"{name}.json"
    return json.load(open(f)) if f.exists() else []


def one_shots(kind):
    """Train-fold single hits of one kind: list of (path, bank)."""
    out = []
    for stock in ("percussion/stock", "ghost/stock", "quiet/material"):
        inv = json.load(open(LAB / stock / "inventory.json"))
        for r in inv["rows"]:
            if r["fold"] == "train" and r["kind"] == kind:
                out.append((str(LAB / stock / f"{r['key']}.f32"), r["bank"]))
    assert out and all(Path(p).exists() for p, _ in out), kind
    return sorted(set(out))


def rms_of(item, start, dur):
    """RMS and peak of a cut of a source item (quick read, no resampling; files of one item share a sample rate)."""
    s0 = (item.get("start") or 0.0) + start
    tot = None
    for a in item["audio"]:
        info = sf.info(a["path"])
        x, _ = sf.read(a["path"], start=int(round(s0 * info.samplerate)), frames=int(round(dur * info.samplerate)),
                       dtype="float32", always_2d=True)
        x = x.mean(axis=1) * float(a.get("gain", 1.0))
        if tot is None:
            tot = x
        else:
            n = min(len(tot), len(x))
            tot = tot[:n] + x[:n]
    if tot is None or len(tot) == 0:
        return 0.0, 0.0
    return float(np.sqrt((tot ** 2).mean())), float(np.abs(tot).max())


def cut(item, rng, seconds=SECONDS):
    length = float(item["length"])
    dur = min(seconds, length)
    start = float(rng.uniform(0, length - dur)) if length > dur else 0.0
    return start, dur


def entries(item, start, dur, gain):
    """Audio entries for a cut of a source item (the source may itself be a sum of files)."""
    base = item.get("start") or 0.0
    return [dict(path=a["path"], gain=float(a.get("gain", 1.0)) * gain, start=base + start, duration=dur, offset=0.0)
            for a in item["audio"]]


def events(item, start, dur):
    return [[round(e[0] - start, 6), e[1], e[2], e[3]] for e in item["events"] if start <= e[0] < start + dur]


def mdb_song(item):
    return item["kit"] if item["group"].startswith("mdb/") else None


def build(kind, count, seed, drums, music, cymbals, snares):
    rng = np.random.default_rng(seed)
    out = []
    n = 0
    while len(out) < count:
        n += 1
        d = drums[rng.integers(len(drums))]
        ds, dd = cut(d, rng)
        drms, dpeak = rms_of(d, ds, dd)
        if drms < 1e-4:
            continue
        ev = events(d, ds, dd)
        if kind == "mix" and len(ev) < 4:
            continue
        audio = entries(d, ds, dd, 1.0)
        tags = dict(kind=kind, drums=d["id"], drum_start=round(ds, 3))
        song = mdb_song(d)
        with_music = kind == "mix" or rng.random() < 0.5
        if with_music:
            pool = [m for m in music if not (song and mdb_song(m))]      # at most one MDB song per item
            m = pool[rng.integers(len(pool))]
            ms, md = cut(m, rng, dd)
            mrms, _ = rms_of(m, ms, md)
            if mrms < 1e-4:
                continue
            ratio = float(rng.uniform(-20.0, 3.0))                       # drum RMS against music RMS, in dB
            g = drms / (mrms * 10 ** (ratio / 20))
            scale = 1.0 / max(1.0, g)                                    # never boost the music above its own level
            audio = entries(d, ds, dd, scale) + entries(m, ms, md, g * scale)
            dpeak *= scale
            song = song or mdb_song(m)
            tags.update(music=m["id"], music_start=round(ms, 3), drum_db=round(ratio, 2))
        if kind == "ring":
            k = int(rng.integers(1, 4))
            times = np.sort(rng.uniform(0.3, max(0.4, dd - 1.5), size=k))
            for t in times:
                path, bank = cymbals[rng.integers(len(cymbals))]
                g = float(rng.uniform(0.5, 1.2)) * max(dpeak, 0.05)       # single hits are peak-normalised below
                audio.append(dict(path=path, raw48=1, gain=g / peak_of(path), offset=float(t), start=0.0))
                ev.append([round(float(t) + onset_of(path), 6), "cymbal", f"ring:{bank}", None])
            tags["ring"] = [round(float(t), 3) for t in times]
        if kind == "quiet":
            k = int(rng.integers(3, 9))
            times = np.sort(rng.uniform(0.3, max(0.4, dd - 0.5), size=k))
            for t in times:
                path, bank = snares[rng.integers(len(snares))]
                g = float(10 ** (rng.uniform(-30.0, -14.0) / 20)) * max(dpeak, 0.05)
                audio.append(dict(path=path, raw48=1, gain=g / peak_of(path), offset=float(t), start=0.0))
                ev.append([round(float(t) + onset_of(path), 6), "snare", f"quiet:{bank}", None])
            tags["quiet"] = [round(float(t), 3) for t in times]
        ev.sort(key=lambda e: e[0])
        if song:
            tags["mdb_song"] = song
        out.append(dict(id=f"hard_{kind}/{len(out):05d}", dataset=f"hard_{kind}", group=f"hard_{kind}/{len(out):05d}",
                        kit=d.get("kit"), audio=audio, start=None, duration=None, length=round(dd, 6), has_drums=True,
                        events=ev, tags=tags))
    return out


_PEAK, _ONSET = {}, {}


def _scan(path):
    x = np.fromfile(path, dtype="<f4")
    peak = float(np.abs(x).max())
    first = int(np.argmax(np.abs(x) >= 0.1 * peak))                      # first sample at 10 % of the peak = the hit time
    _PEAK[path], _ONSET[path] = max(peak, 1e-6), first / 48000.0


def peak_of(path):
    if path not in _PEAK:
        _scan(path)
    return _PEAK[path]


def onset_of(path):
    if path not in _ONSET:
        _scan(path)
    return _ONSET[path]


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--mix", type=int, default=600)
    ap.add_argument("--ring", type=int, default=400)
    ap.add_argument("--quiet", type=int, default=300)
    ap.add_argument("--seed", type=int, default=50000)
    a = ap.parse_args()
    dev = set(SPLIT["development"])
    mdb_ok = lambda it: it["kit"] in dev
    drums = load("egmd") + load("idmt") + load("slakh_drums") + [i for i in load("mdb_drum_only") if mdb_ok(i)]
    music = load("slakh_nodrums") + load("slakh_bass") + [i for i in load("mdb_no_drums") if mdb_ok(i)]
    drums = [d for d in drums if d["length"] >= 4.0]
    music = [m for m in music if m["length"] >= SECONDS]
    for it in drums + music:
        assert it["dataset"] in ("egmd", "idmt", "mdb") or it["dataset"].startswith("slakh"), it["dataset"]
        assert not (it["dataset"] == "mdb" and it["kit"] in SPLIT["locked"])
    cymbals, snares = one_shots("cymbals"), one_shots("snare")
    assert all(b in ("rusty", "unruly", "vcsl") for _, b in cymbals + snares)
    info = dict(licence="mixes of: E-GMD (CC BY 4.0), IDMT-SMT-Drums (CC BY-NC-ND 4.0, research use), Slakh2100 (CC BY 4.0), "
                        "MDB Drums (CC BY-NC-SA 4.0), sample banks rusty/unruly/vcsl (CC0)",
                source="research/drums-50kb/data_tools/build_hard.py", seed=a.seed,
                sources=dict(drums=len(drums), music=len(music), cymbal_hits=len(cymbals), snare_hits=len(snares)))
    for k, (kind, count) in enumerate((("mix", a.mix), ("ring", a.ring), ("quiet", a.quiet))):
        items = build(kind, count, a.seed + k, drums, music, cymbals, snares)
        json.dump(items, open(MAN / f"hard_{kind}.json", "w"))
        json.dump(dict(info, items=len(items), minutes=round(sum(i["length"] for i in items) / 60, 1)),
                  open(MAN / f"hard_{kind}.info.json", "w"), indent=1)
        ev = [e[1] for i in items for e in i["events"]]
        print(f"hard_{kind}: {len(items)} items, {sum(i['length'] for i in items) / 60:.1f} min, "
              f"kick {ev.count('kick')}, snare {ev.count('snare')}, cymbal {ev.count('cymbal')}, "
              f"with an MDB song {sum('mdb_song' in i['tags'] for i in items)}")
