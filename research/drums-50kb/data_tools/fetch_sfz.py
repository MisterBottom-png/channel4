"""Download the single drum / instrument samples that the overlap clips are made from.

The repo lists every sample in five manifests (public GitHub repos, pinned by
revision, with the git blob id and size of each file):
  scripts/research/listening/triple/sources.json      (name here: triple)
  scripts/research/listening/percussion/banks.json    (percussion)
  scripts/research/listening/quiet/sources.json       (quiet)
  scripts/research/listening/quiet/excitation.json    (material)
  scripts/research/listening/ghost/contacts.json      (ghost)

What is fetched: every 'train' and 'validation' bank of all five manifests, and
the 'blind' banks of the triple manifest only (drs, muldjord, growly, erhu, osiris).
Blind banks of the other four manifests and the FreePats 7z are skipped on purpose.
The licence text of each bank is fetched too and checked against its pinned blob id.

Each file goes to /home/user/drums-data/lab/blobs/<git blob sha1>. A file is kept
only if sha1("blob <len>\\0" + bytes) equals the blob id and the size matches.
Files that are already there are checked again, not downloaded again.
A table (bank, fold, licence, files, bytes) is printed and saved as
/home/user/drums-data/lab/banks.json.

Run (from anywhere):
  /home/user/drums-data/venv/bin/python -I /home/user/channel4/research/drums-50kb/data_tools/fetch_sfz.py
Options: --lab DIR (default /home/user/drums-data/lab), --jobs N (default 4 downloads at once).
"""
from __future__ import annotations
import argparse, hashlib, json, os, subprocess, sys, tempfile, time
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from urllib.parse import quote

REPO = Path(__file__).resolve().parents[3]
LISTEN = REPO / "scripts" / "research" / "listening"
MANIFESTS = {  # name -> file, in the order the original stock folders were built
    "percussion": LISTEN / "percussion" / "banks.json",
    "quiet": LISTEN / "quiet" / "sources.json",
    "material": LISTEN / "quiet" / "excitation.json",
    "ghost": LISTEN / "ghost" / "contacts.json",
    "triple": LISTEN / "triple" / "sources.json",
}
LFS_MARK = b"version https://git-lfs.github.com/spec/"


def git_sha1(raw: bytes) -> str:
    """The id git gives to a file with these bytes."""
    return hashlib.sha1(b"blob " + str(len(raw)).encode() + b"\0" + raw).hexdigest()


def banks(name: str) -> dict:
    """Manifest as {bank name: spec}. excitation.json is one bank (called vcsl in the stock)."""
    data = json.loads(MANIFESTS[name].read_text())
    return {"vcsl": data} if "items" in data else data


def wanted(manifest: str, fold: str) -> bool:
    """Train and validation banks everywhere; blind banks only from the triple manifest."""
    return fold in ("train", "validation") or (manifest == "triple" and fold == "blind")


def raw_url(repo: str, revision: str, path: str) -> str:
    return f"https://raw.githubusercontent.com/{repo}/{revision}/{quote(path, safe='/')}"


def fetch(url: str, tries: int = 5) -> bytes:
    """Download one URL with curl (the proxy settings of the machine apply). Retries a few times."""
    last = ""
    for attempt in range(tries):
        with tempfile.NamedTemporaryFile(dir=TMP, delete=False) as f:
            tmp = f.name
        try:
            r = subprocess.run(["curl", "-sS", "--fail", "-L", "--max-time", "600", "-o", tmp, url],
                               capture_output=True, text=True)
            if r.returncode == 0:
                return Path(tmp).read_bytes()
            last = r.stderr.strip()
        finally:
            os.unlink(tmp)
        time.sleep(2 + 3 * attempt)
    raise IOError(f"download failed after {tries} tries: {url} ({last})")


