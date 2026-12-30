"""Build the manifest for a small, fixed part of E-GMD (Expanded Groove MIDI Dataset, CC BY 4.0).

E-GMD = human drummers on an electronic kit (Roland TD-17), every performance recorded with 43 kit sounds.
The audio sits in ONE 96 GB zip. This script never downloads the whole zip: it reads the zip's file list
and then fetches only the chosen files, each with one HTTP range request.

What it does
1. Downloads the CSV index (10 MB) and picks about 8 minutes per kit with random seed 50000 (see choose()).
2. Downloads the chosen wav + midi files to /home/user/drums-data/egmd/e-gmd-v1.0.0/ (about 2 GB).
3. Reads the labels from the MIDI note-on times and maps the pitches to kick / snare / cymbal / other.
4. Checks audio against labels with the energy-rise check (5 files for the report, and every file as a tag).
   Result: many files are shifted against their MIDI by a fixed amount (up to about 0.1 s). The labels are
   NOT moved here; the measured shift of each file is stored in tags.align_lag_ms (see TRAINING_DATA.md).
5. Writes /home/user/drums-data/manifests/egmd.json and egmd.info.json (format: MANIFEST.md).

Run (about 10 minutes the first time, 1 minute when the files are already there):
  /home/user/drums-data/venv/bin/python -I /home/user/channel4/research/drums-50kb/data_tools/build_egmd.py
Only show the choice, download nothing:
  /home/user/drums-data/venv/bin/python -I /home/user/channel4/research/drums-50kb/data_tools/build_egmd.py --plan
"""
from __future__ import annotations
import csv, json, random, struct, sys, zlib
from collections import Counter
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))      # our own folder (needed because of -I)
import numpy as np
import soundfile as sf
from build_idmt import (DATA, slug, curl, note_ons, read_mono, rise_times, label_offsets, best_lag,
                        offset_summary, write_manifest)
from remote_zip import open_remote_zip

BASE = "https://storage.googleapis.com/magentadata/datasets/e-gmd/v1.0.0/"
ZIP_URL = BASE + "e-gmd-v1.0.0.zip"
CSV_URL = BASE + "e-gmd-v1.0.0.csv"
ROOT = DATA / "egmd"
PREFIX = "e-gmd-v1.0.0/"                 # folder name inside the zip
SEED = 50000
TARGET = 480.0                           # seconds of audio per kit (8 minutes)

# Roland TD-17 pitches (table in the Groove MIDI Dataset paper). Any other pitch becomes "other".
PITCH_NAMES = {36: "kick", 38: "snare head", 40: "snare rim", 37: "side stick",
               42: "hi-hat closed bow", 22: "hi-hat closed edge", 44: "hi-hat pedal", 46: "hi-hat open bow", 26: "hi-hat open edge",
               49: "crash 1 bow", 55: "crash 1 edge", 57: "crash 2 bow", 52: "crash 2 edge",
               51: "ride bow", 59: "ride edge", 53: "ride bell",
               48: "tom 1", 50: "tom 1 rim", 45: "tom 2", 47: "tom 2 rim", 43: "tom 3 head", 58: "tom 3 rim"}
PITCH_CLASS = {36: "kick", 38: "snare", 40: "snare", 37: "other",
               42: "cymbal", 22: "cymbal", 44: "cymbal", 46: "cymbal", 26: "cymbal",
               49: "cymbal", 55: "cymbal", 57: "cymbal", 52: "cymbal",
               51: "cymbal", 59: "cymbal", 53: "cymbal",
               48: "other", 50: "other", 45: "other", 47: "other", 43: "other", 58: "other"}


def read_csv():
    path = ROOT / "e-gmd-v1.0.0.csv"
    if not path.is_file():
        ROOT.mkdir(parents=True, exist_ok=True)
        path.write_bytes(curl([CSV_URL]))
    with open(path, newline="") as f:
        return list(csv.DictReader(f))


