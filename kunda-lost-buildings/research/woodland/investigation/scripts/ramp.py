"""Estimate the end-to-end change in the bed and banks of the narrow cuts.
The cut axis comes from the footprint. Its direction is chosen using only bank height.
Positive profile distances point towards the lower end. These traces cannot reveal
the original excavation, erosion, timber walls or clearance for actual vehicles.
"""
from compare import *
from scipy.ndimage import binary_fill_holes,gaussian_filter1d
from scipy.spatial import cKDTree
import cv2 as cv
def fetch(fname):
 with open(OUT/fname) as f:return list(csv.DictReader(f))
def plan(z,u,v,r1=8,r2=12.5):
 r=np.hypot(u,v)
 m=(r>=r1)&(r<=r2)
 h=np.stack([u,v,1+0.*u],-1)
 for it in range(3):
  b=np.linalg.lstsq(h[m],z[m],rcond=None)[0];g=z-h@b
  dm=abs(g-np.median(g[m]));m=m&(dm<max(.2,3*1.4826*np.median(dm[m])))
 return g,b
def line(g,xy,az,scale,rad,lat):
 ctr=np.array([g.shape[1]//2,g.shape[0]//2])
 t=np.deg2rad(az)
 x=rad[:,None]*np.sin(t)+lat*np.cos(t)+xy[0]
 y=rad[:,None]*np.cos(t)-lat*np.sin(t)+xy[1]
 a=map_coordinates(g,[ctr[1]-y*scale,ctr[0]+x*scale],order=1,mode='nearest')
 return np.median(a,axis=1)
def longitudinal(g,scale,az,width,cen=(0,0),th=.2):
 x=np.arange(-9,9.001,.05)
 z=line(g,cen,az,scale,x,np.arange(-width*.5,width*.5+.01,.10))
 ok=(z< -th)
 labels,n=label(ok)
 if not ok.any() or not ok[abs(x)<=1.25].any():return None
 hits=labels==np.bincount(labels[abs(x)<=1.25],minlength=n+1)[1:].argmax()+1
 t=x[hits];dep=z[hits]
 low,high=t[0],t[-1];dist=high-low
 if dist<2.0 or low<=-8 or high>=8:return None
 rel=(t-low)/dist
 # 5th percentile of the transect reference low, near-mid height, floor fractions.
 deep=-np.percentile(dep,5)
 parts=[]
 for a,b in [(.15,.35),(.4,.6),(.65,.85)]:parts.append(np.median(dep[(rel>=a)&(rel<=b)]))
 wz=dep<=-deep+.15
 use=(rel>=.15)&(rel<=.85)
 beta=np.polyfit(t[use],dep[use],1)[0]
 # Ramp slope and core fall: centre to a point 0.5 m beyond the cut on each side.
 ramp_start=high+.5
 def gain(j):return (np.interp(j,x,z)-np.interp((low+high)*.5,x,z))/abs(j-(low+high)*.5)
 return x,z,[low,high,dist,deep,*parts,parts[2]-parts[0],beta*100,wz.mean(),np.quantile(rel[wz],.5),gain(low-.5)*100,gain(ramp_start)*100]
cols='far_edge near_edge length depth far_interior centre near_interior near_minus_far central_slope_pc floor_fraction floor_position back_grade_pc front_grade_pc'.split()
def run():
 OUT.mkdir(exist_ok=True)
 d=np.load(D/'screen-grid.npz');sel=[(int(v['year']),v['id'],float(v['azimuth']))for v in fetch('slot-axis.csv') if v['id'].startswith('L') and float(v['transect_width'])==1.5]
 out=[];tab=[];traces={}
 v,u=np.mgrid[51:-52:-1,-51:52]/4.
 for year,k,az in sel:
  idx=list(d['keys']).index(k)
  z=d['z'+str(year)][idx]*.001
  g,b=plan(z,u,v)
  a=gaussian_filter(g,.9)
  for width in [1.,1.5,2.]:
   for th in [.1,.2,.3]:
    ans=longitudinal(a,4,az,width,th=th)
    if ans is None:continue
    x,p,row=ans
    out.append([year,k,az,width,th,*np.round(row,4)])
    if width==1.5 and th==.2:
     traces[k+'_'+str(year)]=p;traces['distance']=x
     tab.append(out[-1])
 csvout('ramps.csv','year id azimuth width threshold'.split()+cols,out)
 csvout('ramp-main.csv','year id azimuth width threshold'.split()+cols,tab)
 np.savez_compressed(OUT/'axis-traces.npz',**traces)
if __name__=="__main__":run()
