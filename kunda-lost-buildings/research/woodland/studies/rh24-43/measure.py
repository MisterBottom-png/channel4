"""Recompute the L-EST97 registration and all distances. Python 3 + NumPy."""
import csv
import json
from pathlib import Path
import numpy as np

ROOT = Path(__file__).resolve().parent
DATA = ROOT / 'data'
MAPS = [32, 71, 202, 85, 87, 92, 94]

def rows(name):
    with open(DATA/name, encoding='utf-8-sig',newline='') as f:
        return list(csv.DictReader(f))

def save(name, table):
    with open(DATA/name, 'w',encoding='utf-8',newline='') as f:
        out = csv.writer(f,lineterminator='\n')
        out.writerows(table)

def fit(a):
    x = np.c_[a[:, :2], np.ones(len(a))]
    assert np.linalg.matrix_rank(x) == 3
    return np.vstack([np.linalg.lstsq(x,a[:,2:4],rcond=None)[0].T,[0,0,1]])

def project(M,xy):
    return np.asarray(xy) @ M[:2,:2].T + M[:2,2]

# Reference images are 2000 x 2000, BBOX 632000,6590000,648000,6606000.
# Use the existing project's convention with the first reference sample at the origin.
GRID = np.array([[8.,0,632000],[0,-8.,6606000],[0,0,1]])
def measure():
    out = [['map','basis','ties','rms_m','median_m','max_m','nearest_tie_to_N3_m','a','b','tx','c','d','ty']]
    pts = {r['id']:np.array([float(r['easting']),float(r['northing'])]) for r in rows('centres.csv')}
    T = {}
    coords = [['map','id','x_px','y_px']]
    for key in MAPS:
        a = np.loadtxt(DATA/f'ties{key}.csv',skiprows=1,delimiter=',')
        u = fit(a)
        T[key] = GRID @ np.linalg.inv(u)  # archival image pixels -> metres
        assert np.linalg.det(T[key][:2,:2]) < 0
        errs=[]
        for r in a:
            # Exclude this feature plus any neighbours within 576 m.
            keep = np.linalg.norm(a[:,:2]-r[:2],axis=1) > 72
            model = GRID @ np.linalg.inv(fit(a[keep]))
            errs.append(np.linalg.norm(project(model,r[2:4])-project(GRID,r[:2])))
        md=min(np.linalg.norm(project(GRID,a[:,:2])-pts['N3'],axis=1))
        stat = [np.sqrt(np.mean(np.square(errs))),np.median(errs),max(errs),md]
        out.append([key,'ew_50T' if key==85 else 'nltopo_vanem_100T',len(a),*np.round(stat,2),*u[:2].ravel()])
        for name,p in pts.items():
            coords.append([key,name,*np.round(project(np.linalg.inv(T[key]),p),3)])
    save('fits.csv',out)
    save('positions.csv',coords)
    return T,pts

def nearest(p,line):
    a=line[:-1]
    d=np.diff(line,axis=0)
    frac=np.clip(np.sum((p-a)*d,axis=1)/np.sum(d*d,axis=1),0,1)
    return np.min(np.linalg.norm(a+frac[:,None]*d-p,axis=1))

def geometry(T,pts):
    lines={}
    for name in ['traces.csv','line85.csv']:
        for r in rows(name):
            key=int(r.get('sheet',85))
            v=project(T[key],[float(r['x_px']),float(r['y_px'])])
            lines.setdefault(r.get('branch',str(key)),[]).append(v)
    lines={k:np.array(v) for k,v in lines.items()}
    marks={}
    for r in rows('marks.csv'):
        key=int(r['sheet'])
        v=project(T[key],[float(r['x_px']),float(r['y_px'])])
        marks[str(key)+'_'+r['mark']]=v
    table=[['id',*[k+'_m' for k in lines],*[k+'_m' for k in marks]]]
    for name,p in pts.items():
        dist=[nearest(p,line) for line in lines.values()]+[np.linalg.norm(p-v) for v in marks.values()]
        table.append([name,*np.round(dist,1)])
    save('distances.csv',table)
    # Compare independently traced lines at the same northings, within their common extent.
    z={}
    for k in ['32','87','202']:
        z[k]=lines[k][::-1]
        assert np.all(np.diff(z[k][:,1])>0)
    lower=max(line[0,1] for line in z.values())
    upper=min(line[-1,1] for line in z.values())
    N=np.arange(50*np.ceil(lower/50),upper,50)
    E=np.array([np.interp(N,line[:,1],line[:,0]) for line in z.values()])
    save('crossings.csv',[['northing','E32','E87','E202','east_west_span_m'],*np.round(np.c_[N,E.T,np.ptp(E,axis=0)],2)])
    assert len(pts)==16 and len(N)>=10
    return lines,marks

if __name__=='__main__':
    T,pts=measure()
    lines,marks=geometry(T,pts)
    print('Matches',len(T),'pits',len(pts))
    print('N3',next(r for r in rows('distances.csv') if r['id']=='N3'))
    print('Spread at common northings (m)',np.percentile([float(r['east_west_span_m']) for r in rows('crossings.csv')],[0,50,100]))
