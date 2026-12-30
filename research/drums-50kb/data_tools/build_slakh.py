"""Build four manifests from a small part of Slakh2100 (synthesised multi-track music, CC BY 4.0).

  slakh_mix.json      mix.flac (music with drums), drum labels
  slakh_drums.json    the drum stem alone, same labels
  slakh_nodrums.json  nodrums.flac = mix - drum stem (music without drums), no labels
  slakh_bass.json     bass.flac = the bass stem(s) alone ("bass without kick"), no labels

Slakh2100 is ONE 104 GB tar.gz on Zenodo (record 4599666). Its files are in RANDOM order: the files of
one track are spread over the whole archive. So "read the first 120 tracks and stop" is not possible, and
this script never downloads the whole archive. It works in four steps (each step is skipped when done):

  1 meta    git-clone a small mirror of all metadata.yaml + MIDI files (Hugging Face, about 340 MB).
  2 stream  read the official Zenodo archive from its first byte and keep only drum stems and bass stems,
            until 120 tracks have their drum stem and 120 tracks have all their bass stems
            (about 9 % of the archive). Every metadata/MIDI file that passes by is compared with the
            mirror, and the SHA-256 of every mix.flac that passes by is written down.
  3 mix     download mix.flac of the 120 drum tracks from a second mirror, check each SHA-256 against the
            mirror's own list; mixes that also passed by in step 2 must equal the official file.
  4 build   nodrums.flac = mix - drum stem (exact 16-bit arithmetic), bass.flac, labels from the drum
            MIDI (General MIDI drum map), checks, manifests, delete the stems that are not used.

Run everything (about 30 minutes, needs about 6 GB under /home/user/drums-data/slakh/):
  /home/user/drums-data/venv/bin/python -I /home/user/channel4/research/drums-50kb/data_tools/build_slakh.py
Small trial in another folder (3 tracks, writes no manifests):
  /home/user/drums-data/venv/bin/python -I .../build_slakh.py --tracks 3 --root /home/user/drums-data/slakh_trial
"""
from __future__ import annotations
import hashlib, io, json, random, re, shutil, subprocess, sys, tarfile, time
from collections import Counter, deque
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))      # our own folder (needed because of -I)
import numpy as np
import soundfile as sf
from build_idmt import (DATA, curl, note_ons, rise_times, label_offsets, best_lag, offset_summary, write_manifest)

ARCHIVE = "https://zenodo.org/api/records/4599666/files/slakh2100_flac_redux.tar.gz/content"
ARCHIVE_SIZE = 104322767708                       # bytes, from the Zenodo record (md5 f4b71b6c45ac9b506f59788456b3f0c4)
AGENT = "Mozilla/5.0 (research-client)"
META_REPO = "https://huggingface.co/datasets/aashishbishow/slakh2100_midi_only_redux"
META_COMMIT = "83a7bd14f7ee403bb896e1d7466b7704c1831bcd"
MIX_REPO = "DreamyWanderer/Slakh2100-FLAC-Redux-Reduced"
MIX_COMMIT = "368add9a2d203ba8a416c44dff8936e720f83704"
SPLITS = ("train", "validation", "test")          # the folder "omitted" (same songs again) is never used
SEED = 50000
READ_LIMIT = 13 << 30                             # stop reading the archive here even if the goal is not reached

ROOT = DATA / "slakh"
TRACKS = 120
for i, a in enumerate(sys.argv):
    if a == "--root":
        ROOT = Path(sys.argv[i + 1])
    if a == "--tracks":
        TRACKS = int(sys.argv[i + 1])
TRIAL = "--root" in sys.argv or "--tracks" in sys.argv
META = DATA / "slakh" / "midi_mirror"             # step 1
STAGE = ROOT / "stream"                           # step 2 puts stems here
KEEP = ROOT / "tracks"                            # final files, one folder per track

# General MIDI drum map. Any other pitch becomes "other".
GM_CLASS = {35: "kick", 36: "kick", 38: "snare", 40: "snare", 37: "other", 39: "other",
            42: "cymbal", 44: "cymbal", 46: "cymbal",
            49: "cymbal", 51: "cymbal", 52: "cymbal", 53: "cymbal", 55: "cymbal", 57: "cymbal", 59: "cymbal",
            41: "other", 43: "other", 45: "other", 47: "other", 48: "other", 50: "other"}


