"""Cross-checks near EELIS records. No registered point is assumed to be a surveyed pit centre.
Deduplicate by connected component. Distance is to its centroid at 22 cm filtered depth.
Use nearest qualifying low. The test of direction does not enter selection.
"""
import numpy as np
from compare import *
from scipy.ndimage import find_objects,gaussian_filter1d as gf1,binary_fill_holes,distance_transform_edt
from functools import lru_cache
import cv2 as cv
sites={r['id']:r for r in readf('eelis.csv')}
@lru_cache(maxsize=3)
def surface(k):
 p=D/'estonia'/sites[k]['filename']
 with np.load(p) as g:
  a=g['g'].astype(float);dist=g['d'].astype(float)*.05
 local=relief(a[None,...])[0]
 return a,local,dist

def nearpoints(k,thr=.22):
 z,a,d=surface(k);c=len(z)//2
 area=float(sites[k]['extent_m'] or 5.)
 # Small sites may have old GPS offsets. Large sites use extent or supplied search patch minus margins.
 radius=min(max(12.,area),c/2-16.5)
 gr,n=label(a<-thr)
 for i,slc in enumerate(find_objects(gr),start=1):
  mask=gr[slc]==i
  if mask.sum()<9:continue
  yy,xx=np.where(mask);yy+=slc[0].start;xx+=slc[1].start
  x,y=xx.mean(),yy.mean();r=.5*np.hypot(x-c,y-c)
  if r>radius:continue
  u=np.argmin(a[yy,xx]);j,h=yy[u],xx[u]
  lo=-a[j,h]
  if lo<.35:continue
  (_,wh,axis)=cv.minAreaRect(np.float32(np.c_[xx,yy]))
  if wh[0]<wh[1]:axis+=90
  L,W=(1+np.sort(wh)[::-1])*.5
  ar=len(yy)*.25
  if (W>55 or L>110 or ar>1000 or
     min(xx.min(),yy.min(),len(a)-1-xx.max(),len(a)-1-yy.max())<4):continue
  if min(h,j,len(a)-h,len(a)-j)<25:continue
  h24=a[j-24:j+24,h-24:h+24];p,s=profile(h24)
  yield [r,(x-c)/2,(c-y)/2,lo,L,W,ar,ar/(L*W),(axis+90)%180,np.percentile(d[yy,xx],90),(h-c)/2,(c-j)/2,*s[1:]],p
def localplane(z,x0,y0):
 c=len(z)//2
 ry,rx=np.mgrid[15:-15.005:-.25,-15:15.005:.25]
 g=map_coordinates(z,[c-(ry+y0)*2,c+(rx+x0)*2],order=1,mode='nearest')
 rad=np.hypot(rx,ry)
 u=np.stack([rx,ry,np.ones_like(ry)],axis=-1)
 m=(rad<14.95)&(rad>=9)
 for j in range(3):
  b=np.linalg.lstsq(u[m],g[m],rcond=None)[0];res=g-u@b
  m=m&(np.abs(res-np.median(res[m]))<max(.2,3*1.4826*np.median(np.abs(res[m]-np.median(res[m])))))
 return res,rx,ry,np.linalg.norm(b[:2]),np.median(abs(res[m]))
def gap(k,candidate):
 z=surface(k)[0]
 _,dx,dy,_,L,W,area=candidate[:7]
 p,x,y,grade,mae=localplane(z,dx,dy)
 h=gaussian_filter(p,1.15)
 cut=h<-.20
 ls,n=label(cut)
 if not np.any(cut & (np.hypot(x,y)<2.0)):return [np.nan]*12
 lab=np.bincount(ls[np.hypot(x,y)<2.0])[1:].argmax()+1
 core=ls==lab;low=-np.percentile(h[core],5);base=core&(h<-(low-.25))
 if not base.any():return [np.nan]*12
 x0,y0=x[base].mean(),y[base].mean()
 results=[]
 for a,b in [(0,0),(x[core].mean(),y[core].mean()),(x0,y0)]:
  for radius in (7.,8.5,10.):
   t=np.deg2rad(np.arange(360))[None,:];r=np.arange(0,radius+.01,.10)[:,None]
   pts=map_coordinates(h,[(15-b-r*np.cos(t))*4,(15+a+r*np.sin(t))*4],order=1,mode='nearest')
   for sm in (.2,.4,.7):
    top=gf1(pts,max(1.,np.degrees(sm/5.)),axis=1,mode='wrap').max(0)
    j=top.argmin()
    results.append(j)
    if a==x0 and b==y0 and radius==8.5 and sm==.4:
     angle=j
     floor=top[j];ridge=np.median(top)
 def dev(x,y):return np.abs((np.array(x)-y+180)%360-180)
 err=sites[k]['reported_direction']
 compare=float(err) if err else None
 return [low,grade*100,mae,angle,floor,ridge,ridge-floor,np.mean(dev(results,angle)<=45),dx+x0,dy+y0,
         dev(angle,compare) if compare is not None else np.nan,np.mean(dev(results,compare)<=45) if compare is not None else np.nan]
def main():
 locs=[];field=[];nseen=0
 from local import prep0,collect
 data,entries=prep0()
 vectors=[collect(data,k+'_2022',4)[1] for k in list('ABCDEF')+['N'+str(i) for i in range(1,10)]+['G']+['L'+str(i) for i in range(1,10)]]
 for i,(k,r) in enumerate(sites.items()):
  f=sorted(nearpoints(k),key=lambda q:q[0][0])
  r0=r['village'];kind=r['set'];w=r['reported_direction']
  if not f:
   field.append([k,kind,r0,0,w]+['']*17)
   continue
  p=np.stack([q[1] for q in f])
  score=pairs(p,np.stack(vectors))[:,:,0]
  vals=np.column_stack([np.median(score[:,0:6],1),np.median(score[:,6:15],1),score[:,15],np.median(score[:,16:25],1)])
  for num,(row,t) in enumerate(f,1):
   locs.append([k,kind,r0,num,*np.round([*row,*vals[num-1]],4)])
  a=f[0][0];g=gap(k,a)
  field.append([k,kind,r0,len(f),w,*np.round([a[0],a[4],a[5],a[6],a[9],*g],4)])
  if w: print('direction',k,field[-1][:5],np.round(field[-1][5:11],2),g[3],g[-2:],flush=True)
 csvout('registered-lows.csv','code group place proximity_rank distance east_offset north_offset low length width area rect_fill axis p90_support_distance east_min north_min area35 bank edge cropped_ok rA rN rG rL'.split(),locs)
 csvout('registered-sites.csv','code group place n direction distance length width area support depth grade_pc mae low_side bank_low bank_median difference stable_45 offset_floor_e offset_floor_n error_az ok_45'.split(),field)
 print(len(locs),'features',len(field),'sites')
if __name__=="__main__":main()
