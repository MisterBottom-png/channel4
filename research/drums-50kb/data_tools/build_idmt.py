"""Build the manifest for IDMT-SMT-Drums V2 (95 short drum loops: kick, snare, hi-hat only).

What it does
1. Unpacks /home/user/drums-data/dl/IDMT-SMT-DRUMS-V2.zip into /home/user/drums-data/idmt/ (only once).
2. Reads the hand-made onset labels of every mixture loop ("#MIX" files) from the XML files.
   KD -> kick, SD -> snare, HH -> cymbal.
3. Checks the XML labels against the SVL label files, and against the audio (energy-rise check).
4. Writes /home/user/drums-data/manifests/idmt.json and idmt.info.json (format: MANIFEST.md).

Run (takes about 10 seconds):
  /home/user/drums-data/venv/bin/python -I /home/user/channel4/research/drums-50kb/data_tools/build_idmt.py

This file also holds the small helpers shared with build_egmd.py and build_slakh.py:
slug, curl, note_ons, read_mono, rise_times, label_offsets, best_lag, offset_summary, counts, write_manifest.
"""
from __future__ import annotations
import json, re, subprocess, sys, zipfile
from pathlib import Path
from xml.etree import ElementTree
import mido
import numpy as np
import soundfile as sf

DATA = Path("/home/user/drums-data")
MANIFESTS = DATA / "manifests"
DOWNLOAD_DATE = "2026-12-30"
CLASSES = ("kick", "snare", "cymbal", "other")

ZIP = DATA / "dl" / "IDMT-SMT-DRUMS-V2.zip"
ROOT = DATA / "idmt"
MAP = {"KD": "kick", "SD": "snare", "HH": "cymbal"}


# ---------- helpers shared by the three build_*.py files ----------

def slug(text):
    """'Dry & Heavy (Folk Rock)' -> 'dry-heavy-folk-rock' (safe for ids and folder names)."""
    return re.sub(r"[^a-z0-9]+", "-", text.lower()).strip("-")


def curl(args, tries=5):
    """Run curl (it uses the proxy settings of the machine) and return the bytes. Tries a few times."""
    for _ in range(tries):
        r = subprocess.run(["curl", "-s", "-L", "--fail", "--max-time", "900"] + args, capture_output=True)
        if r.returncode == 0:
            return r.stdout
    raise IOError("download failed: " + " ".join(args))


def note_ons(path):
    """[(time in seconds, pitch, velocity)] of every note-on in a MIDI file (tempo changes are followed by mido)."""
    out, t = [], 0.0
    for msg in mido.MidiFile(str(path)):
        t += msg.time
        if msg.type == "note_on" and msg.velocity > 0:
            out.append((t, msg.note, msg.velocity))
    return sorted(out)


def read_mono(path):
    """Read an audio file and average its channels. Returns (samples, sample rate)."""
    x, sr = sf.read(str(path), dtype="float32", always_2d=True)
    return x.mean(axis=1), sr


def rise_times(x, sr, min_rise_db=6.0):
    """Times (seconds) where the broadband energy rises sharply. Resolution: about 1 ms.

    The signal is cut into 1 ms frames. For every frame we compare the mean energy of the
    next 3 ms with the mean energy of the 10 ms before it. A rise is a frame where this
    ratio is at least `min_rise_db` and is the largest within 5 ms on both sides.
    """
    hop = int(round(sr / 1000))
    n = len(x) // hop
    if n < 20:
        return np.zeros(0)
    e = (x[:n * hop].astype(np.float64) ** 2).reshape(n, hop).mean(axis=1)
    floor = max(e.max() * 1e-6, 1e-12)            # ignore anything 60 dB below the loudest frame
    c = np.concatenate([[0.0], np.cumsum(e)])
    i = np.arange(10, n - 3)                      # frames that have 10 ms before and 3 ms after
    before = (c[i] - c[i - 10]) / 10
    after = (c[i + 3] - c[i]) / 3
    rise = np.full(n, -np.inf)
    rise[i] = 10 * np.log10((after + floor) / (before + floor))
    best = rise.copy()                            # largest rise within 5 frames on both sides
    for k in range(1, 6):
        best[k:] = np.maximum(best[k:], rise[:-k])
        best[:-k] = np.maximum(best[:-k], rise[k:])
    peaks = np.nonzero((rise >= min_rise_db) & (rise >= best))[0]
    return peaks * hop / sr