# ---------- step 1: metadata ----------

def value(text):
    """Turn a YAML scalar into bool, number or string."""
    text = text.strip().strip("'\"")
    if text in ("true", "false"):
        return text == "true"
    try:
        return float(text) if re.search(r"[.eE]", text) else int(text)
    except ValueError:
        return text


def read_metadata(path):
    """Tiny reader for Slakh's metadata.yaml: 'key: value' lines, and under 'stems:' one block per stem."""
    meta, stems, stem = {}, {}, None
    for line in Path(path).read_text().splitlines():
        if not line.strip():
            continue
        key, _, rest = line.strip().partition(":")
        if not line.startswith(" "):
            meta[key] = value(rest)
        elif line.startswith("    ") and stem:
            stems[stem][key] = value(rest)
        else:
            stem = key
            stems[stem] = {}
    meta["stems"] = stems
    return meta


def load_tracks():
    """Clone the metadata mirror (once) and return {track id: split, drum stems, bass stems, metadata}."""
    if not META.is_dir():
        META.parent.mkdir(parents=True, exist_ok=True)
        subprocess.run(["git", "clone", "--quiet", "--depth", "1", META_REPO, str(META)], check=True,
                       env={"GIT_LFS_SKIP_SMUDGE": "1", **__import__("os").environ})
    head = subprocess.run(["git", "-C", str(META), "rev-parse", "HEAD"], capture_output=True, text=True).stdout.strip()
    if head != META_COMMIT:
        print("WARNING: metadata mirror is at commit", head, "but this script was written for", META_COMMIT)
    tracks = {}
    for split in SPLITS:
        for d in sorted((META / split).iterdir()):
            meta = read_metadata(d / "metadata.yaml")
            ok = {s: v for s, v in meta["stems"].items() if v.get("audio_rendered")}
            tracks[d.name] = {"split": split, "meta": meta,
                              "drum": sorted(s for s, v in ok.items() if v.get("is_drum")),
                              "bass": sorted(s for s, v in ok.items() if v.get("inst_class") == "Bass" and not v.get("is_drum"))}
    return tracks


# ---------- step 2: read the start of the official archive ----------

class Pieces(io.RawIOBase):
    """A big file on a web server, read from its first byte as one stream.

    It is fetched in pieces of 32 MB with HTTP range requests, 4 at a time (one connection alone is slow),
    and handed out in the right order. `pos` = bytes handed out so far.
    """

    def __init__(self, url, size, piece=32 << 20, workers=4):
        self.url, self.size, self.piece = url, size, piece
        self.pool = ThreadPoolExecutor(workers)
        self.jobs, self.procs, self.stopped = deque(), set(), False
        self.asked, self.buf, self.off, self.pos = 0, b"", 0, 0
        for _ in range(workers + 1):
            self._ask()

    def _ask(self):
        a = self.asked * self.piece
        if a < self.size:
            self.jobs.append(self.pool.submit(self._get, a, min(self.size, a + self.piece)))
            self.asked += 1

    def _get(self, a, b):
        for attempt in range(8):
            if self.stopped:
                return b""
            p = subprocess.Popen(["curl", "-s", "-L", "--fail", "-A", AGENT, "--max-time", "900", "-r", f"{a}-{b - 1}", self.url],
                                 stdout=subprocess.PIPE)
            self.procs.add(p)
            data = p.communicate()[0]
            self.procs.discard(p)
            if p.returncode == 0 and len(data) == b - a:
                return data
            time.sleep(5 * (attempt + 1))
        raise IOError(f"range {a}-{b} failed")

    def readable(self):
        return True

    def readinto(self, out):
        if self.off >= len(self.buf):
            if not self.jobs:
                return 0
            self.buf, self.off = self.jobs.popleft().result(), 0
            self._ask()
        n = min(len(out), len(self.buf) - self.off)
        out[:n] = self.buf[self.off:self.off + n]
        self.off += n
        self.pos += n
        return n

    def stop(self):
        """Kill the running downloads."""
        self.stopped = True
        for p in list(self.procs):
            p.kill()
        self.pool.shutdown(wait=True, cancel_futures=True)


