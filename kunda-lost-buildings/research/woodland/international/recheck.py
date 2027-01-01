"""Recalculate the eight-metre shape scores in Kunda-international.csv."""
import csv
from pathlib import Path
import numpy as np
from scipy.ndimage import label, map_coordinates
root = Path(__file__).parent
patches = np.load(root / 'terrain-patches.npz')
def profile(h):
    lab, _ = label(h < .35*h[24,24])
    a,b = np.where(lab == lab[24,24])
    az = np.arange(72)*np.pi/36
    r = np.arange(.25,8,.5)[:,None]
    return map_coordinates(h, [a.mean()-2*r*np.cos(az), b.mean()+2*r*np.sin(az)], order=1)
def match(a,b):
    weights = np.broadcast_to((np.arange(len(a))+.5)[:,None],a.shape)
    a = (a - np.average(a,weights=weights))*np.sqrt(weights)
    b = (b - np.average(b,weights=weights))*np.sqrt(weights)
    cov = np.fft.irfft(np.sum(np.fft.rfft(a)*np.fft.rfft(b).conj(),axis=0))
    return cov.max()/np.linalg.norm(a)/np.linalg.norm(b),cov.argmax()*5
if __name__ == '__main__':
    with (root/'Kunda-international.csv').open() as f:
        rows = list(csv.DictReader(f))
    ref = [profile(p) for p in patches['20']]
    idx = 0
    for site in patches.files:
        scores = []
        for h in patches[site]:
            vals = [match(k,profile(h))[0] for k in ref]
            row = rows[idx]
            idx += 1
            np.testing.assert_allclose(vals,[float(row['r_'+c]) for c in 'ABCDEF'],atol=.000051)
            scores.extend(vals)
        print(site, row['site'], len(scores)//6, round(float(np.median(scores)),3))
    assert idx == len(rows)
