"""Build the ENST-Drums manifests (the LOCKED final test set of the study).

Steps
  unpack  unpacks /home/user/drums-data/dl/ENST-drums-audio.tar.bz2 into
          /home/user/drums-data/enst/ (one core, about 7 minutes, done once).
  build   reads the label files and the wav files and writes, in the format of
          data_tools/MANIFEST.md, to /home/user/drums-data/manifests/:
            enst_drum_only.json  every labelled track, audio = wet_mix
            enst_full_mix.json   minus-one tracks: 2/3 wet_mix + 1/3 accompaniment
            enst_no_drums.json   the same accompaniment files alone (no drums)
          plus one .info.json each and enst_report.json (all the numbers it prints).
  align   file check on 5 fixed files: do the label times sit where the sound
          gets loud? Uses plain signal energy only.

This script never runs a drum detector, an onset detector or a model on ENST audio.
The label mapping lives in d50/enst.py and is explained in data_tools/ENST.md.

How to run (from research/drums-50kb/):
  /home/user/drums-data/venv/bin/python -I data_tools/build_enst.py unpack
  /home/user/drums-data/venv/bin/python -I data_tools/build_enst.py build
  /home/user/drums-data/venv/bin/python -I data_tools/build_enst.py align
"""
from __future__ import annotations
import bz2
import hashlib
import json
import re
import sys
import tarfile
from collections import Counter
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))  # our own d50 package (python -I does not add it)
import numpy as np
import soundfile as sf
from d50 import enst
from d50.match import merge_close

ARCHIVE = Path("/home/user/drums-data/dl/ENST-drums-audio.tar.bz2")
ROOT = enst.ROOT                    # /home/user/drums-data/enst/ENST-drums-public
UNPACK_TO = ROOT.parent
DONE = UNPACK_TO / ".unpack_done"
OUT = enst.MANIFESTS
DRUM_GAIN, MUSIC_GAIN = 2 / 3, 1 / 3   # the usual ENST "minus-one" mix: 2/3 drums + 1/3 accompaniment
MINUS_ONE = ("minus-one", "MIDI-minus-one")
# what the words of a file name mean, per track type (file name = number_type_word_word...)
WORDS = {"hits": ("instrument", "sticks", "count"),
         "phrase": ("style", "complexity", "tempo", "sticks"),
         "solo": ("style", "sticks"),
         "minus-one": ("style", "sticks"),
         "MIDI-minus-one": ("style", "sticks")}
LICENCE = ("CC BY-NC-ND 4.0 (Attribution-NonCommercial-NoDerivatives). Research use only, no commercial use. "
           "Do not share the audio or any mix made from it.")
SOURCE = "https://zenodo.org/records/7432188 file ENST-drums-audio.tar.bz2 (md5 654108e1e82e7dd88f79732eaa54b564)"
CITE = ("O. Gillet and G. Richard, ENST-Drums: an extensive audio-visual database for drum signals processing, "
        "Proc. ISMIR 2006, Victoria, Canada")
ALIGN_FRAME = 0.002  # the alignment check measures energy in 2 ms steps ...
ALIGN_HALF = 50      # ... from 50 steps (100 ms) before to 50 steps after each label


# ---------------------------------------------------------------- unpack
def unpack():
    """Unpack the archive with Python's tarfile and the 'data' filter.

    The 'data' filter refuses absolute paths, '..' paths, links that point
    outside the folder and device files, so the archive can only write
    plain files below UNPACK_TO. bzip2 runs inside this one process (one core).

    bz2.open + mode "r|" is used on purpose: tarfile's own "r|bz2" mode gets
    extremely slow here, because the silent files in the archive unpack to
    very large blocks that it copies again and again.
    """
    if DONE.exists():
        print("already unpacked:", UNPACK_TO)
        return
    UNPACK_TO.mkdir(parents=True, exist_ok=True)
    n = size = 0
    with bz2.open(ARCHIVE, "rb") as raw, tarfile.open(fileobj=raw, mode="r|") as tar:
        for member in tar:
            tar.extract(member, UNPACK_TO, filter="data")
            n += 1
            size += member.size
            if n % 500 == 0:
                print(f"{n} entries, {size / 1e9:.2f} GB", flush=True)
    DONE.write_text(f"{n} entries, {size} bytes\n")
    print(f"done: {n} entries, {size / 1e9:.2f} GB in {UNPACK_TO}")


