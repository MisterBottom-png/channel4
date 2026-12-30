"""ENST-Drums reader (Zenodo record 7432188, CC BY-NC-ND 4.0, research use only).

ENST-Drums is the LOCKED final test set of the study: never train or tune on it.
The manifests are written by data_tools/build_enst.py (see data_tools/ENST.md).

Use:
    from d50 import enst
    for item in enst.items("full_mix"):      # 'drum_only' | 'full_mix' | 'no_drums'
        ref = enst.labels(item)              # {"kick": [...], "snare": [...], "cymbal": [...]}

Quick check (reads the manifests only, touches no audio):
    cd research/drums-50kb && /home/user/drums-data/venv/bin/python -m d50.enst
"""
from __future__ import annotations
import json
import os
import re
from pathlib import Path
from .match import merge_close, CLASSES

ROOT = Path(os.environ.get("ENST_ROOT", "/home/user/drums-data/enst/ENST-drums-public"))
MANIFESTS = Path(os.environ.get("D50_MANIFESTS", "/home/user/drums-data/manifests"))
KINDS = ("drum_only", "full_mix", "no_drums")

# ---- label mapping (fixed on 2026-12-30, before any detector was run on ENST) ----
KICK = {"bd"}                    # bass drum
SNARE = {"sd", "rs", "sd-"}      # snare drum, rim shot, snare drum with the snare wires off
HIHAT = {"chh", "ohh"}           # closed and open hi-hat (also the pedal hi-hat hits)
# c = other cymbal, cr = crash, rc = ride, ch = china, spl = splash; a number after it is the cymbal's place in the kit
CYMBAL = re.compile(r"(c|cr|rc|ch|spl)[0-9]*")
# Everything else is 'other': cs (cross stick), sweep, sticks, cb (cowbell), all toms (lt, mt, lmt, lft, ltr, mtr ...).


def label_class(label):
    """ENST label -> 'kick' | 'snare' | 'cymbal' | 'other'."""
    if label in KICK:
        return "kick"
    if label in SNARE:
        return "snare"
    if label in HIHAT or CYMBAL.fullmatch(label):
        return "cymbal"
    return "other"


def items(kind):
    """Manifest items for kind 'drum_only', 'full_mix' or 'no_drums'."""
    if kind not in KINDS:
        raise ValueError(f"kind must be one of {KINDS}, got {kind!r}")
    return json.load(open(MANIFESTS / f"enst_{kind}.json"))


def labels(item, merge=0.03):
    """Scored labels of one item: dict drum -> sorted times in seconds.

    Cymbal labels closer than 30 ms count once (hi-hat and ride hit together are one cymbal hit).
    Kick and snare labels are kept as they are. 'other' labels are left out (never scored).
    This is the same rule as d50.data.labels.
    """
    out = {c: [] for c in CLASSES}
    for event in item["events"]:
        if event[1] in out:
            out[event[1]].append(float(event[0]))
    return {c: (merge_close(v, merge) if c == "cymbal" else sorted(v)) for c, v in out.items()}


if __name__ == "__main__":
    for kind in KINDS:
        its = items(kind)
        total = {c: 0 for c in CLASSES}
        for it in its:
            for c, v in labels(it).items():
                total[c] += len(v)
        print(f"enst_{kind}: {len(its)} items, {sum(i['length'] for i in its) / 60:.1f} min, scored labels {total}")
