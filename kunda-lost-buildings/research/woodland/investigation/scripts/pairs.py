"""Reproduce the two-survey candidate lists from the archived single-year components."""
import csv
from pathlib import Path
import numpy as np
from scipy.spatial import cKDTree
from shapely.geometry import MultiPoint, Point

ROOT = Path(__file__).resolve().parents[1]
D = ROOT / 'data'
with (D/'centres.csv').open() as f:
    sites = {r['id']: (float(r['easting']), float(r['northing'])) for r in csv.DictReader(f)}

def load(path):
    with path.open() as f:
        return list(csv.reader(f))

def pair(level):
    files = [load(D/f'belt{year}_{level}.csv') for year in (2019,2021)]
    a, b = [np.array([r[1:] for r in f[1:]],float) for f in files]
    shift, idx = cKDTree(b[:,:2]).query(a[:,:2])
    _, inverse = cKDTree(a[:,:2]).query(b[:,:2])
    keep = (inverse[idx] == np.arange(len(a))) & (shift < 1.75)
    b = b[idx]
    keep &= (a[:,2]>=2) & (a[:,3]>=2) & (a[:,3]<24) & (a[:,4]<12) & (a[:,4]>.85)
    keep &= (a[:,6]>.46) & (a[:,7]>=.55) & (b[:,7]>=.5) & (a[:,13]>2) & (a[:,8]>=.27) & (a[:,11]>.20)
    expected = load(D/f'candidates{level}.csv')[1:]
    assert len(expected) == keep.sum()
    for row,i in zip(expected,np.flatnonzero(keep)):
        assert row[1] == files[0][i+1][0]
        np.testing.assert_allclose(np.array(row[2:],float), np.r_[a[i],round(shift[i],3),b[i,[2,7,10]]], atol=1e-8)
    return a[keep]

def main():
    with (ROOT/'results/candidate-check.csv').open('w',newline='') as f:
        w=csv.writer(f)
        w.writerow(['cutoff_m','all_pairs_kept','focus','search_hectares','slender','indices_at_this_cutoff'])
        for level in (.18,.22,.28):
            r=pair(level)
            for name in ('N','A-F'):
                polygon=MultiPoint([v for k,v in sites.items() if k!='G' and k.startswith('N')==(name=='N')]).convex_hull
                ids=[i+1 for i,q in enumerate(r) if q[3]/q[4]>=2 and 5.5<=q[3]<=12 and q[12]<=.8
                     and polygon.distance(Point(*q[:2]))<=50]
                w.writerow([level,len(r),name,round(polygon.buffer(50).area/10000,3),len(ids),' '.join(map(str,ids))])

if __name__ == '__main__':
    main()
