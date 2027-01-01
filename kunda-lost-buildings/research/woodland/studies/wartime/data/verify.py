"""Recompute the Kunda comparison with T312-1627 image 79. Requires NumPy."""
import csv
import hashlib
from pathlib import Path
import numpy as np

here = Path(__file__).resolve().parent

def read(name):
    with (here / (name + '.csv')).open(encoding='utf-8-sig',newline='') as f:
        return list(csv.DictReader(f))

def numbers(rows, *columns):
    return np.array([[float(r[c]) for c in columns] for r in rows])

def fit(a, b):
    return np.linalg.lstsq(np.c_[a,np.ones(len(a))], b, rcond=None)[0].T

def apply(p, matrix):
    return p @ matrix[:,:2].T + matrix[:,2]

def distance(p, line, matrix):
    # Work in the reference frame at 8 metres per pixel, accounting for skew.
    h = (line - p) @ np.linalg.inv(matrix[:,:2]).T * 8
    a, d = h[:-1], np.diff(h, axis=0)
    t = np.clip(-(a*d).sum(axis=1) / (d*d).sum(axis=1),0,1)
    return np.linalg.norm(a + t[:,None]*d, axis=1).min()

def rms(errors):
    return np.sqrt(np.mean(np.asarray(errors)**2))

anchors = read('anchors')
a = numbers(anchors,'ew25_x','ew25_y')
b = numbers(anchors,'nara79_x','nara79_y')
m = fit(a,b)
others = [fit(np.delete(a,i,0),np.delete(b,i,0)) for i in range(len(a))]
# Use the full fit for pixel-to-metre error scaling throughout.
scale = np.linalg.inv(m[:,:2]).T * 8
residuals = np.linalg.norm((apply(a,m)-b) @ scale,axis=1)
errors = [np.linalg.norm((apply(a[i],v)-b[i]) @ scale) for i,v in enumerate(others)]
print(f'RMS {rms(residuals):.1f} m, leave-one-out RMS {rms(errors):.1f} m, maximum {max(errors):.1f} m')
np.testing.assert_allclose(np.c_[residuals, errors],numbers(anchors,'fit_error_m','leave_one_out_error_m'),atol=.051)
border = read('border')
outer, inner = [numbers([r for r in border if r['branch']==br],'x_px','y_px') for br in ('outer','inner')]
sites = read('centres')
# EW25 WMS has a 16 km x 16 km extent in EPSG:3301 and 2000 x 2000 pixels.
xy = (numbers(sites,'easting','northing')-[632000,6606000])/[8,-8]
expected = {r['site']:r for r in read('locations')}
print('ID    outer     inner   min_outer   max_outer  (metres)')
for site, point in zip(sites,xy):
    p = apply(point,m)
    alt = [distance(apply(point,v),outer,v) for v in others]
    result = [round(x) for x in (distance(p,outer,m),distance(p,inner,m),min(alt),max(alt))]
    name = site['id']
    print(f'{name:>2}', *[f'{x:>9}' for x in result])
    row = expected[name]
    np.testing.assert_allclose(p, numbers([row],'nara79_x','nara79_y')[0],atol=.0051,rtol=0)
    np.testing.assert_equal(result, [int(row[k]) for k in ('outer_m','inner_m','leave1out_min_outer_m','leave1out_max_outer_m')])
for source in read('sources'):
    file = here.parent / source['path']
    if hashlib.sha256(file.read_bytes()).hexdigest()!=source['sha256']:
        raise ValueError(f'Checksum failed for {file}')
print('All measurements and file hashes verified.')
