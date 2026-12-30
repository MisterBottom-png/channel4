"""Turn the downloaded sample blobs into the five "stock" folders that
scripts/research/listening/triple/mixtures.mjs reads.

A stock folder = inventory.json (+ inventory.json.seal with its sha256) and one
<sha256>.f32 file per sample (raw float32, mono, 48 kHz, at most 1.3 s, peak 1).

The repo's own stock scripts need private folders, every bank and a FreePats 7z,
so this small driver does the same loops with only the public blobs. The audio
work itself is done by the repo's functions, imported and called unchanged:
  percussion/inventory.py  mono48(), sha(), store(), audit()
  quiet/stock.py           convert(), validate(), local()
  quiet/excitation.py, ghost/velocity.py, triple/stock6.py  (their catalogs and row layout)
Rows keep the order of the manifests. Banks that were not downloaded (blind banks
of the four older manifests) are left out, so only folds 'train' and 'validation'
(all five folders) and 'blind' (triple/stock only) can be rendered from this lab.

Input : /home/user/drums-data/lab/blobs/<git blob sha1>   (made by fetch_sfz.py)
Output: /home/user/drums-data/lab/{percussion/stock,quiet/stock,quiet/material,ghost/stock,triple/stock}
The folder to give to mixtures.mjs is /home/user/drums-data/lab/triple .

Run:
  /home/user/drums-data/venv/bin/python -I /home/user/channel4/research/drums-50kb/data_tools/build_stock.py
Options: --lab DIR (default /home/user/drums-data/lab).
"""
from __future__ import annotations
import argparse, json, sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
REPO = HERE.parents[2]
LISTEN = REPO / "scripts" / "research" / "listening"
for folder in ("triple", "ghost", "quiet", "percussion"):
    sys.path.insert(0, str(LISTEN / folder))
sys.path.insert(0, str(HERE))
sys.dont_write_bytecode = True  # never write __pycache__ into the sealed script folders

import numpy as np
import soundfile as sf
import soxr
import inventory                      # percussion/inventory.py
import stock as quiet_stock           # quiet/stock.py
import excitation                     # quiet/excitation.py
import velocity                       # ghost/velocity.py
import stock6                         # triple/stock6.py
from inventory import mono48, sha, store, read, audit
from stock import convert, validate, local, git
from fetch_sfz import wanted, MANIFESTS


def blob(name: str) -> bytes:
    """Read one downloaded file and check that its bytes still have the git id `name`."""
    raw = (BLOBS / name).read_bytes()
    assert git(raw) == name, name
    return raw


def save(dest: Path, x: np.ndarray) -> str:
    """Write one sample as <sha256>.f32 (same bytes and name rule as the original scripts)."""
    assert x.dtype == np.dtype("<f4") and x.ndim == 1
    key = sha(x.tobytes())
    path = dest / (key + ".f32")
    if path.exists():
        assert sha(path.read_bytes()) == key
    else:
        path.write_bytes(x.tobytes())
    return key


def percussion(dest):
    """Same loop as percussion/inventory.py __main__ (banks.json)."""
    banks = json.loads(MANIFESTS["percussion"].read_bytes())
    rows, signals, left_out = [], [], []
    for name, b in banks.items():
        if not wanted("percussion", b["fold"]):
            left_out.append(name)
            continue
        assert b["license"] == "CC0-1.0"
        assert b"CC0 1.0 Universal" in blob(b["licenseGit"])
        for t in b["items"]:
            buf = blob(t["blob"])
            assert len(buf) == t["bytes"]
            v = mono48(buf)
            key = save(dest, v)
            rows.append(dict(bank=name, fold=b["fold"], kind=t["kind"], key=key, length=len(v), blob=t["blob"]))
            signals.append(v)
    return rows, signals, left_out


def quiet(dest):
    """Same loop as quiet/stock.py run() (sources.json)."""
    rows, signals, left_out = [], [], []
    for bank, r in quiet_stock.catalog.items():
        if not wanted("quiet", r["fold"]):
            left_out.append(bank)
            continue
        validate(r, blob(r["licenseGit"]))
        for meta, signal in zip(r["items"], local(BLOBS, dest, r), strict=True):
            key = save(dest, signal)
            rows.append(dict(bank=bank, fold=r["fold"], kind=meta["kind"], key=key, length=len(signal), blob=meta["blob"]))
            signals.append(signal)
    return rows, signals, left_out


def material(dest):
    """Same loop as quiet/excitation.py run() (excitation.json, one train bank called vcsl)."""
    catalog = excitation.catalog
    validate(catalog, blob(catalog["licenseGit"]))
    rows, signals = [], []
    for rec, v in zip(catalog["items"], local(BLOBS, dest, catalog), strict=True):
        assert rec["kind"] in ("cymbals", "snare")
        key = save(dest, v)
        rows.append(dict(bank="vcsl", fold="train", kind=rec["kind"], key=key, length=len(v), blob=rec["blob"]))
        signals.append(v)
    return rows, signals, []