# ---------------------------------------------------------------- small readers
def rel(path):
    return str(Path(path).relative_to(ROOT))


def read_labels(path, problems):
    """Label file -> list of (time in seconds, label). Each line looks like '0.831 bd'."""
    out = []
    for n, line in enumerate(path.read_text(encoding="latin-1").splitlines(), 1):
        parts = line.split()
        if not parts:
            continue
        try:
            if len(parts) != 2:
                raise ValueError(line)
            out.append((float(parts[0]), parts[1]))
        except ValueError:
            problems.append(f"{rel(path)} line {n}: cannot read {line!r} (line skipped)")
    return out


def wav_info(path):
    """Sample rate, length and channels from the wav header."""
    i = sf.info(str(path))
    return dict(rate=i.samplerate, frames=i.frames, channels=i.channels, length=i.frames / i.samplerate,
                subtype=i.subtype)


def level(path):
    """(number of samples read, peak, RMS) of a whole file. Plain file check: finds silent or broken files."""
    x, _ = sf.read(str(path), dtype="float32", always_2d=True)
    if len(x) == 0:
        return 0, 0.0, 0.0
    return len(x), float(np.abs(x).max()), float(np.sqrt(np.mean(np.square(x, dtype=np.float64))))


def md5(path):
    h = hashlib.md5()
    with open(path, "rb") as f:
        for block in iter(lambda: f.read(1 << 20), b""):
            h.update(block)
    return h.hexdigest()


def parse_name(stem):
    """'036_phrase_disco_simple_slow_sticks' -> ('036', 'phrase', ['disco', 'simple', 'slow', 'sticks'])."""
    parts = stem.split("_")
    return parts[0], parts[1], parts[2:]


def safe(text):
    """Make a name file-system safe (one file name has ' in it)."""
    return re.sub(r"[^A-Za-z0-9._-]", "-", text)


def tracks(problems):
    """One dict per labelled track of every drummer, with its labels and the facts from the wav headers."""
    out = []
    for drummer in sorted(p.name for p in ROOT.iterdir() if p.is_dir()):
        audio = ROOT / drummer / "audio"
        for path in sorted((ROOT / drummer / "annotation").glob("*.txt")):
            number, kind, words = parse_name(path.stem)
            files = {}
            for folder in sorted(p.name for p in audio.iterdir() if p.is_dir()):
                wav = audio / folder / (path.stem + ".wav")
                if wav.exists():
                    files[folder] = wav
            out.append(dict(drummer=drummer, name=path.stem, number=number, type=kind, words=words,
                            labels=read_labels(path, problems), files=files,
                            info={k: wav_info(files[k]) for k in ("wet_mix", "dry_mix", "accompaniment") if k in files}))
    return out


# ---------------------------------------------------------------- build
def make_item(kind, track, audio, length, events, has_drums, extra):
    tags = dict(type=track["type"], minus_one=track["type"] in MINUS_ONE, drummer=track["drummer"],
                track=track["number"], words=track["words"])
    names = WORDS.get(track["type"], ())
    if len(names) == len(track["words"]):
        tags.update(zip(names, track["words"]))
    tags.update(extra)
    return dict(id=f"enst/{kind}/{track['drummer']}/{safe(track['name'])}", dataset=f"enst_{kind}",
                group=f"enst/{track['drummer']}", kit=track["drummer"], audio=audio, start=None, duration=None,
                length=length, has_drums=has_drums, events=events, tags=tags)


