from scipy.optimize import least_squares
from scipy.spatial.transform import Rotation
import numpy as np
from math import *
pts=[]
def add(x,y,z,X,Y):pts.append([x,y-49,z,X,Y])
for k,vs in [(-11,[(317,429,465),(316,344,379),(313,262,296),(311,185,217),(311,114,145)]),(-10,[(392,431,467),(390,352,385),(385,277,309),(383,208,235),(379,142,169)]),(-9,[None,(444,357,389),(440,289,317),(433,223,248),(430,161,185)]),(-8,[(510,432,460),(495,365,393),(489,297,326),(484,238,261),(478,177,200)]),(0,[(669,432,454),(662,385,407),(656,330,354),(650,279,302),(642,240,258)])]:
 for i,p in enumerate(vs):
  if not p:continue
  X,Y,Z=p
  x=k*3.04+(.138 if k in [-8,-10] else 0)
  add(x,52.02+i*2.84+1.41,6.17,X,Y)
  add(x,52.02+i*2.84,6.17,X,Z)
for x,X,Y in [(-38.2,183,28),(-30.4,379,102),(-27.36,430,121),(-21.28,521,157),(-18.24,562,175),(-6.08,668,222),(6.08,745,258),(18.24,792,283),(38.2,856,314)]:add(x,66.23,6.18,X,Y)
for x,X,Y in [(-27.36,461,421),(-6.08,705,424),(6.08,778,425),(27.36,859,425)]:add(x,53.52,7.665,X,Y)
add(-38.2,66.23,-6.18,72,168)
add(-38.2,50.63,-6.18,50,518)
add(-38.2,50.63,6.18,169,517)
add(-27.36,50.296,6.23,446,505)
add(-27.36,50.296,7.79,462,507)
add(-36.48,51.10,6.59,232,514)
add(-21.28,51.10,6.59,550,490)
add(-18.24,51.10,6.59,588,487)
D=np.array(pts)
def project(q,p):
 c=q[:3];r=Rotation.from_euler('YXZ',q[3:6],degrees=True).as_matrix()
 v=(p-c)@r
 return -v[:,:2]/v[:,2:]*[q[6],-q[6]]+[460.5,307]
def res(q):return np.r_[(project(q,D[:,:3])-D[:,3:]).ravel(),(q[1]-2.45)*72]
q=least_squares(res,[-47,2.4,24,-47,10,0,785],loss='soft_l1',f_scale=3.).x
r=Rotation.from_euler('YXZ',q[3:6],degrees=True).as_matrix()
print(q, np.mean(abs(res(q))),q[:3]-r[:,2]*31,q[-1]/921*36,math.radians(q[5]) if False else radians(q[5]))
print(np.round(np.c_[D[:,3:],project(q,D[:,:3])],1)[-13:])
print(project(q,np.array([[a,y,18.115] for a in [-27.30,-25.28,-23.25] for y in [.72,2.91]])))