def ghost(dest):
    """Same loop as ghost/velocity.py prepare() (contacts.json)."""
    rows, signals, left_out = [], [], []
    for bank, r in velocity.catalog.items():
        if not wanted("ghost", r["fold"]):
            left_out.append(bank)
            continue
        assert r["license"] == "CC0-1.0"
        validate(r, blob(r["licenseGit"]))
        for item in r["items"]:
            x = convert(item, blob(item["blob"]), dest)
            if item["kind"] == "snare":
                assert (item["velocity"] == "low") == (item["layer"] <= 2)
            x = x.astype("<f4")
            key = save(dest, x)
            rows.append(dict(bank=bank, fold=r["fold"], key=key, length=len(x),
                             **{k: item[k] for k in ("blob", "kind", "category", "velocity", "layer", "mic", "repetition")}))
            signals.append(x)
    return rows, signals, left_out


def triple(dest):
    """Same loop as triple/stock6.py run() (sources.json). All seven banks are public."""
    catalog = stock6.catalog
    assert {k: m["fold"] for k, m in catalog.items()} == stock6.expected
    rows, signals = [], []
    for name, spec in catalog.items():
        assert wanted("triple", spec["fold"])
        notice = blob(spec["licenseGit"])
        if name in ("wilkinson", "drs", "muldjord"):
            assert spec["license"] == "CC-BY-4.0"
            assert notice.startswith(b"Attribution 4.0 International")
            assert {r["kind"] for r in spec["items"]} == {"kick", "snare", "cymbals"}
            assert any(r["kind"] == "snare" and r["velocity"] == "low" for r in spec["items"])
        else:
            assert spec["license"] == "CC0-1.0" and b"CC0 1.0 Universal" in notice
        for row in spec["items"]:
            x = convert(row, blob(row["blob"]), dest).astype("<f4")
            key = save(dest, x)
            signals.append(x)
            rows.append(dict(bank=name, fold=spec["fold"], length=len(x), key=key,
                             **{k: row[k] for k in ("blob", "kind", "category", "velocity", "mic", "layer")}))
    return rows, signals, []


# (stock folder, manifest name, original script, builder)
STOCKS = [
    ("percussion/stock", "percussion", LISTEN / "percussion" / "inventory.py", percussion),
    ("quiet/stock", "quiet", LISTEN / "quiet" / "stock.py", quiet),
    ("quiet/material", "material", LISTEN / "quiet" / "excitation.py", material),
    ("ghost/stock", "ghost", LISTEN / "ghost" / "velocity.py", ghost),
    ("triple/stock", "triple", LISTEN / "triple" / "stock6.py", triple),
]

if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--lab", default="/home/user/drums-data/lab")
    args = ap.parse_args()
    LAB = Path(args.lab)
    BLOBS = LAB / "blobs"
    versions = dict(soundfile=sf.__version__, libsndfile=sf.__libsndfile_version__, soxr=soxr.__version__,
                    numpy=np.__version__, python=sys.version.split()[0])
    print("versions", versions)
    all_rows, all_signals, summary = [], [], []
    for folder, manifest, script, builder in STOCKS:
        dest = LAB / folder
        dest.mkdir(parents=True, exist_ok=True)
        rows, signals, left_out = builder(dest)
        assert len({r["key"] for r in rows}) == len(rows) and len({r["blob"] for r in rows}) == len(rows)
        # Same look-alike check as the originals: every earlier sample against every new one of another fold.
        # (triple/stock6.py gives each new bank its own fold name so new banks are compared with each other too.)
        relabel = (lambda r: dict(r, fold="new/" + r["bank"])) if manifest == "triple" else (lambda r: r)
        check = audit(all_signals + signals, all_rows + [relabel(r) for r in rows])
        assert not check["flags"], f"possible duplicate sample across folds in {folder}: {check['flags'][:5]}"
        all_rows += rows
        all_signals += signals
        keep = {r["key"] + ".f32" for r in rows}
        for p in dest.iterdir():  # start clean: drop an old inventory and files that are no longer listed
            if p.name.startswith("inventory.json") or (p.suffix == ".f32" and p.name not in keep):
                p.unlink()
        store(dest / "inventory.json", dict(
            manifest=sha(MANIFESTS[manifest].read_bytes()), code=sha(script.read_bytes()),
            driver=sha(Path(__file__).read_bytes()), rebuilt="public rebuild by research/drums-50kb/data_tools/build_stock.py",
            left_out=left_out, rows=rows, audit=check, **versions))
        read(dest / "inventory.json")  # seal check
        folds = {}
        for r in rows:
            folds[r["fold"]] = folds.get(r["fold"], 0) + 1
        line = dict(stock=folder, rows=len(rows), folds=folds, left_out=left_out,
                    seconds=round(sum(r["length"] for r in rows) / 48000, 2),
                    max_similarity=round(check["top"][0][0], 4) if check["top"] else None,
                    inventory_sha256=sha((dest / "inventory.json").read_bytes()))
        summary.append(line)
        print(json.dumps(line), flush=True)
    assert json.loads((LAB / "triple/stock/inventory.json").read_bytes())["manifest"] == sha(MANIFESTS["triple"].read_bytes())
    (LAB / "stock-summary.json").write_text(json.dumps(dict(versions=versions, stocks=summary), indent=1) + "\n")
    print("total rows", len(all_rows), "- lab folder for mixtures.mjs:", LAB / "triple")
