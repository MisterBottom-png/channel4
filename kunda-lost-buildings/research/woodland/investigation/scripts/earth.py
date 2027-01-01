"""Sensitivity of apparent positive and negative relief volume to assumed past ground.

This is a present-day surface integral, not a reconstruction of spoil removed.
Raw elevation rasters and sampled extents are in the data directory.
"""
from compare import readf, array, csvout, OUT, D
import numpy as np
from scipy.ndimage import gaussian_filter
import itertools
def coords(r):
 # 0.25 m cell centres, x east and y north from site reference
 x=float(r['easting']);y=float(r['northing'])
 x0=(round(x*4)+.5)/4-x;y0=(round(y*4)-.5)/4-y
 v,u=np.mgrid[26:-26:-.25,-26:26:.25]
 return u+x0,v+y0
def ref(u,v,g,d,outer,degree):
 m=(d>=outer-6)&(d<=outer)
 Z=np.stack([u,v,1+u*0,u**2,v**2,v*u],axis=-1)[:,:,:3 if degree==1 else 6]
 for i in range(3):
  b=np.linalg.lstsq(Z[m],g[m],rcond=None)[0];res=g-np.einsum('ijk,k->ij',Z,b)
  mid=np.median(res[m]);mad=np.median(abs(res[m]-mid))
  m=m&(np.abs(res-mid)<max(.2,3*1.4826*mad))
 return res,b[2],np.median(abs(res[m])),m.sum()/((d>=outer-6)&(d<=outer)).sum()
def make():
 wide=array('terrain-wide.npz')
 for r in readf('centres.csv'):
  k=r['id'];u,v=coords(r)
  rad=np.hypot(u,v)
  for yr in [2019,2021]:
   g=gaussian_filter(wide[f'{k}_{yr}'],.65)
   for outer,deg in itertools.product([15,18,21],[1,2]):
    z,h,err,used=ref(u,v,g,rad,outer,deg)
    for radius in [8.5,10,12,14]:
     for shape in ['circle','ellipse'] if k=='G' else ['circle']:
      ap=1.34 if shape=='ellipse' else 1.
      inside=np.hypot(u/ap,v*ap)<=radius
      for dz in [0,-.05,.05]:
       a=z[inside]-dz
       cut=np.maximum(-a,0).sum()/16;rim=np.maximum(a,0).sum()/16
       yield [yr,k,outer-6,outer,deg,shape,radius,dz,*np.round([h,err,used,cut,rim,rim/cut,cut-rim],5)]
def main():
 OUT.mkdir(exist_ok=True)
 rows=list(make())
 csvout('volume-wide.csv',['year','id','inner','outer','degree','shape','radius','offset','prediction_m','reference_MAE_med_m','retained_fraction','negative_volume_m3','positive_volume_m3','ratio','net_negative_m3'],rows)
 for k in ['G','A','F','N7']:
  print('site',k,'radius, ground prediction, median fit error, below, above, balance')
  for row in rows:
   if row[0]==2021 and row[1]==k and row[5]=='circle' and row[6]==12 and row[7]==0:
    print(*row[2:5],np.round([row[8],row[9],row[11],row[12],row[14]],2))
if __name__=='__main__':main()
