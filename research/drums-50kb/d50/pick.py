"""Turn per-proposal scores into hits, with the same rule as T6 (src/music/transients.ts classify()).

Per drum: keep a proposal when score >= cutoff; hits of one drum must be at least 70 / 40 / 26 ms apart
(kick / snare / cymbal); inside that gap the new proposal replaces the kept one only when
score + 0.2 * strength is higher. `strength` comes from 361-feature columns 0-40.
"""
from __future__ import annotations
import numpy as np

GAP = (0.070, 0.040, 0.026)
NAMES = ("kick", "snare", "cymbal")


def strength(x):
    """x: (n, >=41) features. Returns (n, 3) strength per drum, as in classify()."""
    s = np.stack([np.maximum(x[:, 0], x[:, 6] * 0.54), np.maximum(x[:, 12], x[:, 18]), np.maximum(x[:, 30], x[:, 24])], axis=1)
    return np.clip(s, 0.0, 1.0)


def pick(frames, scores, strengths, cuts, duration=None, gaps=GAP):
    """frames: (n,) int proposal frames (5 ms clock). scores: (n, 3). Returns dict drum -> list of times."""
    t = np.asarray(frames, dtype=np.float64) / 200.0
    out = {}
    for k, name in enumerate(NAMES):
        keep = np.flatnonzero(scores[:, k] >= cuts[k])
        hits = []          # list of [time, evidence, strength]
        for i in keep:
            ti = t[i]
            if duration is not None and ti >= duration:
                continue
            v = float(scores[i, k])
            s = float(strengths[i, k])
            if not hits or ti - hits[-1][0] >= gaps[k]:
                hits.append([ti, min(1.0, max(0.0, v)), s])
            elif v + 0.2 * s > hits[-1][1] + 0.2 * hits[-1][2]:
                hits[-1] = [ti, min(1.0, max(0.0, v)), s]
        out[name] = [h[0] for h in hits]
    return out
