from scipy.optimize import least_squares
from scipy.spatial.transform import Rotation
import numpy as np
from math import *
pts=[]
def add(x,y,z,X,Y):pts.append([x,y-49,z,X,Y])
for k,vs in [(8,[(120,568,624),(138,448,502),(144,332,383),(149,224,274),(155,128,169)]),(9,[None,(242,436,493),(247,313,367),(252,202,248),(256,94,140)]),(10,[(351,563,625),(352,425,486),(354,293,352),(355,176,226),(356,65,112)]),(11,[(491,560,625),(490,413,477),(487,273,332),(486,146,199),(480,31,81)])]:
 for i,p in enumerate(vs):
  if not p:continue
  X,Y,Z=p
  x=k*3.04-(.138 if k in [8,10] else 0)
  add(x,52.02+i*2.84+1.41,6.17,X,Y)
  add(x,52.02+i*2.84,6.17,X,Z)
for x,X,Y in [(21.28,56,107),(24.32,156,71),(27.36,261,33),(30.4,359,0)]:add(x,66.23,6.18,X,Y)
add(27.36,50.30,6.26,236,702)
add(27.36,50.30,7.79,197,704)
add(25.92,53.535,7.65,147,548)
add(28.80,53.535,7.65,264,543)
add(28.78,53.535,6.18,299,544)
add(28.77,51.984,7.65,261,626)
add(25.92,51.984,7.65,144,624)
D=np.array(pts)
def project(q,p):
 c=q[:3];r=Rotation.from_euler('YXZ',q[3:6],degrees=True).as_matrix()
 v=(p-c)@r
 return -v[:,:2]/v[:,2:]*[q[6],-q[6]]+[256,384]
def res(q):return (project(q,D[:,:3])-D[:,3:]).ravel()
q=least_squares(res,[36,2.4,22,25,17,0,700],loss='soft_l1',f_scale=3.).x
r=Rotation.from_euler('YXZ',q[3:6],degrees=True).as_matrix()
print(q, np.mean(abs(res(q))),q[:3]-r[:,2]*20,q[-1]/768*36)
print(np.round(np.c_[D[:,3:],project(q,D[:,:3])],1)[-8:])
for a in [30.41,31.52]:
 print(project(q,np.array([[a+dx,.78+1.94,15.29] for dx in (-2,0,2)])))
