"""Run named experiments. Usage: PYTHONPATH=. python train.py NAME [NAME ...] [--seeds 1,2,3] [--procs 4]
Recipes are defined in recipes.py. Results: /home/user/drums-data/runs/<name>/result.json"""
import argparse, json, time
from d50.experiment import run, line
import recipes

if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("names", nargs="+")
    ap.add_argument("--seeds", default="1,2,3")
    ap.add_argument("--procs", type=int, default=4)
    ap.add_argument("--no-final", action="store_true")
    a = ap.parse_args()
    for name in a.names:
        t = time.time()
        r = run(recipes.get(name), seeds=tuple(int(s) for s in a.seeds.split(",")), procs=a.procs, final=not a.no_final)
        print(line(r), f"[{time.time() - t:.0f} s]", flush=True)