def get_blob(job) -> tuple[str, str]:
    """Make sure one blob is on disk and correct. Returns (state, message)."""
    url, blob, size, label = job
    dest = BLOBS / blob
    if dest.exists():
        raw = dest.read_bytes()
        if git_sha1(raw) == blob and (size is None or len(raw) == size):
            return "present", label
        dest.unlink()  # damaged file: fetch again
    try:
        raw = fetch(url)
    except IOError as e:
        return "failed", f"{label}: {e}"
    if raw.startswith(LFS_MARK):
        return "lfs", f"{label}: Git LFS pointer file, not audio ({len(raw)} bytes)"
    if git_sha1(raw) != blob:
        return "failed", f"{label}: git sha1 is {git_sha1(raw)}, manifest says {blob}"
    if size is not None and len(raw) != size:
        return "failed", f"{label}: {len(raw)} bytes, manifest says {size}"
    with tempfile.NamedTemporaryFile(dir=TMP, delete=False) as f:
        f.write(raw)
    os.replace(f.name, dest)
    return "new", label


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--lab", default="/home/user/drums-data/lab")
    ap.add_argument("--jobs", type=int, default=4)
    args = ap.parse_args()
    LAB = Path(args.lab)
    BLOBS = LAB / "blobs"
    TMP = LAB / "tmp"
    BLOBS.mkdir(parents=True, exist_ok=True)
    TMP.mkdir(parents=True, exist_ok=True)

    jobs, table = [], []
    for manifest in MANIFESTS:
        for bank, spec in banks(manifest).items():
            row = dict(manifest=manifest, bank=bank, fold=spec["fold"], licence=spec["license"],
                       repo=spec.get("repo"), revision=spec.get("revision"),
                       files=len(spec["items"]), bytes=sum(t["bytes"] for t in spec["items"]),
                       fetched=wanted(manifest, spec["fold"]), licence_blob=spec.get("licenseGit"),
                       licence_text_checked=False)
            table.append(row)
            if not row["fetched"]:
                continue
            assert spec.get("repo") and spec.get("licenseGit"), (manifest, bank)
            for t in spec["items"]:
                jobs.append((raw_url(spec["repo"], spec["revision"], t["path"]), t["blob"], t["bytes"],
                             f"{manifest}/{bank}/{t['path']}"))
            # The licence text of THIS repo at THIS revision must be the pinned blob.
            notice = fetch(raw_url(spec["repo"], spec["revision"], spec["notice"]))
            assert git_sha1(notice) == spec["licenseGit"], f"licence text changed: {manifest}/{bank}"
            (BLOBS / spec["licenseGit"]).write_bytes(notice)
            row["licence_text_checked"] = True
            row["licence_first_line"] = notice.decode("utf8", "replace").strip().splitlines()[0][:80]

    print(f"{len(jobs)} sample files wanted, {sum(j[2] for j in jobs) / 1e6:.1f} MB", flush=True)
    counts = {"present": 0, "new": 0, "failed": 0, "lfs": 0}
    problems = []
    with ThreadPoolExecutor(max_workers=args.jobs) as pool:
        for i, (state, message) in enumerate(pool.map(get_blob, jobs)):
            counts[state] += 1
            if state in ("failed", "lfs"):
                problems.append(message)
                print("PROBLEM", message, flush=True)
            if (i + 1) % 100 == 0:
                print(f"  {i + 1}/{len(jobs)}", counts, flush=True)
    for p in TMP.iterdir():
        p.unlink()
    TMP.rmdir()

    print(f"\n{'manifest':11}{'bank':18}{'fold':11}{'licence':15}{'files':>6}{'bytes':>12}  fetched")
    for r in table:
        print(f"{r['manifest']:11}{r['bank']:18}{r['fold']:11}{r['licence']:15}{r['files']:6d}{r['bytes']:12d}  "
              f"{'yes' if r['fetched'] else 'no (skipped on purpose)'}")
    got = [r for r in table if r["fetched"]]
    print(f"\nfetched banks: {len(got)}, files: {sum(r['files'] for r in got)}, bytes: {sum(r['bytes'] for r in got)}")
    print("downloads:", counts)
    (LAB / "banks.json").write_text(json.dumps(dict(
        note="Sample banks behind the overlap clips. fetched=false: blind bank, skipped on purpose.",
        blobs=str(BLOBS), counts=counts, problems=problems, banks=table), indent=1) + "\n")
    print("wrote", LAB / "banks.json")
    sys.exit(1 if problems else 0)
