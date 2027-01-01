"""Reanalyse Skogby and N3 from clips of ground laser points, in metres."""
import numpy as np
from pathlib import Path
import csv
from scipy.ndimage import gaussian_filter as gf,gaussian_filter1d as gf1, map_coordinates, label,binary_fill_holes
from scipy.interpolate import LinearNDInterpolator
import cv2 as cv
import math
from scipy.spatial import cKDTree
# Original keys K1…K11 are matched to the register names via Finnish TM35FIN
# X, Y. The 2017 report uses a different numbering scheme.
meta={'K1':(53,6,0,1.5),'K2':(54,7,45,1.0),'K3':(55,8,90,1.8),'K4':(56,9,0,1.0),'K5':(57,10,45,1.0),'K6':(66,18,315,0.8),'K11':(71,24,45,1.0)}
cases=['N2019','N2021',*list(meta)]
v,u=np.mgrid[14:-14.01:-.1,-14:14.01:.1]
rad=np.hypot(u,v)
delta=lambda a,b:abs((a-b+180)%360-180)
def vec(az):return np.array([np.sin(np.radians(az)),np.cos(np.radians(az))])
def model(p,origin=(0,0),ring=(9,15)):
 x,y,z=p.T
 r=np.hypot(x-origin[0],y-origin[1]);m=(r>=ring[0])&(r<=ring[1])
 A=np.stack([x,y,1+x*0],axis=1)
 for it in range(3):
  a,b,h=np.linalg.lstsq(A[m],z[m],rcond=None)[0];res=z-A@[a,b,h]
  m=m&(np.abs(res-np.median(res[m]))<max(.2,3*1.4826*np.median(np.abs(res[m]-np.median(res[m])))))
 raw=LinearNDInterpolator(np.c_[x,y],res)(u,v)
 assert np.isfinite(raw).all()
 return raw,np.array([a,b,h])
def radial(g,r,cx,cy,az=np.arange(360)[None,:]):
 sn,cs=vec(az)
 return map_coordinates(g,[(14-cy-r*cs)*10,(14+cx+r*sn)*10],order=1,mode='nearest')
def crests(g,cx,cy,sm=.4,rmax=8.5):
 r=np.arange(0,rmax+.01,.10)[:,None]
 h=radial(g,r,cx,cy)
 f=gf1(h,max(1.0,math.degrees(sm/5.)),axis=1,mode='wrap')
 return f.max(0),f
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

def desc(g):
 metrics,sections,pr,cut,base,flat=one(g,'a',.2)
 dx,dy=triplet(g)[2]
 peaks,traces=crests(g,dx,dy)
 low=int(peaks.argmin())
 return dict(zip(cols,metrics))|dict(dx=dx,dy=dy,az=low,low_m=peaks[low],med_m=np.median(peaks),q90_m=np.quantile(peaks,.9),contrast=np.median(peaks)-peaks[low])
def rebuild():
 pts=dict(np.load('samples.npz'))
 d={}
 for k in cases:
  raw,plane=model(pts[k])
  d[k]=raw
  d[k+'plane']=plane
 np.savez_compressed('grid.npz',**d)
def writeout(path,rows):
 with open(path,'w') as f:
  wr=csv.DictWriter(f,fieldnames=rows[0].keys());wr.writeheader()
  for row in rows:wr.writerow({k:round(float(v),4) if type(v) in (float,np.float64,np.float32) else v for k,v in row.items()})
def series():
 gs=dict(np.load('grid.npz'));pts=dict(np.load('samples.npz'))
 results=[]
 for k in cases:
  g=gf(gs[k],2)
  if footprint(g) is None:print(k,'not resolved');continue
  m=desc(g)
  p=pts[k];in6=np.hypot(*(p[:,:2]-[m['dx'],m['dy']]).T)<6
  m['count6']=int(in6.sum());m['density6']=in6.sum()/(np.pi*36)
  a,b,c=gs[k+'plane']
  m['az_original']=pks(g+a*u+b*v,m['dx'],m['dy'])[0]
  r,w,dr,width=meta.get(k,('','',None,''))
  results.append(dict(key=k,register='10000313'+str(r) if r else '',survey2017=w,field_az=dr,door_m=width,angle_diff=delta(m['az'],dr) if dr is not None else '',**m))
 writeout('geometry.csv',results)
 for r in results:
  print(r['key'],'points',r['count6'],'az obs/detect/raw',r['field_az'],r['az'],r['az_original'],' '.join('%s=%.2f'%(q,r[q]) for q in 'dx dy cut_L cut_W depth bottom_L bottom_W outside_L outside_W med_m low_m q90_m'.split()))
if __name__=='__main__':rebuild();series()
