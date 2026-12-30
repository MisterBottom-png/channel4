"""Read what js/extract.mjs saved for one audio item."""
from __future__ import annotations
import json
from pathlib import Path
import numpy as np

FIELDS = 361


class Item:
    def __init__(self, root, key):
        base = Path(root) / key
        self.key = key
        self.meta = json.load(open(str(base) + ".json"))
        self.frames = np.fromfile(str(base) + ".frames.i32", dtype=np.int32)
        self.p = np.fromfile(str(base) + ".p.f32", dtype=np.float32).reshape(-1, 3)
        self._x = str(base) + ".x.f32"
        self.duration = self.meta["duration"]
        self.hits = self.meta["hits"]
        assert len(self.frames) == len(self.p) == self.meta["proposals"]

    @property
    def x(self):
        return np.fromfile(self._x, dtype=np.float32).reshape(-1, FIELDS)

    @property
    def times(self):
        return self.frames / 200.0
