"""Pack cached T6 outputs of a manifest into arrays for training and scoring.

For every proposal: 361 features, T6 scores, a label per drum and optional context features.
Label rule (per drum): for every true hit the nearest proposal within 50 ms is positive (1);
other proposals within 30 ms of a true hit are ignored (-1); all the rest are negative (0).
"""
from __future__ import annotations
import json
from pathlib import Path
import numpy as np
from .data import manifest, labels, cached, CACHE
from .match import CLASSES

PACKS = Path("/home/user/drums-data/packs")
POS, IGN = 0.05, 0.03


def proposal_labels(times, lab):
    """times: sorted proposal times. Returns int8 (n, 3): 1 positive, 0 negative, -1 ignore."""
    n = len(times)
    y = np.zeros((n, 3), dtype=np.int8)
    if n == 0:
        return y
    for k, c in enumerate(CLASSES):
        hits = np.asarray(lab[c], dtype=np.float64)
        if len(hits) == 0:
            continue
        j = np.searchsorted(times, hits)
        j0, j1 = np.clip(j - 1, 0, n - 1), np.clip(j, 0, n - 1)
        near = np.where(np.abs(times[j0] - hits) <= np.abs(times[j1] - hits), j0, j1)
        # ignore zone first, then positives on top
        lo = np.searchsorted(times, hits - IGN, side="left")
        hi = np.searchsorted(times, hits + IGN, side="right")
        for a, b in zip(lo, hi):
            y[a:b, k] = -1
        ok = np.abs(times[near] - hits) <= POS
        y[near[ok], k] = 1
    return y


# ---- context features from the 24-band spectrogram (5 ms frames) --------------------------------
PRE = [(-1.0, -0.6), (-0.6, -0.3), (-0.3, -0.15), (-0.15, -0.05), (-0.05, -0.01)]
POST = [(0.0, 0.03), (0.03, 0.08), (0.08, 0.16), (0.16, 0.30)]
REF = (0.0, 0.08)
NB = 12                     # 24 bands pooled in pairs
CONTEXT = {                 # name -> pre windows used (post windows and level always used)
    "c03": PRE[2:], "c06": PRE[1:], "c10": PRE[0:],
}


def context_dim(name):
    return NB * (len(CONTEXT[name]) + len(POST) + 1)


def context(bands, frames, name):
    """bands: float (T, 24) log band levels. Returns float32 (n, dim).
    Per pooled band: mean level in each window minus the level right at the hit (0..80 ms), divided by 4;
    plus the hit level minus the median level of the whole item, divided by 4."""
    b = bands.astype(np.float32).reshape(len(bands), NB, 2).mean(axis=2)
    T = len(b)
    cs = np.concatenate([np.zeros((1, NB), np.float32), np.cumsum(b, axis=0, dtype=np.float64).astype(np.float64)])
    f = np.asarray(frames, dtype=np.int64)

    def mean(a, e):
        lo = np.clip(f + int(round(a * 200)), 0, T)
        hi = np.clip(f + int(round(e * 200)), 0, T)
        cnt = np.maximum(hi - lo, 1)[:, None]
        return ((cs[hi] - cs[lo]) / cnt).astype(np.float32), (hi > lo)

    ref, _ = mean(*REF)
    cols = []
    for a, e in list(CONTEXT[name]) + POST:
        m, ok = mean(a, e)
        d = np.where(ok[:, None], m - ref, 0.0)
        cols.append(np.clip(d / 4.0, -2.0, 2.0))
    med = np.median(b, axis=0, keepdims=True) if T else np.zeros((1, NB), np.float32)
    cols.append(np.clip((ref - med) / 4.0, -2.0, 2.0))
    return np.concatenate(cols, axis=1).astype(np.float32)


def load_bands(item_id):
    return np.fromfile(str(CACHE / item_id) + ".b.f16", dtype=np.float16).reshape(-1, 24)


def pack(name, items=None, force=False):
    """Pack one manifest. Returns dict of arrays (also saved as PACKS/<name>.npz)."""
    f = PACKS / f"{name}.npz"
    if f.exists() and not force and items is None:
        return dict(np.load(f, allow_pickle=False))
    items = manifest(name) if items is None else items
    X, P, Y, F, I, C = [], [], [], [], [], {k: [] for k in CONTEXT}
    ids = []
    for n, item in enumerate(items):
        it = cached(item)
        ids.append(item["id"])
        X.append(it.x.astype(np.float16))
        P.append(it.p)
        F.append(it.frames)
        Y.append(proposal_labels(it.times, labels(item)))
        I.append(np.full(len(it.frames), n, dtype=np.int32))
        bands = load_bands(item["id"])
        for k in CONTEXT:
            C[k].append(context(bands, it.frames, k).astype(np.float16))
    out = dict(x=np.concatenate(X), p=np.concatenate(P), y=np.concatenate(Y), frames=np.concatenate(F),
               item=np.concatenate(I), ids=np.array(ids))
    for k in CONTEXT:
        out[k] = np.concatenate(C[k])
    PACKS.mkdir(parents=True, exist_ok=True)
    np.savez(f, **out)
    return out


if __name__ == "__main__":
    import sys
    for name in sys.argv[1:]:
        d = pack(name, force=True)
        print(name, d["x"].shape, "positives", (d["y"] == 1).sum(axis=0), "ignored", (d["y"] == -1).sum(axis=0))
