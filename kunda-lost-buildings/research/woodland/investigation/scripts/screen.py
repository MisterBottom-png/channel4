"""Cross-check every matched terrain feature in the 1.084 sq km search strip.
Upper-left of the pixel grid in EPSG:3301 is E 640160, N 6598840.
Coverage is bounded, especially at the east edge. This is a candidate screen.
"""
from compare import *
import cv2 as cv
from scipy.ndimage import binary_fill_holes,gaussian_filter1d
from scipy.stats import spearmanr
def paired(threshold=.22):
 rows=[readf('belt'+str(y)+'_'+str(threshold)+'.csv') for y in (2019,2021)]
 names=[r['label'] for r in rows[0]]
 a,b=[np.array([list(r.values())[1:] for r in t],float) for t in rows]
 s,j=cKDTree(b[:,:2]).query(a[:,:2])
 good=(s<1.75)&(cKDTree(a[:,:2]).query(b[:,:2])[1][j]==np.arange(len(j)))
 keep=good&(a[:,2]>=2)&(a[:,3]>=2)&(a[:,3]<24)&(a[:,4]<12)&(a[:,4]>.85)&(a[:,6]>.46)&(a[:,7]>=.55)&(b[j,7]>=.5)&(a[:,13]>2)&(a[:,8]>=.27)&(a[:,11]>.20)
 res=a[keep]
 original=readf('candidates'+str(threshold)+'.csv')
 assert np.allclose(res[:,:2],np.array([[v['east'],v['north']]for v in original],float))
 return res,b[j][keep],good.sum()
v,u=np.mgrid[51:-52:-1,-51:52]
u=u/4;v=v/4;r=np.hypot(u,v)
dirs=(np.arange(360)*np.pi/180)[None,:]
def robust(x,y,z):
 use=np.isfinite(z)&(np.hypot(x,y)>=8.0)&(np.hypot(x,y)<12.5)
 A=np.stack([x,y,np.ones_like(x)],-1)
 if use.sum()<8:return np.full_like(z,np.nan),[np.nan]*3,np.nan
 for i in range(3):
  b=np.linalg.lstsq(A[use],z[use],rcond=None)[0];res=z-A@b
  dev=np.abs(res-np.median(res[use]))
  use=use&(dev<max(.2,3*1.4826*np.median(dev[use])))
 return res,b,np.median(dev[use])
def point_stats(label0,yr,pts,ref):
 x,y,z,c,strip=pts.T
 dz,plane,err=robust(x,y,z)
 pred=map_coordinates(ref,[51-y*4,51+x*4],order=1,mode='nearest')
 core=(np.hypot(x,y)<7)&np.isfinite(dz)
 same=core&(pred<-.35);low=core&(dz<-.35)
 tested=low&same
 cor=np.corrcoef(dz[core],pred[core])[0,1] if core.sum()>=5 and np.std(dz[core])>.001 else np.nan
 dist=np.min(dz[same]) if same.any() else np.nan
 shift=np.median(dz[same]-pred[same]) if same.any() else np.nan
 return [label0,yr,core.sum(),same.sum(),low.sum(),tested.sum(),int((tested&(c==2)).sum()),*np.round([err,cor,dist,shift],4)]
def box(mask):
 if mask.sum()<2:return np.nan,np.nan,np.nan,np.nan
 centre,wh,az=cv.minAreaRect(np.float32(np.c_[u[mask],v[mask]]))
 if wh[0]<wh[1]:az+=90
 width,length=np.sort(wh)+.25
 return length,width,(90-az)%180,mask.sum()/(16*length*width)
def closest(mask):
 z,n=label(mask)
 if n==0 or not mask[r<=2].any():return None
 return binary_fill_holes(z==np.bincount(z[r<2],minlength=n+1)[1:].argmax()+1)
def morph(key,yr,dz,b,mae):
 xmon,ypri=b[:2]
 sm=gaussian_filter(dz,.9)
 mask=closest(sm<-.2)
 row=[key,yr,*np.round([xmon,ypri,b[-1],np.hypot(xmon,ypri)*100,mae],4)]
 if mask is None or np.any(r[mask]>=12.25):return row+[np.nan]*19
 h=-np.percentile(sm[mask],5)
 floor=mask&(sm<-(h-.20))
 size=box(mask);size2=box(floor)
 # Calculate lowest rim bearing out to 7 m and independently to 9 m from the floor centre
 mean_x=u[floor].mean();mean_y=v[floor].mean()
 k=np.arange(0,9.01,.1)[:,None]
 a=map_coordinates(sm,[51-4*(mean_y+k*np.cos(dirs)),51+4*(mean_x+k*np.sin(dirs))],order=1,mode='nearest')
 p=gaussian_filter1d(a,4.5,axis=1,mode='wrap')
 crest=p.max(0);c7=p[:71].max(0)
 gap4=(crest<np.median(crest)-.15)
 q95=np.percentile(crest,95)
 high=np.mean(crest>.18)
 mid=np.median(crest);i=np.argmin(crest)
 return row+list(np.round([*size,mask.sum()/16,h,*size2,floor.sum()/16,mid,high,crest[i],mid-crest[i],i,c7.argmin(),q95,np.mean(gap4)],3))
def run():
 OUT.mkdir(exist_ok=True)
 samples=np.load(D/'screen-grid.npz')
 ylist=[2019,2021]
 z={y:samples['z'+str(y)]*.001 for y in ylist}
 names=samples['keys']
 seen={}
 for f in (.18,.22,.28):
  a,b,s=paired(f);print('Filter',f,s,len(a));seen[f]=cKDTree(a[:,:2]).query(samples['xy'])[0]<1.75
 rows=[];stats=[];keys=[]
 with np.load(D/'screen-returns.npz') as data:
  for i,key in enumerate(names):
   for y in ylist:
    dz,plane,mae=robust(u,v,z[y][i])
    rows.append(morph(key,y,dz,plane,mae))
   keys.append([i+1,key,*samples['xy'][i],int(seen[.18][i]),int(seen[.28][i])])
   for y in [2009,2012,2013,2014,2018,2022]:
    name=f'{key}_{y}'
    if name in data:stats.append(point_stats(key,y,data[name].astype(float),dz))
 cols='id year east_grade north_grade plane grade_pc outer_mad L W axis fill area depth fL fW faxis ffill floor_area bank bank_fraction lowest contrast az9 az7 bank95 notch_fraction'.split()
 assert all(len(rr)==len(cols) for rr in rows)
 csvout('screen-measures.csv',cols,rows)
 csvout('screen-centres.csv','index id east north at18 at28'.split(),keys)
 csvout('screen-time.csv','id year points expected observed matched class2 outer_mad correlation min_at_low median_old_minus_2021'.split(),stats)
if __name__=="__main__":run()