def label_offsets(labels, rises, window=0.05):
    """For every label time: (nearest rise - label) in ms, if a rise lies within `window` seconds.

    A positive number means the sound comes later than the label says.
    """
    labels = np.asarray(labels, dtype=np.float64)
    rises = np.asarray(rises, dtype=np.float64)
    if len(labels) == 0 or len(rises) == 0:
        return np.zeros(0)
    j = np.clip(np.searchsorted(rises, labels), 1, len(rises) - 1) if len(rises) > 1 else np.zeros(len(labels), dtype=int)
    left = rises[np.maximum(j - 1, 0)]
    right = rises[j]
    near = np.where(np.abs(left - labels) <= np.abs(right - labels), left, right)
    d = near - labels
    return 1000.0 * d[np.abs(d) <= window]


def best_lag(labels, rises, max_lag=0.1):
    """The one time shift that lines up most labels with an energy rise. Returns (lag in ms, share of labels).

    Every (rise - label) pair within `max_lag` seconds is put into 1 ms bins; the fullest 3 ms wins and the
    lag is the median of the pairs in it. Share = part of the labels that have a rise within 2 ms of
    label + lag. This still works when a file is off by more than the label spacing allows the plain
    nearest-rise check to see. A positive lag means the sound comes later than the label says.
    """
    labels = np.asarray(labels, dtype=np.float64)
    rises = np.asarray(rises, dtype=np.float64)
    lo = np.searchsorted(rises, labels - max_lag)
    hi = np.searchsorted(rises, labels + max_lag)
    pairs = [rises[a:b] - t for t, a, b in zip(labels, lo, hi) if b > a]
    if not pairs:
        return None, 0.0
    d = 1000.0 * np.concatenate(pairs)
    edges = np.arange(-1000 * max_lag - 0.5, 1000 * max_lag + 1.0, 1.0)
    hist = np.convolve(np.histogram(d, edges)[0], np.ones(3), "same")
    centre = edges[int(np.argmax(hist))] + 0.5
    lag = float(np.median(d[np.abs(d - centre) <= 1.5]))
    share = len(label_offsets(labels + lag / 1000, rises, window=0.002)) / len(labels)
    return round(lag, 2), round(share, 3)


def offset_summary(offsets_ms, labels_total):
    """Plain numbers for the info file: median, quartiles, how many labels found a rise."""
    o = np.asarray(offsets_ms, dtype=np.float64)
    if len(o) == 0:
        return {"labels": int(labels_total), "matched": 0, "median_ms": None, "q25_ms": None, "q75_ms": None}
    return {"labels": int(labels_total), "matched": int(len(o)),
            "median_ms": round(float(np.median(o)), 2),
            "q25_ms": round(float(np.percentile(o, 25)), 2),
            "q75_ms": round(float(np.percentile(o, 75)), 2)}


def counts(items):
    """Items, minutes and events per class of one manifest."""
    per_class = {c: 0 for c in CLASSES}
    for it in items:
        for ev in it["events"]:
            per_class[ev[1]] += 1
    return {"items": len(items), "minutes": round(sum(it["length"] for it in items) / 60, 2),
            "events": per_class, "groups": len(set(it["group"] for it in items))}