def stream(tracks):
    """Step 2. Returns the state dict (also saved as stream_state.json)."""
    state_file = ROOT / "stream_state.json"
    if state_file.is_file():
        return json.loads(state_file.read_text())
    state = {"drum_done": [], "bass_done": [], "drum_midi_empty": [], "mix_sha256": {}, "small_files_same": 0,
             "small_files_differ": [], "split_differs": [], "files_seen": 0, "stems_kept": 0}
    have = {}
    src = Pieces(ARCHIVE, ARCHIVE_SIZE)
    tar = tarfile.open(fileobj=io.BufferedReader(src, 1 << 20), mode="r|gz")
    started, shown = time.time(), 0
    for m in tar:
        if src.pos - shown >= (512 << 20):
            shown = src.pos
            print(f"  read {src.pos / 2**30:.2f} GB in {time.time() - started:.0f} s, drum tracks {len(state['drum_done'])}, "
                  f"bass tracks {len(state['bass_done'])}, mixes seen {len(state['mix_sha256'])}", flush=True)
        if src.pos > READ_LIMIT:
            state["stopped_because"] = "read limit reached"
            break
        parts = m.name.split("/")                 # slakh2100_flac_redux/train/Track00001/stems/S01.flac
        if not m.isfile() or len(parts) < 4 or parts[1] not in SPLITS or parts[2] not in tracks:
            continue
        state["files_seen"] += 1
        track, rest = parts[2], "/".join(parts[3:])
        t = tracks[track]
        if t["split"] != parts[1] and track not in state["split_differs"]:
            state["split_differs"].append(track)
        stem = re.fullmatch(r"stems/(S\d\d)\.flac", rest)
        if rest == "mix.flac":
            state["mix_sha256"][track] = hashlib.sha256(tar.extractfile(m).read()).hexdigest()
        elif rest in ("metadata.yaml", "all_src.mid") or re.fullmatch(r"MIDI/S\d\d\.mid", rest):
            mirror = META / t["split"] / track / rest
            if mirror.is_file() and mirror.read_bytes() == tar.extractfile(m).read():
                state["small_files_same"] += 1
            else:
                state["small_files_differ"].append(f"{track}/{rest}")
        elif stem and (stem[1] in t["drum"] or stem[1] in t["bass"]):
            out = STAGE / track / (stem[1] + ".flac")
            out.parent.mkdir(parents=True, exist_ok=True)
            out.write_bytes(tar.extractfile(m).read())
            state["stems_kept"] += 1
            have.setdefault(track, set()).add(stem[1])
            if t["drum"] and set(t["drum"]) <= have[track] and track not in state["drum_done"] + state["drum_midi_empty"]:
                notes = sum(len(note_ons(META / t["split"] / track / "MIDI" / (s + ".mid"))) for s in t["drum"])
                state["drum_done" if notes else "drum_midi_empty"].append(track)
            if t["bass"] and set(t["bass"]) <= have[track] and track not in state["bass_done"]:
                state["bass_done"].append(track)
            if len(state["drum_done"]) >= TRACKS and len(state["bass_done"]) >= TRACKS:
                state["stopped_because"] = f"{TRACKS} drum tracks and {TRACKS} bass tracks are complete"
                break
    state["bytes_read"] = src.pos
    state["seconds"] = round(time.time() - started)
    src.stop()
    state_file.write_text(json.dumps(state, indent=1))
    print(f"stream: read {src.pos / 2**30:.2f} GB of {ARCHIVE_SIZE / 2**30:.1f} GB, {state['stopped_because']}", flush=True)
    return state


# ---------- step 3: the mixes ----------

def mix_listing():
    """{track: [sha256, size]} of every mix.flac in the mix mirror (from the mirror's file list, saved once)."""
    cache = DATA / "slakh" / "mix_listing.json"
    if cache.is_file():
        return json.loads(cache.read_text())
    out = {}
    for split in SPLITS:
        url = f"https://huggingface.co/api/datasets/{MIX_REPO}/tree/{MIX_COMMIT}/data/{split}?recursive=true&limit=1000"
        while url:
            body, _, link = curl(["-w", "\n%header{link}", url]).decode().rpartition("\n")
            for f in json.loads(body):
                if f["type"] == "file" and f["path"].endswith("/mix.flac"):
                    out[f["path"].split("/")[-2]] = [f["lfs"]["oid"], f["size"]]
            nxt = re.search(r'<([^>]+)>;\s*rel="next"', link)
            url = nxt[1] if nxt else None
            time.sleep(1)
    cache.write_text(json.dumps(out))
    return out


