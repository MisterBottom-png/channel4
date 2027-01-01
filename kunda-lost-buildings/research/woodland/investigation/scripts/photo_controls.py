"""Repeat the early photo alignments and 1980 mosaic-to-frame projections.
Coordinates are pixel columns and rows after applying the JPEG orientation tag.
Errors describe internal fit, not the absolute accuracy of original photography.
"""
import csv
from pathlib import Path
import numpy as np

ROOT = Path(__file__).resolve().parents[1]
regdir = ROOT / 'registration'
with (ROOT / 'data/centres.csv').open() as f:
    centres = {r['id']: (float(r['easting']), float(r['northing'])) for r in csv.DictReader(f)}

# Similarities use a local east/south system, referenced to E 640000 and N 6598800.
meta={214613:(1951,'T-8147'),214644:(1951,'T-8178'),214643:(1951,'T-8177'),218587:(1951,'T-8179'),218586:(1951,'T-8146'),141951:(1959,'V-2420'),141950:(1959,'V-2419'),227887:(1968,'C464-632'),181975:(1990,'KP468-26')}
# reference is x=E-640000, y=6598800-N
base=np.array([[734.5,1055.5],[978.5,1106.5],[792.5,1229.5]],float)
gcp={214613:np.array([[3244,329],[3626,404],[3339,591]]),214644:np.array([[3383.0,3267.0],[3753.0,3340.0],[3462.5,3519.5]]),141951:np.array([[4263.5,1444.0],[4518.,1478.],[4327.,1610.]]),227887:np.array([[4794.,5299.],[5573.1,5447.4],[5009.2,5851.8]]),181975:np.array([[4404.5,5259.4],[4983.6,5366.9],[4564.,5668.5]])}
def fit(a,b=None,aff=False,debug=False):
 a=np.array(a,float)
 if b is None:a,b=a[:,:2],a[:,2:]
 w=np.c_[a,np.ones(len(a))]
 if not aff:
  r,c=np.vstack([np.c_[a[:,0],-a[:,1],np.ones(len(a)),np.zeros(len(a))],np.c_[a[:,1],a[:,0],np.zeros(len(a)),np.ones(len(a))]]),np.r_[b[:,0],b[:,1]]
  g,h,i,j=np.linalg.lstsq(r,c,rcond=None)[0];m=np.array([[g,h],[-h,g],[i,j]])
 else:m=np.linalg.lstsq(w,b,rcond=None)[0]
 if debug:print(np.round(m,3),'mpp',round(np.linalg.det(m[:2])**-.5,3),'resid',np.round(np.linalg.norm(w@m-b,axis=1),1))
 return m
def calc(a,m):return np.c_[a,np.ones(len(a))]@m

def project(a,h):
    p = np.c_[a,np.ones(len(a))] @ h.T
    return p[:,:2] / p[:,2:]

def controls(k):
    if k in gcp:
        return gcp[k]
    if k == 141950:
        return project(gcp[141951], np.load(regdir/'reg59.npz')['H'])
    return project(gcp[214644], np.load(regdir/f'r214644_{k}.npz')['h'])

def write_early():
    centre = np.array([centres['G']]) * [1,-1] + [-640000,6598800]
    with (ROOT/'results/early-fit.csv').open('w', newline='') as f:
        writer = csv.writer(f)
        writer.writerow(['id','year','frame','manual_or_transfer','G_x_px','G_y_px','px_per_m','third_control_error_m','G_shift_add_third_m','G_shift_affine_m'])
        for k, (year, label) in meta.items():
            c = controls(k)
            m = fit(base[:2], c[:2])
            scale = np.linalg.det(m[:2])**.5
            x = calc(centre,m)[0]
            alternatives = [calc(centre,fit(base,c,aff=mode))[0] for mode in (False,True)]
            delta = np.linalg.norm(alternatives-x,axis=1) / scale
            error = np.linalg.norm(calc(base,m)[2]-c[2])/scale
            writer.writerow([k,year,label,'manual' if k in gcp else 'transfer', *np.round([*x,scale,error,*delta],3)])

def write_1980():
    # Origin is the first pixel centre of the north-up MA-1980 z12 mosaic.
    xy = (np.array(list(centres.values()))-[640200.68359375,6598499.51171875])/[.9765625,-.9765625]
    with (ROOT/'results/photo-1980.csv').open('w',newline='') as f:
        writer = csv.writer(f)
        writer.writerow(['id','pit','column_px','row_px','inliers_within_80px','median_residual_mosaic_px'])
        for k in (40245,40246,40147,40148,40149,40247):
            a = np.load(regdir/f'hi{k}.npz')
            px = project(xy,a['h'])
            for label,pt,q in zip(centres,xy,px):
                use = a['ok'] & (np.linalg.norm(a['x']-pt,axis=1) < 80)
                if not use.any():
                    continue
                residual = np.median(np.linalg.norm(a['dev'][use],axis=1))
                writer.writerow([k,label,*np.round(q,2),int(use.sum()),round(residual,3)])

if __name__ == '__main__':
    write_early()
    write_1980()
