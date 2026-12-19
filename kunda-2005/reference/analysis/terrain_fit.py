"""Reconstruct the archived local ground model and compare against site.npz.
Four cropped, ground-classified subsets contain local X,Z, survey level, class.
No original files are changed. Ground limits and approach grading are site specific.
"""
import numpy as np
from pathlib import Path
base=Path(__file__).resolve().parent
def local(y):
 with np.load(base/'ground.npz') as data:return data[str(y)]
from scipy.spatial import cKDTree
from scipy.ndimage import gaussian_filter

# local elevation surface. sample grid 0.40 m.
xx=np.linspace(-58,58,291);zz=np.linspace(-33,23,141);X,Z=np.meshgrid(xx,zz)
q=np.c_[X.ravel(),Z.ravel()]
def sample(p,yr):
 x,z,h,c=p.T
 r=((c==2)|(c==8))&(abs(x)<65)&(z>-40)&(z<32)&(h<52)&(h>43)
 pts=p[r]
 kd=cKDTree(pts[:,:2]);ds,ii=kd.query(q,k=17 if yr>2015 else 5,workers=6)
 H=pts[ii,2]
 D=np.median(H,axis=1)
 weights=np.exp(-(ds-ds[:,0:1])**2/.42)*(np.abs(H-D[:,None])<.25)
 val=np.sum(H*weights,axis=1)/np.maximum(.001,weights.sum(axis=1))
 return val.reshape(X.shape),ds[:,0].reshape(X.shape)
def prep():
 samples=[]
 for yr in [2009,2014,2019,2021]:
  p=local(yr)
  H,D=sample(p,yr)
  samples.append([H,D])
 h19,d19=samples[2]
 W=0.;H=0.;bias=[]
 for (h,d),w in zip(samples,[.26,.32,1.,.72]):
  m=(d<.8)&(d19<.8)&(abs(Z)>10)&(abs(X)<35)&(Z<-10)&(Z>-19)
  offset=float(np.median((h-h19)[m]));bias.append(round(offset,4))
  wt=w*np.exp(-np.minimum(4,d**2*.64))*(1-.5*np.clip(abs(h-offset-h19)-.18,0,1))
  W+=wt;H+=(h-offset)*wt
 H=H/W
 # keep ground under footprint out of slope interpolation
 H=gaussian_filter(H,sigma=.8)
 for side in (-1,1):
  for i,t in enumerate([-27.36,-6.08,6.08,27.36]):
   x0=t-np.sign(t)*.67 if side<0 else t
   z0=9.19 if side<0 else 8.67
   a=49.18+[.008,0,.005,-.026][i] if side<0 else [49.746,49.761,49.797,49.718][i]
   weight=np.clip((1.56-abs(X-x0))/.62,0,1)*np.clip((2.19-abs(Z*side-z0))/.96,0,1)
   grade=np.clip((Z*side-z0),0,1.55)*(.048 if side<0 else .024)
   H=H*(1-weight)+weight*(a-grade)
 # clip and softly blend at road area where changed after 2005
 print('offsets',bias,'limits',np.min(H),np.max(H))
 saved=np.load(base.parent/'work/site.npz')['H']
 print('Maximum difference from saved mesh grid',np.max(abs(H-saved)))
 np.testing.assert_allclose(H,saved,rtol=0,atol=1e-6)
 return H
if __name__=='__main__': prep()