def write_manifest(name, items, info):
    """Write <name>.json (list of items) and <name>.info.json next to it. Checks the basic rules first."""
    seen = set()
    for it in items:
        assert re.fullmatch(r"[A-Za-z0-9._/-]+", it["id"]), it["id"]
        assert it["id"] not in seen, "double id " + it["id"]
        seen.add(it["id"])
        times = [ev[0] for ev in it["events"]]
        assert times == sorted(times), it["id"]
        assert all(ev[1] in CLASSES for ev in it["events"]), it["id"]
        assert it["has_drums"] or not it["events"], it["id"]
        for a in it["audio"]:
            assert Path(a["path"]).is_file(), a["path"]
    MANIFESTS.mkdir(parents=True, exist_ok=True)
    info = dict(info, manifest=name + ".json", download_date=DOWNLOAD_DATE, counts=counts(items))
    with open(MANIFESTS / (name + ".json"), "w") as f:
        json.dump(items, f)
    with open(MANIFESTS / (name + ".info.json"), "w") as f:
        json.dump(info, f, indent=1)
    c = info["counts"]
    print(f"{name}: {c['items']} items, {c['minutes']} min, {c['groups']} groups, events {c['events']}")


# ---------- IDMT only ----------

def unpack():
    """Unpack the zip once. Member names are checked so nothing can land outside ROOT."""
    with zipfile.ZipFile(ZIP) as z:
        for m in z.infolist():
            parts = Path(m.filename).parts
            assert not m.filename.startswith("/") and ".." not in parts, m.filename
            out = ROOT / m.filename
            if m.is_dir() or (out.is_file() and out.stat().st_size == m.file_size):
                continue
            out.parent.mkdir(parents=True, exist_ok=True)
            out.write_bytes(z.read(m))


def parse(path):
    """Parse a small XML file from the dataset (refuses files that define entities)."""
    text = Path(path).read_text(encoding="utf-8")
    assert "<!ENTITY" not in text, path
    return ElementTree.fromstring(text.encode("utf-8"))


def xml_events(path):
    """[(time, instrument)] and the artist name from one XML label file."""
    root = parse(path)
    events = [(float(e.findtext("onsetSec")), e.findtext("instrument").strip()) for e in root.iter("event")]
    return sorted(events), (root.findtext("globalParameter/recordingArtist") or "").strip()


def svl_times(path):
    """Onset times from one Sonic Visualiser label file (one file per instrument)."""
    if not path.is_file():
        return None
    root = parse(path)
    rate = float(root.find("data/model").get("sampleRate"))
    return sorted(int(p.get("frame")) / rate for p in root.iter("point"))


