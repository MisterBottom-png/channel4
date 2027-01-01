from forest import *
import sys
sys.path.insert(0,str(inv/'scripts'))
import measure as me
from scipy.ndimage import gaussian_filter as blur,map_coordinates
import csv, cv2
from scipy import stats
def getrow(k,y):
 return next(a for a in readcsv(inv/'results'/'sections.csv') if a['id']==k and int(a['year'])==y and float(a['threshold'])==0.2)
grids=me.array("Kunda-grid.npz")
def extract(k,y,sigma=2):
 return blur(grids[str(y)][me.KEYS.index(k)],sigma)
def floor(k,y):
 g=extract(k,y);cut=me.footprint(g)[0];depth=-np.percentile(g[cut],5)
 base=me.component(g,cut,depth-.20)
 return g,cut,base,me.u[base].mean(),me.v[base].mean(),depth
ids=['F','N5','N9','N7','N8']
def getpts(k,y):
 r=next(r for r in me.readf('surroundings.csv') if r['id']==k and int(r['year'])==y)
 a,b,h=[float(r[q]) for q in ['east_grade','north_grade','plane_height_m']]
 with np.load(inv/'data'/'Kunda-ground.npz') as data:x,y,z=data[f'{k}_{y}'].T.astype(float)
 return x,y,z-h,z-a*x-b*y-h
def plane_stats(x,y,z):
 A=np.c_[x,y,x*0+1]
 if len(x)<6:return [len(x)]+[float('nan')]*5
 a,b,h=np.linalg.lstsq(A,z,rcond=None)[0];res=z-A@[a,b,h]
 p10,p50,p90=np.percentile(z,[10,50,90])
 return [len(x), np.rad2deg(np.arctan(np.hypot(a,b))),p90-p10,p50,np.percentile(res,90)-np.percentile(res,10),np.std(res)]
def measure():
 out=[]
 for k in ids:
  print(k,flush=True)
  for yr in [2019,2021]:
   g,cut,base,ex,ny,dep=floor(k,yr);*_,cx,cy,_=floor(k,4040-yr)
   x,y,z,dz=getpts(k,yr);dr=np.hypot(x-cx,y-cy)
   print(yr,'x y %5.2f %5.2f  shift %.2f '%(ex,ny,np.hypot(ex-cx,ny-cy)),end=' ')
   for r in [.75,1.,1.25,1.5,2.,3.]:
    q=dr<=r
    v=plane_stats(x[q],y[q],z[q])
    out.append([k,yr,cx,cy,r,*v])
    if r in [1.,1.5]:print('R=%.1f n=%d slope%.1f° diff%.0fcm residual%.0fcm'%(r,v[0],v[1],v[2]*100,v[4]*100),end=' ')
   print('floor',round(dep,2),'nbase',round(.01*base.sum(),1))
 with open('floor-stats.csv','w') as f:
  w=csv.writer(f);w.writerow('id year cx cy radius n tilt range_80 med residual_range_80 residual_std'.split());w.writerows(out)
if __name__=='__main__':measure()
