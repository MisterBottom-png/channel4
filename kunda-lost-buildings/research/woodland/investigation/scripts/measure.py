"""Measure the 16 features in two laser surveys. Supply --rebuild to verify the TINs.
Inputs are next to this package. Outputs are saved under ./results. All angles use grid north.
"""
import csv
from pathlib import Path
import math
import sys
import cv2 as cv
import numpy as np
from scipy.interpolate import LinearNDInterpolator
from scipy.ndimage import gaussian_filter as gf, gaussian_filter1d as gf1, map_coordinates, label, binary_fill_holes
from compare import readf, array, csvout, OUT, D
XY = readf('centres.csv')
KEYS=[r['id'] for r in XY]
years=(2019,2021)
# TIN sampling on a 10 cm grid improves visual continuity. Measurements are coarser.
v,u=np.mgrid[14:-14.01:-.1,-14:14.01:.1]
rad=np.hypot(u,v)
dirs=np.deg2rad(np.arange(360))[None,:]
def radial(g,r,x=0,y=0):
 return map_coordinates(g,[(14-y-r*np.cos(dirs))*10,(14+x+r*np.sin(dirs))*10],order=1,mode='nearest')

def rebuild(grids):
 with np.load(D/'Kunda-ground.npz') as data:
  for yr in years:
   for i,k in enumerate(KEYS):
    x,y,z=data[f'{k}_{yr}'].T
    # Keep only classified ground returns. Elevation on the 9–15 m ring
    # is fitted three times with a floor on the MAD-based rejection.
    m=(np.hypot(x,y)>=9)&(np.hypot(x,y)<=15)
    A=np.stack([x,y,1+x*0],axis=1)
    for it in range(3):
     a,b,h=np.linalg.lstsq(A[m],z[m],rcond=None)[0];res=z-A@[a,b,h]
     m=m&(np.abs(res-np.median(res[m]))<max(.2,3*1.4826*np.median(np.abs(res[m]-np.median(res[m])))))
    dz=z-a*x-b*y-h
    raw=LinearNDInterpolator(np.c_[x,y],dz)(u,v)
    dif=np.max(abs(grids[str(yr)][i]-raw))
    print(yr,k,'max TIN residual difference in metres',round(float(dif),7),flush=True)
    if not np.allclose(raw,grids[str(yr)][i],atol=.002):raise ValueError((k,yr,dif))

def footprint(g,level=.2):
 lab,n=label(g<-level)
 i=np.bincount(lab[rad<2].ravel(),minlength=n+1)[1:].argmax()+1
 if not np.any((lab==i)&(rad<2)):return None
 cut=binary_fill_holes(lab==i)
 coords=np.stack((u[cut],v[cut]),1).astype('float32')
 center,(w,h),dirn=cv.minAreaRect(coords)
 if h>w: w,h=h,w;dirn+=90
 return cut,w,h,(90-dirn)%180,cut.sum()*.01/max(w*h,.01),center

def size(cut):
 if not cut.any():return (np.nan,)*2
 c=np.stack((u[cut],v[cut]),1).astype('float32')
 center,(w,h),dirn=cv.minAreaRect(c)
 return max(w,h)+.1, min(w,h)+.1
def component(g,cut,level):
 mask=g<-level
 l,n=label(mask)
 if n==0 or not mask[cut].any():return np.zeros_like(cut,dtype=bool)
 j=np.bincount(l[cut].ravel(),minlength=n+1)[1:].argmax()+1
 return binary_fill_holes(l==j)
def one(g,k,th=.2):
 cut,L,W,ang,box,ct=footprint(g,th)
 depth=-np.percentile(g[cut],5)
 base=component(g,cut,depth-.20)
 ll,ww=size(base)
 x0,y0=u[cut].mean(),v[cut].mean()
 rr=np.arange(.0,13.3,.05)[:,None]
 az=np.deg2rad(ang)+np.pi/2*np.arange(4)
 vs=np.array([np.sin(az),np.cos(az)])
 # central 1m-wide strip in each direction
 pr=[];cutpr=[]
 for v0 in np.linspace(-.5,.5,11):
  xx=x0+rr*vs[0]+v0*vs[1];yy=y0+rr*vs[1]-v0*vs[0]
  pr.append(map_coordinates(g,[(14-yy)*10,(14+xx)*10],order=1,mode='nearest'))
  cutpr.append(map_coordinates(cut.astype(float),[(14-yy)*10,(14+xx)*10],order=1,mode='nearest'))
 pr=np.median(pr,0);in0=(np.median(cutpr,0)>.5)
 # Crest within 4.5 m of each axial crossing, and the first return to +0.10 m or lower.
 def xsect(j):
  p=pr[:,j]
  d=np.flatnonzero(in0[:,j])
  if not d.size:return np.full(6,np.nan)
  b0=d[-1]
  hi=min(len(rr),b0+round(4.5/.05))
  jcr=b0+np.argmax(p[b0:hi])
  edge=jcr+np.argmax(p[jcr:]<=.1)
  maxslope=np.max((p[16:hi]-p[:hi-16])/.8)
  return [rr[b0,0],rr[jcr,0] if p[jcr]>.1 else np.nan,p[jcr],rr[edge,0] if edge>jcr and p[jcr]>.1 else np.nan,np.degrees(np.arctan(maxslope)),p[max(0,b0-24)]]
 s=np.array([xsect(j) for j in range(4)])
 crest=s[:2]+s[2:]
 slope=np.degrees(np.arctan(np.hypot(*np.gradient(g,.1))))
 flat=base&(slope<12)
 a=[ang,L+.1,W+.1,cut.sum()*.01,depth,ll,ww,np.sum(base)*.01,np.sum(flat)*.01,*crest[:,0],*crest[:,1],*crest[:,3],np.median(s[:,4]),*s[:,2],x0,y0]
 return np.array(a),s,pr,cut,base,flat
