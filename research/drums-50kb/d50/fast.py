"""Fast (numba) peak picking and one-to-one matching, same rules as d50/pick.py and d50/match.py."""
from __future__ import annotations
import numpy as np
from numba import njit


@njit(cache=True)
def pick_times(t, score, strength, cut, gap, duration):
    """Times of the hits of one drum (T6 rule: cutoff, minimum gap, stronger proposal replaces the kept one)."""
    out = np.empty(len(t), dtype=np.float64)
    n = 0
    le = 0.0
    ls = 0.0
    for i in range(len(t)):
        v = score[i]
        if v < cut or t[i] >= duration:
            continue
        s = strength[i]
        if n == 0 or t[i] - out[n - 1] >= gap:
            out[n] = t[i]
            n += 1
            le = min(1.0, max(0.0, v))
            ls = s
        elif v + 0.2 * s > le + 0.2 * ls:
            out[n - 1] = t[i]
            le = min(1.0, max(0.0, v))
            ls = s
    return out[:n]


@njit(cache=True)
def count(ref, est, window):
    """(true hits, false hits, missed hits); ref and est sorted."""
    i = 0
    j = 0
    tp = 0
    while i < len(ref) and j < len(est):
        d = est[j] - ref[i]
        if abs(d) <= window + 1e-9:
            tp += 1
            i += 1
            j += 1
        elif d < 0:
            j += 1
        else:
            i += 1
    return tp, len(est) - tp, len(ref) - tp
