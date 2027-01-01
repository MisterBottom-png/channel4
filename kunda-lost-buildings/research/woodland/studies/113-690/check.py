"""Reproduce the local topographic connectivity screen in the Kunda report."""
import numpy as np, csv, sys
from pathlib import Path
from scipy import ndimage as ndi
from scipy.interpolate import LinearNDInterpolator
root=Path(__file__).parent/'data'
ids=[v['id'] for v in csv.DictReader(open(root/'centres.csv',encoding='utf-8-sig'))]
north,east=np.mgrid[14:-14.01:-.1,-14:14.01:.1]
radius=np.hypot(north,east)
surfaces=np.load(root/'Kunda-grid.npz')
def rebuild():
    cloud=np.load(root/'Kunda-ground.npz')
    err=0
    for yr in surfaces.files:
        for i,k in enumerate(ids):
            x,y,z=cloud[f'{k}_{yr}'].T
            m=(np.hypot(x,y)>=9)&(np.hypot(x,y)<=15)
            A=np.stack([x,y,1+x*0],axis=1)
            for _ in range(3):
                a,b,h=np.linalg.lstsq(A[m],z[m],rcond=None)[0];res=z-A@[a,b,h]
                m=m&(np.abs(res-np.median(res[m]))<max(.2,3*1.4826*np.median(np.abs(res[m]-np.median(res[m])))))
            dz=z-a*x-b*y-h
            raw=LinearNDInterpolator(np.c_[x,y],dz)(east,north)
            err=max(err,np.max(abs(surfaces[yr][i]-raw)))
            assert np.allclose(raw,surfaces[yr][i],atol=.002),(yr,k)
    print('TIN maximum grid difference (m):',err)

def mask(g,level=.2,sigma=.30,connectivity=2):
    # Largest overlap with a central circle of radius 2 m. The outer
    # edge of the local DEM does not truncate any 12 m radius crossing.
    low=ndi.gaussian_filter(g,sigma/0.1)<-level
    lab,n=ndi.label(low,structure=ndi.generate_binary_structure(2,connectivity))
    count=np.bincount(lab[radius<2],minlength=n+1)[1:]
    assert count.size and count.max()>0
    return lab==1+count.argmax()

def run():
    rows=[]
    for yr in surfaces.files:
        for i,k in enumerate(ids):
            g=surfaces[yr][i]
            for s in (0.,.30,.50):
                for lev in (.1,.2,.3):
                    for con in (1,2):
                        cc=mask(g,lev,s,con)
                        r=radius[cc].max()
                        rows.append(dict(year=yr,id=k,sigma_m=s,threshold_m=lev,adjacency=con*4,
                            r_max_m=round(r,3),reaches10=int(r>=10-1e-8),reaches12=int(r>=12-1e-8),area_m2=round(cc.sum()*.01,2)))
    with open(root/'reach.csv','w',encoding='utf-8',newline='') as f:
        c=csv.DictWriter(f,fieldnames=rows[0]);c.writeheader();c.writerows(rows)
    for yr in surfaces.files:
        for lev in (.1,.2,.3):
            sub=[v for v in rows if v['year']==yr and v['threshold_m']==lev and v['adjacency']==8 and v['sigma_m']==.30]
            print(yr,lev,[(v['id'],v['r_max_m']) for v in sub if v['reaches10'] or v['id'] in ('N3','F','G')])
if __name__=='__main__':
    if '--rebuild' in sys.argv:rebuild()
    run()