cols='axis cut_L cut_W cut_area depth bottom_L bottom_W bottom_area low_flat_area opening_axial_L opening_axial_W crest_L crest_W outside_L outside_W wall_angle crest1 crest2 crest3 crest4 centerE centerN'.split()

def compass(x,y):return np.degrees(np.arctan2(x,y))%360
def pks(g,cx,cy,sm=.4,rmax=8.5):
 r=np.arange(0,rmax+.01,.10)[:,None]
 h=radial(g,r,cx,cy)
 f=gf1(h,max(1.0,math.degrees(sm/5.)),axis=1,mode='wrap')
 peak=f.max(0);ind=peak.argmin()
 south=np.arange(135,226)
 non=np.r_[0:135,226:360]
 return ind,peak[ind],np.median(peak),np.min(peak[south]),np.min(peak[non])
def triplet(g):
 cut,*_=footprint(g,.2);b=component(g,cut,-np.percentile(g[cut],5)-.25)
 return [(0,0),(np.mean(u[cut]),np.mean(v[cut])),(np.mean(u[b]),np.mean(v[b]))]

def run(grids):
 ctx={(int(r['year']),r['id']):r for r in readf('surroundings.csv')}
 sec=[];gaps=[];main=[];vol=[]
 for year in years:
  for k,raw in zip(KEYS,grids[str(year)]):
   g=gf(raw,2);row=ctx[year,k]
   slope=np.array([float(row[q]) for q in ['east_grade','north_grade']])
   # Change the opening contour while keeping the fitted surface fixed.
   for lev in (.15,.2,.3):
    vals,*_=one(g,k,lev)
    sec.append([year,k,lev,*np.round(vals,3)])
   # Bracket the apparent volumes. A positive offset raises the reference surface.
   # The elongated G uses a wider elliptical window.
   for r in [7.0,8.5,10.]:
    inside=(u/(r*1.34))**2+(v/(r*.71))**2<1 if k=='G' else rad<r
    for offset in [-.05,0,.05]:
     h=g[inside]-offset
     cut=-h[h<0].sum()*.01;bank=h[h>0].sum()*.01
     vol.append([year,k,r,offset,*np.round([cut,bank,bank/cut,-g[inside].min()],4)])
   if k=='G':continue
   down=compass(*(-slope))
   near=float(row['road_azimuth']);road=float(row['road_distance'])
   for i,(dx,dy) in enumerate(triplet(g)):
    for sm in [.2,.4,.7]:
     for r in [7.,8.5,10.]:
      t=pks(g,dx,dy,sm,r)
      vals=[year,k,i,sm,r,*t,*np.round([down,np.linalg.norm(slope),near,road,dx,dy],6)]
      gaps.append(vals)
      if i==2 and sm==.4 and r==8.5:
       # Also repeat on the original slope to check if detrending creates alignment.
       orig=pks(g+u*slope[0]+v*slope[1],dx,dy,sm,r)
       delta=lambda a,b:abs((a-b+180)%360-180)
       main.append([year,k,t[0],orig[0],*np.round([t[1],t[2],t[2]-t[1],t[4]-t[3],down,100*np.linalg.norm(slope),delta(t[0],down),near,road,delta(t[0],near)],3)])
 csvout('sections.csv',['year','id','threshold',*cols],sec)
 csvout('volume.csv',['year','id','radius','offset','below_m3','above_m3','ratio','max_depth_m'],vol)
 csvout('bank-tests.csv',['year','id','origin','smooth_m','max_r','azimuth','min_crest','median_crest','south_crest','other_crest','downhill','gradient','nearest_road','road_distance','dx','dy'],gaps)
 csvout('bank-main.csv',['year','id','azimuth','azimuth_raw','min_crest','median_crest','contrast','other_minus_south','downhill','grade_pct','down_diff','road','road_m','road_diff'],main)
 for group in ('A–F','N1–9'):
  for y in years:
   tags=[k for k in KEYS if k!='G' and k.startswith('N')==(group=='N1–9')]
   a=[r for r in main if r[1] in tags and r[0]==y]
   m=np.array([r[2:] for r in a])
   print(group,y,'azimuths',m[:,0].astype(int).tolist(),'without removing slope',m[:,1].astype(int).tolist())
   print('  south sector counts out of 27 per scan',[(k,len([row for row in gaps if row[0]==y and row[1]==k and 135<=row[5]<=225])) for k in tags])
   print('  median angular separation downhill and road',np.median(m[:,[8,11]],axis=0).round(1))
if __name__=='__main__':
 OUT.mkdir(exist_ok=True)
 grids=array('Kunda-grid.npz')
 if '--rebuild' in sys.argv:rebuild(grids)
 run(grids)
