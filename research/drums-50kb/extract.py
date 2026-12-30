"""Run T6 feature extraction for every item of a manifest.

For each item: load + resample + mix the audio (d50/audio.py), hand it to a Node worker that runs the
unchanged T6 detector (js/worker.mjs), and also save a 24-band spectrogram on the same 5 ms clock.
Outputs under OUT/<item id>.{json,frames.i32,p.f32,x.f32,b.f16}.

Usage: python extract.py MANIFEST.json [--out /home/user/drums-data/cache/t6] [--workers 3] [--limit N]
"""
from __future__ import annotations
import argparse, json, os, subprocess, sys, time, hashlib
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
import numpy as np
from d50.audio import load_item, bands

HERE = Path(__file__).resolve().parent
SHM = Path("/dev/shm/d50")


class Worker:
    def __init__(self):
        self.p = subprocess.Popen(["node", str(HERE / "js" / "worker.mjs")], stdin=subprocess.PIPE,
                                  stdout=subprocess.PIPE, text=True, bufsize=1)

    def run(self, job):
        self.p.stdin.write(json.dumps(job) + "\n")
        self.p.stdin.flush()
        return json.loads(self.p.stdout.readline())

    def close(self):
        self.p.stdin.close()
        self.p.wait()


def one(worker, item, out):
    base = Path(out) / item["id"]
    if base.with_name(base.name + ".json").exists() and base.with_name(base.name + ".b.f16").exists():
        return None
    x = load_item(item)
    SHM.mkdir(parents=True, exist_ok=True)
    raw = SHM / (hashlib.sha1(item["id"].encode()).hexdigest() + ".f32")
    x.tofile(raw)
    try:
        res = worker.run(dict(id=item["id"], raw=str(raw), channels=x.shape[1], out=str(out)))
    finally:
        raw.unlink(missing_ok=True)
    if not res.get("ok"):
        raise RuntimeError(f"{item['id']}: {res}")
    bands(x).tofile(str(base) + ".b.f16")
    return res


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("manifest")
    ap.add_argument("--out", default="/home/user/drums-data/cache/t6")
    ap.add_argument("--workers", type=int, default=3)
    ap.add_argument("--limit", type=int, default=0)
    args = ap.parse_args()
    items = json.load(open(args.manifest))
    if args.limit:
        items = items[:args.limit]
    workers = [Worker() for _ in range(args.workers)]
    t0 = time.time()
    done = 0

    def task(k):
        w = workers[k]
        n = 0
        for item in items[k::args.workers]:
            one(w, item, args.out)
            n += 1
        return n

    with ThreadPoolExecutor(args.workers) as ex:
        done = sum(ex.map(task, range(args.workers)))
    for w in workers:
        w.close()
    print(f"{args.manifest}: {done} items in {time.time() - t0:.0f} s")