def main():
    unpack()
    items, offsets, labels_total, per_class_off = [], [], 0, {c: [] for c in MAP.values()}
    svl_missing, svl_differ, unknown, moved_to_zero = [], [], set(), 0
    for wav in sorted((ROOT / "audio").glob("*#MIX.wav")):
        base = wav.name[:-len("#MIX.wav")]                       # e.g. RealDrum01_00
        kit, loop = base.split("_")
        kind, number = re.fullmatch(r"([A-Za-z]+)(\d+)", kit).groups()
        events, artist = xml_events(ROOT / "annotation_xml" / (base + "#MIX.xml"))
        info = sf.info(str(wav))
        length = info.frames / info.samplerate
        unknown |= {lab for _, lab in events if lab not in MAP}
        # a few WaveDrum02 labels sit up to 0.2 ms before the file start: they are set to 0.0 and counted
        assert all(-0.001 <= t <= length for t, _ in events), base
        moved_to_zero += sum(t < 0 for t, _ in events)
        ev = [[round(max(t, 0.0), 6), MAP.get(lab, "other"), lab, None] for t, lab in events]
        # check 1: the SVL files must say the same as the XML file
        for lab in MAP:
            s = svl_times(ROOT / "annotation_svl" / f"{base}#{lab}.svl")
            x = [t for t, l in events if l == lab]
            if s is None:
                svl_missing.append(f"{base}#{lab} ({len(x)} XML labels)")
                continue
            xml_only = [t for t in x if not any(abs(t - u) <= 0.0005 for u in s)]
            svl_only = [u for u in s if not any(abs(t - u) <= 0.0005 for t in x)]
            if xml_only or svl_only:
                svl_differ.append({"file": f"{base}#{lab}", "only_in_xml": [round(t, 4) for t in xml_only],
                                   "only_in_svl": [round(u, 4) for u in svl_only],
                                   "xml_only_is_last_label_of_loop": xml_only == [events[-1][0]]})
        # check 2: labels against the audio
        mono, sr = read_mono(wav)
        rises = rise_times(mono, sr)
        for cls in per_class_off:
            per_class_off[cls] += list(label_offsets([e[0] for e in ev if e[1] == cls], rises))
        offsets += list(label_offsets([e[0] for e in ev], rises))
        labels_total += len(ev)
        items.append({"id": f"idmt/{kit}/{base}", "dataset": "idmt", "group": f"idmt/{kit}", "kit": kit,
                      "audio": [{"path": str(wav), "gain": 1.0}], "start": None, "duration": None,
                      "length": round(length, 6), "has_drums": True, "events": ev,
                      "tags": {"type": kind, "set": number, "loop": loop, "artist": artist,
                               "sample_rate": info.samplerate, "channels": info.channels}})
    audio = sorted(p.name for p in (ROOT / "audio").glob("*.wav"))
    info = {
        "dataset": "idmt",
        "name": "IDMT-SMT-Drums V2",
        "licence": "CC BY-NC-ND 4.0 (non-commercial, no derivatives)",
        "licence_read_from": "Zenodo record 7544164, API field metadata.license.id = cc-by-nc-nd-4.0 (the zip holds no licence file)",
        "source": "https://zenodo.org/records/7544164 (IDMT-SMT-DRUMS-V2.zip, md5 d2664b4c2aaa34b90ba2f57b389c5663)",
        "label_mapping": MAP,
        "labels_not_in_mapping": sorted(unknown),
        "labels_before_file_start_set_to_zero": int(moved_to_zero),
        "files_in_zip": {"wav": len(audio), "mix_loops": len(items),
                         "train_single_hits": sum(n.endswith("#train.wav") for n in audio),
                         "isolated_tracks": sum(bool(re.search(r"#(KD|SD|HH)\.wav$", n)) for n in audio)},
        "not_in_manifest": "single-instrument files in /home/user/drums-data/idmt/audio/: *#KD#train.wav, *#SD#train.wav, "
                           "*#HH#train.wav (single hits of the loop's kit, for all 95 loops) and, for the 60 WaveDrum02 loops only, "
                           "*#KD.wav, *#SD.wav, *#HH.wav (the clean single tracks that add up to the #MIX loop)",
        "svl_check": {"compared": "every XML label needs an SVL label within 0.5 ms and the other way round",
                      "missing_svl_files": svl_missing,
                      "files_that_differ": len(svl_differ),
                      "files_where_svl_only_lacks_the_last_label_of_the_loop":
                          sum(d["xml_only_is_last_label_of_loop"] and not d["only_in_svl"] for d in svl_differ),
                      "differences": svl_differ},
        "label_offset_check": {
            "method": "energy rise (1 ms frames, 3 ms after against 10 ms before, at least 6 dB), nearest rise within 50 ms, "
                      "offset = rise time - label time, all 95 loops",
            "all": offset_summary(offsets, labels_total),
            "per_class": {c: offset_summary(v, sum(e[1] == c for it in items for e in it["events"])) for c, v in per_class_off.items()},
        },
        "measured_label_offset_ms": offset_summary(offsets, labels_total)["median_ms"],
        "labels_shifted": False,
    }
    write_manifest("idmt", items, info)
    print("items per group:", {g: sum(it["group"] == g for it in items) for g in sorted(set(it["group"] for it in items))})
    print("label offset:", json.dumps(info["label_offset_check"]["all"]), json.dumps(info["label_offset_check"]["per_class"]))
    print("svl check:", json.dumps({k: v for k, v in info["svl_check"].items() if k != "differences"}))


if __name__ == "__main__":
    sys.exit(main())