def summary(items):
    """Tracks, minutes and label counts for all items and per drummer."""
    out = {}
    for it in items:
        for key in ("all", it["kit"]):
            s = out.setdefault(key, dict(tracks=0, minutes=0.0, kick=0, snare=0, cymbal=0, other=0,
                                         cymbal_after_30ms_merge=0, kick_pairs_under_30ms=0,
                                         snare_pairs_under_30ms=0, types={}))
            s["tracks"] += 1
            s["minutes"] += it["length"] / 60
            s["types"][it["tags"]["type"]] = s["types"].get(it["tags"]["type"], 0) + 1
            for e in it["events"]:
                s[e[1]] += 1
            scored = enst.labels(it)
            s["cymbal_after_30ms_merge"] += len(scored["cymbal"])
            for c in ("kick", "snare"):
                s[f"{c}_pairs_under_30ms"] += len(scored[c]) - len(merge_close(scored[c], 0.03))
    return out


def build():
    if not DONE.exists():
        raise SystemExit("run the 'unpack' step first")
    problems, notes = [], []
    all_tracks = tracks(problems)
    drummers = sorted({t["drummer"] for t in all_tracks})
    report = dict(drummers=drummers, folders={}, wav_formats={}, files_not_wav_or_txt=[], labels={}, minus_one=[], sets={})

    # ---- what is in the folders
    for p in sorted(ROOT.rglob("*")):
        if p.is_file() and p.suffix not in (".wav", ".txt"):
            report["files_not_wav_or_txt"].append(rel(p))
    for d in drummers:
        labelled = {t["name"] for t in all_tracks if t["drummer"] == d}
        report["folders"][d] = dict(label_files=len(labelled))
        for folder in sorted(p for p in (ROOT / d / "audio").iterdir() if p.is_dir()):
            wavs = {p.stem for p in folder.glob("*.wav")}
            report["folders"][d][folder.name] = len(wavs)
            for wav in folder.glob("*.wav"):   # header of every wav file: which formats are there?
                i = wav_info(wav)
                kind = folder.name if folder.name in ("wet_mix", "dry_mix", "accompaniment") else "microphones"
                key = f"{kind}: {i['rate']} Hz, {i['channels']} channel(s), {i['subtype']}"
                report["wav_formats"][key] = report["wav_formats"].get(key, 0) + 1
            if folder.name == "accompaniment":
                continue  # checked one by one below
            if wavs - labelled:
                problems.append(f"{d}/audio/{folder.name}: {len(wavs - labelled)} wav files without a label file "
                                f"(left out): {sorted(wavs - labelled)[:5]}")
            if labelled - wavs:
                problems.append(f"{d}/audio/{folder.name}: {len(labelled - wavs)} labelled tracks without a wav file: "
                                f"{sorted(labelled - wavs)[:5]}")

    # ---- every accompaniment file: silent or music?
    acc_level = {}
    for d in drummers:
        for wav in sorted((ROOT / d / "audio" / "accompaniment").glob("*.wav")):
            acc_level[(d, wav.stem)] = level(wav)
    silent = sum(1 for v in acc_level.values() if v[1] == 0.0)
    notes.append(f"accompaniment folder: {len(acc_level)} wav files, {silent} of them are fully silent (peak 0), "
                 f"{len(acc_level) - silent} hold music")

    sets = {"drum_only": [], "full_mix": [], "no_drums": []}
    label_count = Counter()
    name_differs = []   # 'hits' tracks whose file name ("..._x5") gives another number of hits than the label file
    for t in all_tracks:
        where = f"{t['drummer']}/{t['name']}"
        # ---- drum-only audio: wet_mix (dry_mix only if there is no wet_mix)
        source = "wet_mix" if "wet_mix" in t["files"] else "dry_mix" if "dry_mix" in t["files"] else None
        if source is None:
            problems.append(f"{where}: no wet_mix and no dry_mix file, track left out")
            continue
        if source == "dry_mix":
            problems.append(f"{where}: no wet_mix file, dry_mix used")
        drums = t["info"][source]
        read, peak, rms = level(t["files"][source])
        if read != drums["frames"]:
            problems.append(f"{where}: {source} header says {drums['frames']} samples but {read} could be read")
        if peak == 0.0:
            problems.append(f"{where}: {source} is fully silent")
        if drums["rate"] != 44100 or drums["channels"] != 2 or drums["subtype"] != "PCM_16":
            problems.append(f"{where}: {source} is {drums['rate']} Hz, {drums['channels']} channels, {drums['subtype']}")
        if "dry_mix" in t["info"] and source == "wet_mix" and (
                t["info"]["dry_mix"]["frames"], t["info"]["dry_mix"]["rate"]) != (drums["frames"], drums["rate"]):
            problems.append(f"{where}: wet_mix has {drums['frames']} samples at {drums['rate']} Hz, "
                            f"dry_mix has {t['info']['dry_mix']['frames']} at {t['info']['dry_mix']['rate']} Hz")

        # ---- labels
        if not t["labels"]:
            problems.append(f"{where}: label file is empty")
        if [x[0] for x in t["labels"]] != sorted(x[0] for x in t["labels"]):
            notes.append(f"{where}: label lines are not in time order (sorted here)")
        # a label after the end of the file has no sound to find: it is left out of the events (and reported)
        outside = [list(x) for x in t["labels"] if not 0.0 <= x[0] <= drums["length"]]
        if outside:
            problems.append(f"{where}: {len(outside)} label(s) outside the audio (0 .. {drums['length']:.3f} s), "
                            f"left out of the events: {outside}")
        twice = [k for k, n in Counter(t["labels"]).items() if n > 1]
        if twice:
            problems.append(f"{where}: {len(twice)} label lines are there twice (same time, same label), kept: {twice[:5]}")
        if t["type"] == "hits" and t["words"][-1] != f"x{len(t['labels'])}":
            name_differs.append(f"{where} has {len(t['labels'])} labels")
        events = [[time, enst.label_class(label), label, None] for time, label in sorted(t["labels"])
                  if 0.0 <= time <= drums["length"]]
        for _, label in t["labels"]:
            label_count[(label, t["drummer"])] += 1
            if t["type"] in MINUS_ONE:
                label_count[(label, "minus_one_tracks")] += 1
        base = dict(source_rate=drums["rate"], channels=drums["channels"])
        if outside:
            base["labels_outside_audio"] = outside
        sets["drum_only"].append(make_item("drum_only", t, [dict(path=str(t["files"][source]), gain=1.0)],
                                           drums["length"], events, True, dict(base, drums=source, peak=round(peak, 4))))

        # ---- accompaniment
        music = t["info"].get("accompaniment")
        has_music = music is not None and acc_level[(t["drummer"], t["name"])][1] > 0.0
        if t["type"] not in MINUS_ONE:
            if has_music:
                problems.append(f"{where}: not a minus-one track but its accompaniment file is not silent (not used)")
            continue
        if music is None:
            problems.append(f"{where}: minus-one track without accompaniment file (not in full_mix)")
            continue
        if not has_music:
            problems.append(f"{where}: minus-one track but the accompaniment file is silent (not in full_mix)")
            continue
        _, music_peak, music_rms = acc_level[(t["drummer"], t["name"])]
        diff = music["frames"] - drums["frames"]
        if music["rate"] != drums["rate"]:
            problems.append(f"{where}: accompaniment is {music['rate']} Hz but {source} is {drums['rate']} Hz")
        if music["channels"] != drums["channels"]:
            problems.append(f"{where}: accompaniment has {music['channels']} channels, {source} has {drums['channels']}")
        if diff != 0:
            notes.append(f"{where}: accompaniment is {diff} samples ({diff / music['rate'] * 1000:+.1f} ms) "
                         f"{'longer' if diff > 0 else 'shorter'} than {source}")
        report["minus_one"].append(dict(drummer=t["drummer"], name=t["name"], type=t["type"],
                                        drums_seconds=round(drums["length"], 3), music_seconds=round(music["length"], 3),
                                        length_difference_samples=diff, drums_peak=round(peak, 4),
                                        music_peak=round(music_peak, 4), drums_rms=round(rms, 4),
                                        music_rms=round(music_rms, 4), labels=len(events)))
        mix = [dict(path=str(t["files"][source]), gain=DRUM_GAIN), dict(path=str(t["files"]["accompaniment"]), gain=MUSIC_GAIN)]
        # the loader pads the shorter file with silence, so the item is as long as the longer file
        sets["full_mix"].append(make_item("full_mix", t, mix, max(drums["length"], music["length"]), events, True,
                                          dict(base, drums=source, drums_seconds=drums["length"],
                                               music_seconds=music["length"])))
        sets["no_drums"].append(make_item("no_drums", t, [dict(path=str(t["files"]["accompaniment"]), gain=1.0)],
                                          music["length"], [], False,
                                          dict(source_rate=music["rate"], channels=music["channels"],
                                               peak=round(music_peak, 4), md5=md5(t["files"]["accompaniment"]))))

    notes.append(f"'hits' tracks where the number in the file name (x5 = 5 hits) is not the number of labels: "
                 f"{len(name_differs)} of {sum(t['type'] == 'hits' for t in all_tracks)}: {name_differs}")
    # ---- how loud are the drums against the music in the 2/3 + 1/3 mix?
    balance = sorted(20 * np.log10(DRUM_GAIN * m["drums_rms"] / (MUSIC_GAIN * m["music_rms"])) for m in report["minus_one"])
    notes.append(f"enst_full_mix: drums RMS against music RMS inside the mix: lowest {balance[0]:+.1f} dB, "
                 f"middle {float(np.median(balance)):+.1f} dB, highest {balance[-1]:+.1f} dB")
    # ---- the same backing music is used by more than one drummer: say so
    same = Counter(it["tags"]["md5"] for it in sets["no_drums"])
    notes.append(f"enst_no_drums: {len(sets['no_drums'])} files, {len(same)} different files by md5, "
                 f"{len({it['tags'].get('style') for it in sets['no_drums']})} different style names")

    # ---- write
    OUT.mkdir(parents=True, exist_ok=True)
    for kind, items in sets.items():
        ids = [it["id"] for it in items]
        assert len(ids) == len(set(ids)), "ids must be unique"
        assert all(re.fullmatch(r"[A-Za-z0-9._/-]+", i) for i in ids), "ids must be file-system safe"
        json.dump(items, open(OUT / f"enst_{kind}.json", "w"))
        info = dict(licence=LICENCE, source=SOURCE, cite=CITE, role="LOCKED final test set: never train or tune on it",
                    label_mapping="research/drums-50kb/data_tools/ENST.md (code: d50/enst.py label_class)",
                    items=len(items), minutes=sum(i["length"] for i in items) / 60)
        if kind == "full_mix":
            info["mix"] = "2/3 wet_mix (drums) + 1/3 accompaniment, summed sample by sample"
        json.dump(info, open(OUT / f"enst_{kind}.info.json", "w"), indent=1)
        report["sets"][f"enst_{kind}"] = summary(items)

    for (label, column), n in label_count.items():
        row = report["labels"].setdefault(label, {"class": enst.label_class(label), "total": 0})
        row[column] = n
        if column != "minus_one_tracks":
            row["total"] += n
    report["labels"] = dict(sorted(report["labels"].items(), key=lambda kv: -kv[1]["total"]))
    report["problems"], report["notes"] = problems, notes
    json.dump(report, open(OUT / "enst_report.json", "w"), indent=1)
    show(report)


