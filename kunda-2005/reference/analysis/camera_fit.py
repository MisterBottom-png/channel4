from pathlib import Path
import numpy as np
from scipy.optimize import least_squares
from scipy.spatial.transform import Rotation
from scipy.interpolate import RegularGridInterpolator
import json
folder=Path(__file__).parent
grid=np.load(folder.parent/'work/site.npz')
interp=RegularGridInterpolator((grid['zz'],grid['xx']),grid['H'],bounds_error=False,fill_value=None)
def ground(x,z):return float(interp([z,x])[0])
# approximate roof line of frame and angle, using both surveys
def cloud():
 data=[]
 for y in (2019,2021):
  a=np.load(folder/('swing-%d.npy'%y))
  x,z,h,c,i,dh=a.T
  b=a[(abs(x-21.8)<2.5)&(abs(z+27.7)<2.4)&(dh>.25)]
  data.extend(np.c_[np.full(len(b),y),b])
 return np.array(data)
def camproj(q,p):
 p=np.array(p)
 r=Rotation.from_euler('YXZ',q[3:6],degrees=True).as_matrix()
 v=(p-q[:3])@r
 return -v[:,:2]/v[:,2:]*[q[6],-q[6]]+[460.5,307]
# beam supported by two pairs of legs, oriented along the depth of the land
A=[21.84,51.069,-28.965];B=[21.60,51.069,-26.18]
def feet(a):
 x,y,z=a
 return [[x+i*.81,ground(x+i*.81,z+i*.07),z+i*.07] for i in [-1,1]]
f1=25*921/22.7; f2=18*921/22.7
def solve(i):
 if i==0:
  picks=[A,B,*feet(A),*feet(B)]
  uv=[[10,31],[122,31],[-5,136],[38,134],[110,135],[142,132]]
  # beyond parking where curb starts to bend
  corner=[31.2,48.96,-21.45];pixel=[453,116]
  pts=[[1,236],[214,177],[406,126]];init=[-1,50.43,-16.6,-95,-12,0,f1]
 else:
  picks=[B,*feet(B)]
  uv=[[784,102],[761,201],[796,212]]
  corner=[-31.4,49.05,-21.45];pixel=[336,159]
  pts=[[415,186],[600,237],[920,331]];init=[36,50.52,-15.5,78,-13,0,f2]
 def residuals(q):
  c=[[-30,49.045,-21.45],[30,49.04,-21.45]] if i else [[11,49.04,-21.45],[31,49.0,-21.45]]
  line=camproj(q,c);l=np.cross(np.r_[line[0],1],np.r_[line[1],1]);l/=np.linalg.norm(l[:2])
  e=np.r_[(camproj(q,picks)-uv).ravel(),(camproj(q,[corner])[0]-pixel)*.45,(np.c_[pts,[1,1,1]]@l)*.85,(q[6]-init[-1])*.18,q[5]*5,(q[1]-50.56)*18]
  if i:
   e=np.r_[e,(camproj(q,[[-38.15,49.15,-6.18],[-38.15,60.44,-6.18]])[:,0]-[173,167])*.34]
  return e
 fit=least_squares(residuals,init,loss='soft_l1',f_scale=3.)
 q=fit.x
 r=Rotation.from_euler('YXZ',q[3:6],degrees=True).as_matrix()
 print(i,'camera',q.round(3),'target',(q[:3]-r[:,2]*19).round(3),'mm',round(q[-1]*36/921,4),'roll',np.radians(q[5]))
 print('residuals',residuals(q).round(1))
 print('model pixels',camproj(q,picks).round(2))
 return q
if __name__=='__main__':
 t=cloud()
 print('returns',len(t))
 np.savetxt(folder/'swing-recalculated.csv',t,fmt=['%d','%.4f','%.4f','%.4f','%d','%d','%.4f'],header='survey,local_x_m,local_z_m,elevation_m,source_class,intensity,height_above_local_median_ground_m',delimiter=',',comments='')
 for yr in [2019,2021]:
  k=t[t[:,0]==yr];u=k[k[:,3]>50.93]
  print(yr,len(k),len(u),np.median(u[:,3]),np.ptp(u[:,2]),np.median(u[:,6]))
 a,b=[solve(i) for i in [0,1]]
 print('at feet',feet(A),feet(B))
 print('Local tree projections')
 for x,z in [(17,-24.3),(29.4,-23),(25,-26.5),(-6.3,-23.46),(3,-24.3),(31.5,-11),(10,-10.4),(-32,-12)]:
  print(x,z,*[camproj(q,[[x,ground(x,z),z]]).round().tolist()[0] for q in [a,b]])
def solve3():
 picks=[B,*feet(B),A,*feet(A)]
 uv=[[701,158],[683,229],[712,235],[773,158],[754,231],[782,235]]
 pts=[[452,220],[610,246],[844,282]]
 init=[41,50.34,-10.65,66,-10,0,f2]
 def residuals(q):
  c=[[-30,49.045,-21.45],[30,49.04,-21.45]]
  line=camproj(q,c);l=np.cross(np.r_[line[0],1],np.r_[line[1],1]);l/=np.linalg.norm(l[:2])
  e=np.r_[(camproj(q,picks)-uv).ravel(),(camproj(q,[[31.6,48.96,-21.4]])[0]-[901,290])*.60,(np.c_[pts,[1,1,1]]@l)*.9,(q[6]-init[-1])*.24,q[5]*5,(q[1]-50.56)*21]
  return e
 fit=least_squares(residuals,init,loss='soft_l1',f_scale=3.)
 q=fit.x
 r=Rotation.from_euler('YXZ',q[3:6],degrees=True).as_matrix()
 print('camera',q.round(3),'target',(q[:3]-r[:,2]*19).round(3),'mm',round(q[-1]*36/921,4),'roll',np.radians(q[5]))
 print('residuals',residuals(q).round(1))
 print('model pixels',camproj(q,picks).round(2))
 return q
if __name__=='__main__':
 d=solve3()
 loc=json.loads((folder/'nearby.json').read_text())
 for j in ('H0402','H0330','H0417'):
  c=loc[j];pts=[[x,c['z'][1],z] for x,z in c['outline'][:4]]
  print(j,camproj(d,pts).round(1).tolist())
 print('trees',camproj(d,[[x,ground(x,z),z] for x,z in [(-6,-23.4),(4,-23.5),(16,-23.8),(28,-23.6),(10,-10.3),(30,-10.3)]]).round())