def choose(rows):
    """Pick about TARGET seconds for each kit. Returns a list of dicts (CSV row + 'cut' + 'tier').

    Kits take turns (order shuffled with the seed). On its turn a kit takes one performance that no kit
    has taken yet, from the drummer and style it has least of so far (ties: random). Order of preference:
      tier 1: beat, 15 to 180 s, whole file, if it fits (at most 20 s over the target)
      tier 2: beat longer than 180 s, only its first part is used (cut to what the kit still needs, at most 180 s)
      tier 3: beat shorter than 15 s
      tier 4: a tier-1 beat that another kit already has (same notes, other kit sound)
    A kit stops when it needs less than 15 s more. Fills are never used.
    """
    rng = random.Random(SEED)
    row = {(r["id"], r["kit_name"]): r for r in rows}
    kits = sorted({r["kit_name"] for r in rows})
    perf = {}                                           # performance id -> shortest and longest length over kits
    for r in rows:
        d = float(r["duration"])
        lo, hi, _ = perf.get(r["id"], (d, d, r))
        perf[r["id"]] = (min(lo, d), max(hi, d), r)
    beats = sorted(p for p, (_, _, r) in perf.items() if r["beat_type"] == "beat")
    tier1 = [p for p in beats if perf[p][0] >= 15 and perf[p][1] <= 180]
    tier2 = [p for p in beats if perf[p][0] > 180]
    tier3 = [p for p in beats if perf[p][1] < 15]
    order = kits[:]
    rng.shuffle(order)
    have = {k: 0.0 for k in kits}
    drummers = {k: Counter() for k in kits}
    styles = {k: Counter() for k in kits}
    mine = {k: set() for k in kits}
    used, picks, open_kits = set(), [], order[:]
    while open_kits:
        for kit in open_kits[:]:
            room = TARGET - have[kit]
            options = []
            if room >= 15:
                dur = lambda p: float(row[(p, kit)]["duration"])
                for tier, pool in ((1, tier1), (2, tier2), (3, tier3), (4, tier1)):
                    free = [p for p in pool if (p not in used if tier < 4 else p not in mine[kit])]
                    options = [p for p in free if tier == 2 or dur(p) <= room + 20]
                    if options:
                        break
            if not options:
                open_kits.remove(kit)
                continue
            rng.shuffle(options)
            p = min(options, key=lambda q: (drummers[kit][perf[q][2]["drummer"]], styles[kit][perf[q][2]["style"].split("/")[0]]))
            r = row[(p, kit)]
            cut = round(min(room, 180.0), 3) if tier == 2 else None
            picks.append(dict(r, cut=cut, tier=tier))
            have[kit] += cut if cut else float(r["duration"])
            used.add(p)
            mine[kit].add(p)
            drummers[kit][r["drummer"]] += 1
            styles[kit][r["style"].split("/")[0]] += 1
    return picks


def fetch_member(z, info):
    """Download one member of the remote zip with a single range request, unpack it and check its checksum."""
    a = info.header_offset
    b = min(z.start_dir, a + 30 + len(info.filename.encode()) + 4096 + info.compress_size)
    blob = curl(["-r", f"{a}-{b - 1}", ZIP_URL])
    assert blob[:4] == b"PK\x03\x04", info.filename
    name_len, extra_len = struct.unpack("<HH", blob[26:30])
    data = blob[30 + name_len + extra_len:][:info.compress_size]
    raw = zlib.decompress(data, -15) if info.compress_type == 8 else data
    assert len(raw) == info.file_size and zlib.crc32(raw) == info.CRC, info.filename
    return raw


def download(picks):
    """Fetch LICENSE, README and the chosen wav + midi files (2 at a time). Files already there are kept."""
    z = open_remote_zip(ZIP_URL)
    names = [PREFIX + "LICENSE", PREFIX + "README"]
    for p in picks:
        names += [PREFIX + p["midi_filename"], PREFIX + p["audio_filename"]]
    todo = [n for n in names if not (ROOT / n).is_file() or (ROOT / n).stat().st_size != z.getinfo(n).file_size]

    def one(name):
        raw = fetch_member(z, z.getinfo(name))
        out = ROOT / name
        out.parent.mkdir(parents=True, exist_ok=True)
        tmp = out.with_name(out.name + ".part")
        tmp.write_bytes(raw)
        tmp.rename(out)
        return len(raw)

    print(f"download: {len(todo)} of {len(names)} files missing", flush=True)
    done = 0
    with ThreadPoolExecutor(max_workers=2) as pool:
        for i, n in enumerate(pool.map(one, todo)):
            done += n
            if i % 50 == 49:
                print(f"  {i + 1}/{len(todo)} files, {done / 1e6:.0f} MB", flush=True)
    return (ROOT / PREFIX / "LICENSE").read_text().strip()


