"""Event matching and scores.

Hits are matched one-to-one, per drum, inside a time window (default 50 ms).
For two sorted lists on a time line the simple two-pointer walk below gives
the largest possible number of one-to-one pairs, so no better matching exists.
"""
from __future__ import annotations
import numpy as np

CLASSES = ("kick", "snare", "cymbal")


def match(ref, est, window=0.05):
    """Return list of (i_ref, i_est) pairs. ref and est are sorted times in seconds."""
    ref = np.asarray(ref, dtype=np.float64)
    est = np.asarray(est, dtype=np.float64)
    eps = 1e-9
    pairs = []
    i = j = 0
    while i < len(ref) and j < len(est):
        d = est[j] - ref[i]
        if abs(d) <= window + eps:
            pairs.append((i, j))
            i += 1
            j += 1
        elif d < 0:
            j += 1
        else:
            i += 1
    return pairs


def count(ref, est, window=0.05):
    """(true hits, false hits, missed hits) for one drum."""
    tp = len(match(ref, est, window))
    return tp, len(est) - tp, len(ref) - tp


def merge_close(times, gap=0.03):
    """Merge labels of one drum closer than `gap` seconds into one (keep the first)."""
    out = []
    for t in sorted(float(x) for x in times):
        if out and t - out[-1] < gap - 1e-9:
            continue
        out.append(t)
    return out


def f1(tp, fp, fn):
    return 0.0 if tp == 0 else 2 * tp / (2 * tp + fp + fn)


def prf(tp, fp, fn):
    p = tp / (tp + fp) if tp + fp else 0.0
    r = tp / (tp + fn) if tp + fn else 0.0
    return p, r, f1(tp, fp, fn)


def score_item(ref, est, window=0.05):
    """ref, est: dict drum -> times. Returns dict drum -> [tp, fp, fn]."""
    return {c: list(count(sorted(ref.get(c, [])), sorted(est.get(c, [])), window)) for c in CLASSES}


def pool(items):
    """Sum counts over items (each from score_item) and over drums."""
    tot = {c: np.zeros(3, dtype=np.int64) for c in CLASSES}
    for it in items:
        for c in CLASSES:
            tot[c] += np.asarray(it[c])
    allc = sum(tot.values())
    out = {c: dict(tp=int(v[0]), fp=int(v[1]), fn=int(v[2]), f1=f1(*v)) for c, v in tot.items()}
    out["all"] = dict(tp=int(allc[0]), fp=int(allc[1]), fn=int(allc[2]), f1=f1(*allc))
    return out


def bootstrap_f1(items, n=5000, seed=1, groups=None):
    """95% range of pooled F1 by resampling whole items (songs) or whole groups."""
    rng = np.random.default_rng(seed)
    arr = np.array([[it[c] for c in CLASSES] for it in items], dtype=np.float64).sum(axis=1)  # item x 3
    if groups is not None:
        keys = sorted(set(groups))
        index = {k: i for i, k in enumerate(keys)}
        g = np.zeros((len(keys), 3))
        for row, k in zip(arr, groups):
            g[index[k]] += row
        arr = g
    m = len(arr)
    pick = rng.integers(0, m, size=(n, m))
    s = arr[pick].sum(axis=1)
    f = 2 * s[:, 0] / np.maximum(1e-12, 2 * s[:, 0] + s[:, 1] + s[:, 2])
    return float(np.percentile(f, 2.5)), float(np.percentile(f, 97.5))
