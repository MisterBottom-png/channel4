"""Recompute the affine fits, leave-neighbourhood-out errors and all flag distances."""
from pathlib import Path
import numpy as np
import csv,hashlib
root=Path(__file__).resolve().parent
def read(n):
    with open(root/'data'/n,encoding='utf-8-sig',newline='')as f:
        return list(csv.DictReader(f))
def coords(rows,a,b):
    return np.array([[float(r[a]),float(r[b])] for r in rows])
def fit(p,q):
    return np.linalg.lstsq(np.c_[p,np.ones(len(p))],q,rcond=None)[0].T
def apply(p,h):
    return p@h[:,:2].T+h[:,2]
def length(p,h):
    return np.linalg.norm(p@np.linalg.inv(h[:,:2]).T*8,axis=-1)
def control(x,y):
    err=[]
    for p,q in zip(x,y):
        keep=np.linalg.norm(x-p,axis=1)>72
        a=fit(x[keep],y[keep])
        err.append(length(apply(p,a)-q,a))
    return np.array(err)
def dline(polyline,p,h):
    offset=(polyline-p)@np.linalg.inv(h[:,:2]).T*8
    a=offset[:-1]
    d=np.diff(offset,axis=0)
    t=np.clip(-(a*d).sum(axis=1)/(d*d).sum(axis=1),0,1)
    return np.linalg.norm(a+d*t[:,None],axis=1).min()
centres=read('centres.csv')
ids=[i['id'] for i in centres]
xy=(coords(centres,'easting','northing')-[632000,6606000])/[8,-8]
anchors=read('anchors.csv')
h79=fit(coords(anchors,'ew25_x','ew25_y'),coords(anchors,'nara79_x','nara79_y'))
for n in ('85','92','94'):
    rows=read('ties'+n+'.csv')
    x=coords(rows,'ref_px','ref_py')
    y=coords(rows,'nara_px','nara_py')
    h=fit(x,y)
    v=apply(xy,h)
    err=control(x,y)
    stats=next(r for r in read('stats.csv') if r['frame']==n)
    assert abs(np.sqrt(np.mean(err**2))-float(stats['holdout_rmse_m']))<.01
    print(n,len(x),'controls / holdout RMS',round(np.sqrt(np.mean(err**2)),2),'m')
    points=[p for p in read('locations.csv') if p['frame']==n]
    assert [r['id']for r in points]==ids
    assert np.max(abs(v-coords(points,'x_px','y_px')))<.002
    for r in read('distances.csv'):
        if r['frame']!=n:continue
        d=length(v[ids.index(r['id'])]-[float(r['shaft_x']),float(r['shaft_y'])],h)
        assert abs(float(r['distance_m'])-d)<.06
    if n=='85':
        line=coords([r for r in read('line85.csv')if r['branch']=='inner'],'x_px','y_px')
        for site in ('N3','F','G'):
            print('  ',site,'to inner line',round(dline(line,v[ids.index(site)],h)),'m')
    else:
        matches=read('correlation-'+n+'.csv')
        cross=fit(coords(matches,'map79_x','map79_y'),coords(matches,'target_x','target_y'))
        alt=apply(apply(xy,h79),cross)
        assert np.max(abs(alt-coords(points,'via79_x','via79_y')))<.005
        print('  N3 alternative registration delta',round(length(alt-v,h)[ids.index('N3')],1),'m')
grids=np.load(root/'data'/'Kunda-grid.npz')
for year in ('2019','2021'):
    assert grids[year].shape==(16,281,281)
    assert np.isfinite(grids[year]).all()
for line in (root/'SHA256SUMS').read_text().splitlines() if (root/'SHA256SUMS').exists()else []:
    expected,name=line.split('  ',1)
    assert hashlib.sha256((root/name).read_bytes()).hexdigest()==expected,name
print('OK')