def show(report):
    """Print the report in plain text."""
    print("FOLDERS (number of files)")
    for d, row in report["folders"].items():
        print(f"  {d}: " + ", ".join(f"{k} {v}" for k, v in row.items()))
    print("WAV FORMATS (from the headers):", report["wav_formats"])
    print("FILES THAT ARE NOT .wav OR .txt:", report["files_not_wav_or_txt"] or "none")
    for name, by in report["sets"].items():
        print(f"\n{name}")
        for key, s in by.items():
            print(f"  {key:10s} tracks {s['tracks']:4d}  minutes {s['minutes']:7.2f}  kick {s['kick']:6d}  snare {s['snare']:6d}"
                  f"  cymbal {s['cymbal']:6d} (after 30 ms merge {s['cymbal_after_30ms_merge']:6d})  other {s['other']:6d}"
                  f"  | kick/snare pairs closer than 30 ms: {s['kick_pairs_under_30ms']}/{s['snare_pairs_under_30ms']}"
                  f"  | types {s['types']}")
    print("\nLABELS as found in the label files (original label, class, total, per drummer, in the minus-one tracks)")
    for label, row in report["labels"].items():
        per = ", ".join(f"{d} {row.get(d, 0)}" for d in report["drummers"] + ["minus_one_tracks"])
        print(f"  {label:7s} {row['class']:7s} {row['total']:6d}   {per}")
    print(f"  {len(report['labels'])} different labels, {sum(r['total'] for r in report['labels'].values())} label lines")
    print(f"\nMINUS-ONE TRACKS ({len(report['minus_one'])})")
    for m in report["minus_one"]:
        print(f"  {m['drummer']} {m['name']:55s} drums {m['drums_seconds']:8.3f} s  music {m['music_seconds']:8.3f} s"
              f"  diff {m['length_difference_samples']:+d} samples  peaks {m['drums_peak']:.3f}/{m['music_peak']:.3f}"
              f"  rms {m['drums_rms']:.3f}/{m['music_rms']:.3f}  labels {m['labels']}")
    print(f"\nNOTES ({len(report['notes'])})")
    for line in report["notes"]:
        print("  " + line)
    print(f"\nPROBLEMS ({len(report['problems'])})")
    for line in report["problems"]:
        print("  " + line)