def get_mixes(chosen, tracks, listing):
    """Download mix.flac of the chosen tracks, 2 at a time, and check each against the mirror's SHA-256."""
    def one(track):
        out = KEEP / track / "mix.flac"
        if out.is_file() and hashlib.sha256(out.read_bytes()).hexdigest() == listing[track][0]:
            return
        url = f"https://huggingface.co/datasets/{MIX_REPO}/resolve/{MIX_COMMIT}/data/{tracks[track]['split']}/{track}/mix.flac"
        for attempt in range(6):
            data = curl([url])
            if hashlib.sha256(data).hexdigest() == listing[track][0]:
                out.parent.mkdir(parents=True, exist_ok=True)
                out.write_bytes(data)
                return
            time.sleep(10 * (attempt + 1))
        raise IOError("bad checksum for mix of " + track)
    with ThreadPoolExecutor(2) as pool:
        list(pool.map(one, chosen))


# ---------- step 4: files, labels, checks, manifests ----------

def read_int(path):
    """Read a mono 16-bit file as whole numbers. Returns (samples, sample rate)."""
    x, sr = sf.read(str(path), dtype="int16", always_2d=True)
    assert x.shape[1] == 1, path
    return x[:, 0].astype(np.int32), sr


def write_sum(out, files, n=None):
    """Write the sample-by-sample sum of mono 16-bit files (one file: plain copy). Returns clipped samples."""
    out.parent.mkdir(parents=True, exist_ok=True)
    if len(files) == 1 and n is None:
        shutil.copyfile(files[0], out)
        return 0
    parts = [read_int(f) for f in files]
    n = n or max(len(x) for x, _ in parts)
    total = np.zeros(n, dtype=np.int32)
    for x, _ in parts:
        total[:min(n, len(x))] += x[:n]
    clipped = int((np.abs(total) > 32767).sum())
    sf.write(str(out), np.clip(total, -32768, 32767).astype(np.int16), parts[0][1], subtype="PCM_16", format="FLAC")
    return clipped


def gain_of(part, whole):
    """How strongly `part` sits in `whole` (least squares). 1.0 = the part is in the sum at its own level."""
    return round(float((whole * part).sum() / max(1.0, (part * part).sum())), 4)


