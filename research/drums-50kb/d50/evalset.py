"""Scoring of per-proposal scores on a packed manifest (hits by the T6 peak-picking rule, 50 ms matching)."""
from __future__ import annotations
import numpy as np
from .data import manifest, labels
from .fast import pick_times, count
from .match import CLASSES, f1
from .pack import pack
from .pick import strength


class EvalSet:
    """All items of one packed manifest (or a subset chosen by `keep(item) -> bool`)."""

    def __init__(self, name, keep=None, data=None):
        d = pack(name) if data is None else data
        items = manifest(name)
        assert len(items) == len(d["ids"])
        self.name = name
        self.sel = [n for n, it in enumerate(items) if keep is None or keep(it)]
        self.items = [items[n] for n in self.sel]
        self.rows = []          # per item: row slice in the pack
        order = np.argsort(d["item"], kind="stable")
        assert np.all(order == np.arange(len(order)))
        bounds = np.searchsorted(d["item"], np.arange(len(items) + 1))
        self.rows = [(bounds[n], bounds[n + 1]) for n in self.sel]
        self.t = [d["frames"][a:b] / 200.0 for a, b in self.rows]
        self.strength = [strength(d["x"][a:b].astype(np.float32)).astype(np.float64) for a, b in self.rows]
        self.labels = [labels(it) for it in self.items]
        self.ref = [[np.asarray(l[c], dtype=np.float64) for c in CLASSES] for l in self.labels]
        self.length = np.array([it["length"] for it in self.items])
        self.index = np.concatenate([np.arange(a, b) for a, b in self.rows]) if self.rows else np.zeros(0, int)
        self.d = d

    def split(self, scores):
        """scores for self.index rows -> list per item."""
        out, o = [], 0
        for a, b in self.rows:
            out.append(np.ascontiguousarray(scores[o:o + b - a], dtype=np.float64))
            o += b - a
        return out

    def hits(self, per_item, cuts, gaps):
        return [{c: pick_times(self.t[n], np.ascontiguousarray(s[:, k]), np.ascontiguousarray(self.strength[n][:, k]),
                               cuts[k], gaps[k], self.length[n] + 1.0).tolist() for k, c in enumerate(CLASSES)}
                for n, s in enumerate(per_item)]

    def counts(self, per_item, cuts, gaps, window=0.05, classes=(0, 1, 2)):
        """int array [items, 3 drums, 3 (tp, fp, fn)]."""
        out = np.zeros((len(per_item), 3, 3), dtype=np.int64)
        for n, s in enumerate(per_item):
            for k in classes:
                est = pick_times(self.t[n], np.ascontiguousarray(s[:, k]), np.ascontiguousarray(self.strength[n][:, k]),
                                 cuts[k], gaps[k], self.length[n] + 1.0)
                out[n, k] = count(self.ref[n][k], est, window)
        return out


def pooled_f1(c):
    """c: [..., 3 drums, 3]. Pooled F1 over items and drums."""
    s = c.reshape(-1, 3).sum(axis=0)
    return f1(*s)


def per_class_f1(c):
    s = c.reshape(-1, 3, 3).sum(axis=0)
    return [f1(*s[k]) for k in range(3)]