# ---------------------------------------------------------------- file-alignment check
def energy_around(mono, rate, time):
    """Sound energy in 2 ms steps from 100 ms before to 100 ms after `time`, scaled so the top value is 1.

    Step number ALIGN_HALF is the 2 ms right after `time`. Returns None too close to the ends of the file.
    """
    step = int(round(ALIGN_FRAME * rate))
    start = int(round(time * rate)) - ALIGN_HALF * step
    if start < 0 or start + 2 * ALIGN_HALF * step > len(mono):
        return None
    energy = np.square(mono[start:start + 2 * ALIGN_HALF * step]).reshape(-1, step).mean(axis=1)
    return energy / energy.max() if energy.max() > 0 else None


def align():
    """Do label times sit where the sound gets loud? Checked on 5 fixed files only.

    The files are fixed by a rule, not picked by looking: the first 'hits' track of
    every drummer, the first 'minus-one' track of drummer_1 and the first 'phrase'
    track of drummer_2 (wet_mix files). For each file the energy around every label
    is cut out (energy_around), the cuts are averaged, and the place where the
    average rises most is printed. With well aligned files that is a few ms from the label.
    For the 'hits' files (single strokes with silence between them) the start of the
    sound of every stroke is printed too: the first step within 20 dB of the stroke's top level.
    This is a file check, not a score: no detector is used and nothing is counted as hit or miss.
    """
    drum_only = enst.items("drum_only")

    def first(drummer, kind):
        return next(it for it in drum_only if it["kit"] == drummer and it["tags"]["type"] == kind)

    drummers = sorted({it["kit"] for it in drum_only})
    chosen = [first(d, "hits") for d in drummers] + [first(drummers[0], "minus-one"), first(drummers[1], "phrase")]
    assert len(chosen) <= 5
    ms = ALIGN_FRAME * 1000
    for it in chosen:
        x, rate = sf.read(it["audio"][0]["path"], dtype="float32", always_2d=True)
        mono = x.mean(axis=1)
        cuts = [c for c in (energy_around(mono, rate, e[0]) for e in it["events"]) if c is not None]
        mean = np.mean(cuts, axis=0)
        rise = (int(np.argmax(np.diff(mean))) + 1 - ALIGN_HALF) * ms
        ratio = mean[ALIGN_HALF:ALIGN_HALF + 10].mean() / max(mean[ALIGN_HALF - 10:ALIGN_HALF].mean(), 1e-12)
        print(f"{it['id']}: {len(cuts)} of {len(it['events'])} labels used, the average energy rises most "
              f"{rise:+.0f} ms from the label, energy in the 20 ms after / before the label = {ratio:.1f}")
        if it["tags"]["type"] == "hits":
            starts = [(int(np.argmax(c >= 0.01)) - ALIGN_HALF) * ms for c in cuts]
            print("    start of the sound of each stroke, ms from its label:", " ".join(f"{v:+.0f}" for v in starts))


if __name__ == "__main__":
    step = sys.argv[1] if len(sys.argv) > 1 else "build"
    {"unpack": unpack, "build": build, "align": align}[step]()
