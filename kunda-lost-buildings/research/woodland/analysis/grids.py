"""Rebuild 0.5 m elevation grids from the ground return subsets."""
from pathlib import Path
import numpy as np
from scipy.interpolate import LinearNDInterpolator
from compare import ids

terrain = Path(__file__).resolve().parents[1] / "terrain"

def read(site):
    if site == 20:
        with np.load(terrain / "wood22_t.npz") as points:
            return points["x"] - 890, points["y"] - 7770, points["z"]
    paths = sorted(terrain.glob(f"s{site}-*.npz"))
    if site == 21:
        paths = [terrain / f"s21-{tile}.npz" for tile in (430662,429662,430661,429661)]
    parts = []
    for path in paths:
        with np.load(path) as points:
            parts.append([points[key] for key in "xyz"])
    return tuple(np.concatenate(values) for values in zip(*parts))

if __name__ == "__main__":
    for site in ids:
        x, y, z = read(site)
        if site == 20:
            # Preserve the original coordinate origin for triangulation.
            v, u = np.mgrid[7920:7620:-.5, 740:1040:.5]
            x, y = x + 890, y + 7770
        else:
            v, u = np.mgrid[150:-150:-.5, -150:150:.5]
        grid = LinearNDInterpolator(np.c_[x,y],z)(u,v)
        np.save(f"gr{site}.npy",grid)
        print("Saved grid",site,flush=True)