def build(tracks, state, listing):
    drum_tracks, bass_tracks = state["drum_done"][:TRACKS], state["bass_done"][:TRACKS]
    get_mixes(drum_tracks, tracks, listing)
    rows, bass_rows, pitch_count, formats, late = [], [], Counter(), Counter(), 0
    for track in drum_tracks:
        t = tracks[track]
        folder = KEEP / track
        shutil.copyfile(META / t["split"] / track / "metadata.yaml", folder / "metadata.yaml")
        (folder / "MIDI").mkdir(exist_ok=True)
        notes = []
        for s in t["drum"]:
            shutil.copyfile(META / t["split"] / track / "MIDI" / (s + ".mid"), folder / "MIDI" / (s + ".mid"))
            notes += note_ons(folder / "MIDI" / (s + ".mid"))
        write_sum(folder / "drums.flac", [STAGE / track / (s + ".flac") for s in t["drum"]])
        mix, sr = read_int(folder / "mix.flac")
        drums, sr2 = read_int(folder / "drums.flac")
        info = sf.info(str(folder / "mix.flac"))
        formats[f"{info.samplerate} Hz, {info.channels} channel(s), {info.subtype}"] += 1
        assert sr == sr2, track
        d = np.zeros(len(mix), dtype=np.int32)
        d[:min(len(mix), len(drums))] = drums[:len(mix)]
        rest = mix - d                                           # music without drums, exact
        clipped = int((np.abs(rest) > 32767).sum())
        sf.write(str(folder / "nodrums.flac"), np.clip(rest, -32768, 32767).astype(np.int16), sr, subtype="PCM_16", format="FLAC")
        length = len(mix) / sr
        late += sum(n[0] >= length for n in notes)
        notes = sorted(n for n in notes if n[0] < length)
        pitch_count.update(n[1] for n in notes)
        events = [[round(tm, 6), GM_CLASS.get(pitch, "other"), str(pitch), vel] for tm, pitch, vel in notes]
        times = [e[0] for e in events]
        rises = rise_times(drums.astype(np.float32) / 32768, sr)
        lag, share = best_lag(times, rises, 0.5)
        dd, md = d.astype(np.float64), mix.astype(np.float64)
        power = lambda v: float((v.astype(np.float64) ** 2).mean()) + 1e-9
        stem = t["meta"]["stems"][t["drum"][0]]
        rows.append({
            "track": track, "split": t["split"], "length": round(length, 6), "events": events,
            "kit": "+".join(re.sub(r"\.nk[mi]$", "", t["meta"]["stems"][s]["plugin_name"]) for s in t["drum"]),
            "tags": {"track": track, "split": t["split"], "drum_stems": t["drum"], "drum_plugin": stem["plugin_name"],
                     "drum_program_name": stem["midi_program_name"], "drum_program_num": stem["program_num"],
                     "sample_rate": sr, "channels": 1, "align_lag_ms": lag, "align_share": share,
                     "other_percussion_stems": sorted(v["midi_program_name"] for v in t["meta"]["stems"].values()
                                                      if v.get("audio_rendered") and v.get("inst_class") == "Percussive")},
            "check": {"track": track, "frames_mix": len(mix), "frames_drums": len(drums), "clipped_samples_nodrums": clipped,
                      "drum_gain_in_mix": gain_of(dd, md),
                      "drum_gain_in_mix_treble": gain_of(np.diff(dd), np.diff(md)),   # same on sample-to-sample changes
                      "drums_level_db_re_mix": round(10 * np.log10(power(d) / power(mix)), 1),
                      "nodrums_level_db_re_mix": round(10 * np.log10(power(rest) / power(mix)), 1)}})
    for track in bass_tracks:
        t = tracks[track]
        folder = KEEP / track
        folder.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(META / t["split"] / track / "metadata.yaml", folder / "metadata.yaml")
        clipped = write_sum(folder / "bass.flac", [STAGE / track / (s + ".flac") for s in t["bass"]])
        info = sf.info(str(folder / "bass.flac"))
        bass_rows.append({"track": track, "split": t["split"], "length": round(info.frames / info.samplerate, 6),
                          "tags": {"track": track, "split": t["split"], "bass_stems": t["bass"], "clipped_samples": clipped,
                                   "bass_plugins": [t["meta"]["stems"][s]["plugin_name"] for s in t["bass"]],
                                   "bass_program_names": [t["meta"]["stems"][s]["midi_program_name"] for s in t["bass"]],
                                   "sample_rate": info.samplerate, "channels": info.channels}})
    if STAGE.is_dir():
        shutil.rmtree(STAGE)                                     # stems of tracks that were not chosen
    return rows, bass_rows, pitch_count, formats, late


def item(part, row, files, has_drums, kit, tags):
    return {"id": f"slakh/{part}/{row['track']}", "dataset": "slakh", "group": f"slakh/{row['track']}", "kit": kit,
            "audio": [{"path": str(KEEP / row["track"] / f), "gain": 1.0} for f in files], "start": None, "duration": None,
            "length": row["length"], "has_drums": has_drums, "events": row["events"] if has_drums else [],
            "tags": dict(tags, part=part)}


