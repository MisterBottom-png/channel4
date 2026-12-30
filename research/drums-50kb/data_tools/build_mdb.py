"""Write manifests for MDB Drums (github.com/CarlSouthall/MDBDrums, CC BY-NC-SA 4.0).

mdb_drum_only.json, mdb_full_mix.json: the 23 songs as shipped (the test of the study).
mdb_no_drums.json: sum of all stems except the drum set (and except 'claps'), from the multi-tracks.
mdb_bass.json: the bass stem alone (bass without kick).
Usage: PYTHONPATH=. python data_tools/build_mdb.py
"""
import json, re
from pathlib import Path
import soundfile as sf
from d50 import mdb

OUT = Path("/home/user/drums-data/manifests")
OUT.mkdir(parents=True, exist_ok=True)
split = json.load(open(Path(__file__).resolve().parents[1] / "splits" / "mdb_split.json"))


def events(song):
    ev = []
    cls = open(mdb.ROOT / "annotations" / "class" / f"MusicDelta_{song}_class.txt").read().split("\n")
    sub = open(mdb.ROOT / "annotations" / "subclass" / f"MusicDelta_{song}_subclass.txt").read().split("\n")
    for a, b in zip(cls, sub):
        a, b = a.split(), b.split()
        if len(a) < 2:
            continue
        assert abs(float(a[0]) - float(b[0])) < 1e-6
        ev.append([float(a[0]), mdb.MAP.get(a[1], "other"), b[1], None])
    return sorted(ev, key=lambda e: e[0])


def stems(song):
    """Tiny reader for the MedleyDB METADATA.yaml: list of (stem file, instrument)."""
    d = mdb.ROOT / "audio" / "multi-tracks" / f"MusicDelta_{song}"
    text = open(d / f"MusicDelta_{song}_METADATA.yaml").read()
    out = []
    for block in re.split(r"\n  S\d+:\n", text)[1:]:
        f = re.search(r"\n    filename: (\S+)", "\n" + block).group(1)
        inst = re.search(r"\n    instrument: (.+)", "\n" + block).group(1).strip()
        out.append((d / f"MusicDelta_{song}_STEMS" / f, inst))
    return out


sets = {"mdb_drum_only": [], "mdb_full_mix": [], "mdb_no_drums": [], "mdb_bass": []}
for song in mdb.songs():
    tags = dict(locked=song in split["locked"], mirex_test=song in mdb.MIREX_TEST)
    ev = events(song)
    for kind in ("drum_only", "full_mix"):
        p = mdb.audio(song, kind)
        sets[f"mdb_{kind}"].append(dict(id=f"mdb/{kind}/{song}", dataset=f"mdb_{kind}", group=f"mdb/{song}", kit=song,
                                        audio=[dict(path=str(p), gain=1.0)], length=sf.info(p).duration,
                                        has_drums=True, events=ev, tags=tags))
    st = stems(song)
    rest = [dict(path=str(f), gain=1.0) for f, inst in st if inst not in ("drum set", "claps")]
    bass = [dict(path=str(f), gain=1.0) for f, inst in st if "bass" in inst and "clarinet" not in inst]
    assert sum(inst == "drum set" for _, inst in st) == 1
    if rest:
        sets["mdb_no_drums"].append(dict(id=f"mdb/no_drums/{song}", dataset="mdb_no_drums", group=f"mdb/{song}", kit=song,
                                         audio=rest, length=sf.info(rest[0]["path"]).duration, has_drums=False, events=[],
                                         tags=dict(tags, instruments=[inst for _, inst in st if inst not in ("drum set", "claps")])))
    if bass:
        sets["mdb_bass"].append(dict(id=f"mdb/bass/{song}", dataset="mdb_bass", group=f"mdb/{song}", kit=song,
                                     audio=bass, length=sf.info(bass[0]["path"]).duration, has_drums=False, events=[], tags=tags))
for name, items in sets.items():
    json.dump(items, open(OUT / f"{name}.json", "w"))
    json.dump(dict(licence="CC BY-NC-SA 4.0", source="https://github.com/CarlSouthall/MDBDrums", items=len(items),
                   minutes=sum(i["length"] for i in items) / 60), open(OUT / f"{name}.info.json", "w"), indent=1)
    print(name, len(items), f"{sum(i['length'] for i in items) / 60:.1f} min")