def main():
    rows = read_csv()
    picks = choose(rows)
    kits = sorted({p["kit_name"] for p in picks})
    per_kit = {k: sum(p["cut"] or float(p["duration"]) for p in picks if p["kit_name"] == k) for k in kits}
    plan = {"kits": len(kits), "files": len(picks), "hours": round(sum(per_kit.values()) / 3600, 3),
            "seconds_per_kit_min_max": [round(min(per_kit.values()), 1), round(max(per_kit.values()), 1)],
            "files_per_tier": dict(sorted(Counter(p["tier"] for p in picks).items())),
            "different_performances": len({p["id"] for p in picks}),
            "files_per_drummer": dict(Counter(p["drummer"] for p in picks).most_common()),
            "files_per_style": dict(Counter(p["style"].split("/")[0] for p in picks).most_common()),
            "files_per_source_split": dict(Counter(p["split"] for p in picks).most_common())}
    print("plan:", json.dumps(plan), flush=True)
    if "--plan" in sys.argv:
        return
    licence_text = download(picks)

    items, formats, pitch_count, late, all_off, n_labels = [], Counter(), Counter(), 0, [], 0
    odd_by_kit = {}                                     # pitches outside the table, counted per kit
    for p in picks:
        wav = ROOT / PREFIX / p["audio_filename"]
        info = sf.info(str(wav))
        formats[f"{info.samplerate} Hz, {info.channels} channel(s), {info.subtype}"] += 1
        full = info.frames / info.samplerate
        length = min(full, p["cut"]) if p["cut"] else full
        notes = note_ons(ROOT / PREFIX / p["midi_filename"])
        late += sum(t >= full for t, _, _ in notes)                     # labels after the end of the audio
        notes = [n for n in notes if n[0] < length]
        pitch_count.update(n[1] for n in notes)
        events = [[round(t, 6), PITCH_CLASS.get(pitch, "other"), str(pitch), vel] for t, pitch, vel in notes]
        mono, sr = read_mono(wav)
        rises = rise_times(mono[:int(length * sr)], sr)
        off = label_offsets([e[0] for e in events], rises)            # plain check: nearest rise within 50 ms
        lag, share = best_lag([e[0] for e in events], rises, 0.5)     # the one shift that fits most labels
        all_off += list(off)
        n_labels += len(events)
        kit = slug(p["kit_name"])
        for pitch in {n[1] for n in notes} - set(PITCH_CLASS):
            odd_by_kit.setdefault(str(pitch), Counter())[kit] += sum(n[1] == pitch for n in notes)
        items.append({"id": f"egmd/{kit}/{p['id'].replace('/', '_')}", "dataset": "egmd", "group": f"egmd/{kit}", "kit": kit,
                      "audio": [{"path": str(wav), "gain": 1.0}],
                      "start": 0.0 if p["cut"] else None, "duration": length if p["cut"] else None,
                      "length": round(length, 6), "has_drums": True, "events": events,
                      "tags": {"drummer": p["drummer"], "style": p["style"], "bpm": int(p["bpm"]), "beat_type": p["beat_type"],
                               "split": p["split"], "performance": p["id"], "kit_name": p["kit_name"],
                               "time_signature": p["time_signature"], "choice_tier": p["tier"],
                               "sample_rate": info.samplerate, "channels": info.channels,
                               "align_lag_ms": lag, "align_share": share, "align_off": lag is None or abs(lag) > 5,
                               "align_median_ms": round(float(np.median(off)), 2) if len(off) else None}})

    # the asked check on 5 files: 5 items picked with the seed, each from another kit
    rng = random.Random(SEED)
    five = []
    for it in rng.sample(items, len(items)):
        if it["kit"] not in {f["kit"] for f in five}:
            five.append(it)
        if len(five) == 5:
            break
    five_off, five_rows = [], []
    for it in five:
        mono, sr = read_mono(it["audio"][0]["path"])
        off = label_offsets([e[0] for e in it["events"]], rise_times(mono[:int(it["length"] * sr)], sr))
        five_off += list(off)
        five_rows.append(dict(id=it["id"], **offset_summary(off, len(it["events"])),
                              best_lag_ms=it["tags"]["align_lag_ms"], share_at_best_lag=it["tags"]["align_share"]))
    lags = np.array([it["tags"]["align_lag_ms"] for it in items], dtype=np.float64)
    off_files = {it["id"]: it["tags"]["align_lag_ms"] for it in items if it["tags"]["align_off"]}
    unknown = {str(k): v for k, v in sorted(pitch_count.items()) if k not in PITCH_CLASS}
    info = {
        "dataset": "egmd",
        "name": "Expanded Groove MIDI Dataset (E-GMD) v1.0.0, a chosen part",
        "licence": "CC BY 4.0",
        "licence_read_from": "file e-gmd-v1.0.0/LICENSE inside the zip (text below) and the section 'License' on "
                             "https://magenta.tensorflow.org/datasets/e-gmd ('made available by Google LLC under a "
                             "Creative Commons Attribution 4.0 International (CC BY 4.0) License')",
        "licence_file_text": licence_text,
        "source": ZIP_URL,
        "index": CSV_URL,
        "choice": dict(plan, seed=SEED, target_seconds_per_kit=TARGET, rule=" ".join(choose.__doc__.split())),
        "audio_format": dict(formats),
        "label_mapping": {str(k): [v, PITCH_NAMES[k]] for k, v in PITCH_CLASS.items()},
        "pitch_counts": {str(k): v for k, v in sorted(pitch_count.items())},
        "pitches_not_in_mapping": unknown,
        "labels_after_end_of_audio_dropped": int(late),
        "label_offset_check": {
            "method": "energy rise (1 ms frames, 3 ms after against 10 ms before, at least 6 dB), nearest rise within 50 ms, "
                      "offset = rise time - label time (positive = the sound comes after the label)",
            "five_files": five_rows,
            "five_files_together": offset_summary(five_off, sum(r["labels"] for r in five_rows)),
            "all_files_together": offset_summary(all_off, n_labels),
            "per_file_method": "best lag = the one shift (searched within 500 ms) that puts most labels within 2 ms of a rise; "
                               "stored per item in tags.align_lag_ms, with tags.align_share = part of the labels it lines up",
            "per_file_lag_ms": {"min": float(lags.min()), "q25": float(np.percentile(lags, 25)), "median": float(np.median(lags)),
                                "q75": float(np.percentile(lags, 75)), "max": float(lags.max())},
            "files": len(items),
            "files_with_lag_over_ms": {str(k): int((np.abs(lags) > k).sum()) for k in (2, 5, 10, 20, 50)},
            "files_with_lag_over_5_ms": off_files,
            "note": "there is no single offset for the whole set, but many single files are shifted by a fixed amount. "
                    "Labels are NOT moved. To line a file up, add tags.align_lag_ms / 1000 to its label times.",
        },
        "measured_label_offset_ms": offset_summary(all_off, n_labels)["median_ms"],
        "measured_label_offset_note": "this median over all labels hides the problem: single files are off by up to about "
                                      "0.1 s, see label_offset_check.files_with_lag_over_ms and tags.align_lag_ms",
        "pitches_not_in_mapping_per_kit": {k: dict(v) for k, v in sorted(odd_by_kit.items())},
        "labels_shifted": False,
    }
    write_manifest("egmd", items, info)
    with open(ROOT / "selection.json", "w") as f:
        json.dump(picks, f, indent=0)
    print("audio format:", dict(formats))
    print("pitches not in mapping:", unknown, "| labels after end of audio:", late)
    print("offset, 5 files:", json.dumps(five_rows))
    print("offset, 5 files together:", json.dumps(info["label_offset_check"]["five_files_together"]))
    print("offset, all files:", json.dumps(info["label_offset_check"]["all_files_together"]))
    print("per-file best lag:", json.dumps(info["label_offset_check"]["per_file_lag_ms"]),
          "files with lag over N ms:", json.dumps(info["label_offset_check"]["files_with_lag_over_ms"]))
    print("pitches not in mapping, per kit:", json.dumps(info["pitches_not_in_mapping_per_kit"]))


if __name__ == "__main__":
    sys.exit(main())
