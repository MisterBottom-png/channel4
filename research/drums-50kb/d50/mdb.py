"""MDB Drums loader (github.com/CarlSouthall/MDBDrums, CC BY-NC-SA 4.0).

KD = kick, SD = snare, HH and CY = cymbal. Cymbal labels closer than 30 ms are merged.
Toms (TT) and other percussion (OT) are not scored.
"""
from __future__ import annotations
import os
from pathlib import Path
from .match import merge_close

ROOT = Path(os.environ.get("MDB_ROOT", "/home/user/drums-data/mdb/MDBDrums-master/MDB Drums"))
MAP = {"KD": "kick", "SD": "snare", "HH": "cymbal", "CY": "cymbal"}
MIREX_TRAIN = ["80sRock", "BebopJazz", "Britpop", "CoolJazz", "Disco", "FunkJazz", "FusionJazz",
               "Reggae", "Rock", "Rockabilly", "Shadows", "Zeppelin"]
MIREX_TEST = ["Beatles", "Country1", "FreeJazz", "Gospel", "Grunge", "Hendrix", "LatinJazz",
              "ModalJazz", "Punk", "SpeedMetal", "SwingJazz"]


def songs():
    return sorted(p.name[len("MusicDelta_"):-len("_class.txt")] for p in (ROOT / "annotations" / "class").glob("*_class.txt"))


def audio(song, kind):
    """kind: 'drum_only' or 'full_mix'."""
    suffix = "Drum" if kind == "drum_only" else "MIX"
    return ROOT / "audio" / kind / f"MusicDelta_{song}_{suffix}.wav"


def labels(song, merge=0.03):
    out = {"kick": [], "snare": [], "cymbal": []}
    for line in open(ROOT / "annotations" / "class" / f"MusicDelta_{song}_class.txt"):
        parts = line.split()
        if len(parts) < 2:
            continue
        c = MAP.get(parts[1])
        if c:
            out[c].append(float(parts[0]))
    return {c: merge_close(v, merge) for c, v in out.items()}