def main():
    ROOT.mkdir(parents=True, exist_ok=True)
    tracks = load_tracks()
    print(f"metadata: {len(tracks)} tracks, {sum(bool(t['drum']) for t in tracks.values())} with a drum stem, "
          f"{sum(bool(t['bass']) for t in tracks.values())} with a bass stem", flush=True)
    state = stream(tracks)
    listing = mix_listing()
    seen = state["mix_sha256"]
    mix_same = sum(listing.get(k, [None])[0] == v for k, v in seen.items())
    rows_file = ROOT / "build_rows.json"
    if rows_file.is_file():
        rows, bass_rows, pitch_count, formats, late = json.loads(rows_file.read_text())
    else:
        rows, bass_rows, pitch_count, formats, late = build(tracks, state, listing)
        rows_file.write_text(json.dumps([rows, bass_rows, pitch_count, formats, late]))
    pitch_count = {int(k): v for k, v in pitch_count.items()}

    # the asked check on 5 tracks (picked with the seed): drum labels against the drum stem
    five_rows, five_off = [], []
    for row in random.Random(SEED).sample(rows, min(5, len(rows))):
        x, sr = read_int(KEEP / row["track"] / "drums.flac")
        off = label_offsets([e[0] for e in row["events"]], rise_times(x.astype(np.float32) / 32768, sr))
        five_off += list(off)
        five_rows.append(dict(track=row["track"], **offset_summary(off, len(row["events"])),
                              best_lag_ms=row["tags"]["align_lag_ms"], share_at_best_lag=row["tags"]["align_share"]))
    lags = np.array([r["tags"]["align_lag_ms"] for r in rows if r["tags"]["align_lag_ms"] is not None])
    checks = [r["check"] for r in rows]
    med = lambda key: round(float(np.median([c[key] for c in checks])), 3)
    common = {
        "dataset": "slakh",
        "name": "Slakh2100 (flac, redux), a small part",
        "licence": "CC BY 4.0",
        "licence_read_from": "Zenodo record 4599666, API field metadata.license.id = cc-by-4.0",
        "source": ARCHIVE,
        "how_it_was_fetched": "The official archive is one 104 GB tar.gz with its files in random order, so whole tracks cannot be "
                              "taken from its start. Drum stems and bass stems come from the first part of the official archive "
                              "(read as a stream, stopped early). metadata.yaml and MIDI come from one mirror, mix.flac from a "
                              "second mirror; both were checked against the official files that passed by in the stream.",
        "mirrors_used": {
            "metadata_and_midi": f"{META_REPO} at commit {META_COMMIT} (its page says licence cc-by-nc-4.0; the official files are CC BY 4.0)",
            "mix_flac": f"https://huggingface.co/datasets/{MIX_REPO} at commit {MIX_COMMIT} (its page says licence cc-by-nc-sa-4.0; "
                        "the official files are CC BY 4.0)",
            "check_against_official_archive": {
                "metadata_and_midi_files_seen_in_official_stream": state["small_files_same"] + len(state["small_files_differ"]),
                "of_these_identical_to_mirror": state["small_files_same"], "different": state["small_files_differ"],
                "mix_files_seen_in_official_stream": len(seen), "of_these_same_sha256_as_mirror": mix_same,
                "chosen_tracks_whose_mix_was_seen_in_official_stream": sum(r["track"] in seen for r in rows),
                "tracks_where_split_folder_differs_from_mirror": state["split_differs"]}},
        "stream": {k: state.get(k) for k in ("bytes_read", "seconds", "stopped_because", "files_seen", "stems_kept", "drum_midi_empty")},
        "tracks_per_split": dict(Counter(r["split"] for r in rows)),
        "audio_format": formats,
    }
    drum_info = dict(common, **{
        "label_mapping": {str(k): v for k, v in sorted(GM_CLASS.items())},
        "pitch_counts": {str(k): v for k, v in sorted(pitch_count.items())},
        "pitches_not_in_mapping": {str(k): v for k, v in sorted(pitch_count.items()) if k not in GM_CLASS},
        "labels_after_end_of_audio_dropped": late,
        "kits": dict(Counter(r["kit"] for r in rows).most_common()),
        "label_offset_check": {
            "method": "energy rise on the drum stem (1 ms frames, 3 ms after against 10 ms before, at least 6 dB), nearest rise "
                      "within 50 ms, offset = rise time - label time (positive = the sound comes after the label)",
            "five_tracks": five_rows, "five_tracks_together": offset_summary(five_off, sum(r["labels"] for r in five_rows)),
            "per_track_best_lag_ms": {"min": float(lags.min()), "q25": float(np.percentile(lags, 25)), "median": float(np.median(lags)),
                                      "q75": float(np.percentile(lags, 75)), "max": float(lags.max())},
            "tracks_with_lag_over_ms": {str(k): int((np.abs(lags) > k).sum()) for k in (2, 5, 10, 20, 50)},
            "tracks_with_lag_over_5_ms": {r["track"]: r["tags"]["align_lag_ms"] for r in rows
                                          if r["tags"]["align_lag_ms"] is None or abs(r["tags"]["align_lag_ms"]) > 5},
            "note": "labels are NOT moved; the lag of each track is in tags.align_lag_ms"},
        "measured_label_offset_ms": float(np.median(lags)),
        "labels_shifted": False})
    nodrum_info = dict(common, **{
        "how_nodrums_was_made": "nodrums.flac = mix.flac - drum stem, sample by sample in 16-bit whole numbers (not the sum of the "
                                "other stems: those could not be fetched, see how_it_was_fetched)",
        "check_of_the_subtraction": {
            "what": "if mix = drum stem + the rest, the drum stem must sit in the mix with gain 1.0. Other instruments that play "
                    "together with the drums pull the plain number away from 1; the treble number (gain measured on "
                    "sample-to-sample changes, where cymbals and attacks rule) is the cleaner one",
            "median_drum_gain_in_mix": med("drum_gain_in_mix"),
            "min_max_drum_gain_in_mix": [min(c["drum_gain_in_mix"] for c in checks), max(c["drum_gain_in_mix"] for c in checks)],
            "median_drum_gain_in_mix_treble": med("drum_gain_in_mix_treble"),
            "min_max_drum_gain_in_mix_treble": [min(c["drum_gain_in_mix_treble"] for c in checks),
                                                max(c["drum_gain_in_mix_treble"] for c in checks)],
            "median_drums_level_db_re_mix": med("drums_level_db_re_mix"),
            "tracks_with_clipped_samples": sum(c["clipped_samples_nodrums"] > 0 for c in checks),
            "tracks_where_mix_and_drum_stem_differ_in_length": sum(c["frames_mix"] != c["frames_drums"] for c in checks),
            "per_track": checks}})
    if TRIAL:
        print(json.dumps(drum_info, indent=1)[:6000])
        print(json.dumps(nodrum_info["check_of_the_subtraction"], indent=1)[:3000])
        return
    write_manifest("slakh_mix", [item("mix", r, ["mix.flac"], True, r["kit"], r["tags"]) for r in rows], drum_info)
    write_manifest("slakh_drums", [item("drums", r, ["drums.flac"], True, r["kit"], r["tags"]) for r in rows], drum_info)
    nodrums = [item("nodrums", r, ["nodrums.flac"], False, None, r["tags"]) for r in rows if not r["tags"]["other_percussion_stems"]]
    nodrum_info["tracks_left_out_because_another_stem_is_percussion"] = [r["track"] for r in rows if r["tags"]["other_percussion_stems"]]
    write_manifest("slakh_nodrums", nodrums, nodrum_info)
    write_manifest("slakh_bass", [item("bass", dict(r, events=[]), ["bass.flac"], False, None, r["tags"]) for r in bass_rows],
                   dict(common, tracks_per_split=dict(Counter(r["split"] for r in bass_rows)),
                        note="bass.flac = all bass stems of the track (inst_class Bass) at the gain they have in the mix; "
                             "these are mostly OTHER tracks than the ones in slakh_mix/slakh_drums/slakh_nodrums",
                        tracks_also_in_slakh_drums=sorted({r["track"] for r in bass_rows} & {r["track"] for r in rows})))
    print("official-archive check: small files same/different:", state["small_files_same"], len(state["small_files_differ"]),
          "| mixes seen:", len(seen), "same sha256 as mirror:", mix_same)
    print("offset, 5 tracks:", json.dumps(five_rows))
    print("per-track best lag:", json.dumps(drum_info["label_offset_check"]["per_track_best_lag_ms"]),
          json.dumps(drum_info["label_offset_check"]["tracks_with_lag_over_ms"]))
    print("subtraction check:", json.dumps({k: v for k, v in nodrum_info["check_of_the_subtraction"].items() if k != "per_track"}))
    print("pitches not in mapping:", json.dumps(drum_info["pitches_not_in_mapping"]), "| labels after end of audio:", late)


if __name__ == "__main__":
    sys.exit(main())
