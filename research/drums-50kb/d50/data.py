"""Manifests, labels and cached T6 outputs in one place."""
from __future__ import annotations
import json
from pathlib import Path
from .match import merge_close, CLASSES
from .store import Item

MANIFESTS = Path("/home/user/drums-data/manifests")
CACHE = Path("/home/user/drums-data/cache/t6")
SPLIT = json.load(open(Path(__file__).resolve().parents[1] / "splits" / "mdb_split.json"))


def manifest(name):
    return json.load(open(MANIFESTS / f"{name}.json"))


def labels(item, merge=0.03):
    """Scored labels of a manifest item: dict drum -> sorted times. Cymbal labels closer than 30 ms count once."""
    out = {c: [] for c in CLASSES}
    for e in item["events"]:
        if e[1] in out:
            out[e[1]].append(float(e[0]))
    return {c: (merge_close(v, merge) if c == "cymbal" else sorted(v)) for c, v in out.items()}


def cached(item):
    return Item(CACHE, item["id"])


def mdb(kind, part="development"):
    """MDB items. kind: drum_only, full_mix, no_drums, bass. part: development, locked, all, mirex_train, mirex_test."""
    items = manifest(f"mdb_{kind}")
    if part == "all":
        return items
    names = set(SPLIT[{"development": "development", "locked": "locked", "mirex_train": "mirex2017_train",
                       "mirex_test": "mirex2017_test"}[part]])
    return [i for i in items if i["kit"] in names]
