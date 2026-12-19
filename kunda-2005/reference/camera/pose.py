from scipy.optimize import least_squares
from scipy.spatial.transform import Rotation
import numpy as np
from math import *
pts=[]
def add(x,y,z,X,Y):pts.append([x,y-49,z,X,Y])
for x,X,Y in [(-38.2,9,281),(-21.28,80,251),(-18.24,102,244),(-6.08,171,219),(6.08,283,178),(18.24,454,119),(21.28,498,97),(27.36,625,52)]:add(x,66.23,6.18,X,Y)
for k,X,Y in [(12,850,405),(11,765,410),(10,685,412),(8,555,420),(7,495,425),(6,449,427),(0,217,439),(-6,103,443)]:
 add(k*3.04,53.42,6.46 if k in [12,7,6,-6] else 6.17,X,Y)
for k,X,Y in [(12,845,21),(11,765,44),(10,687,73),(9,624,94),(8,564,114),(7,500,130),(6,450,150),(0,223,227)]:
 add(k*3.04,64.78,6.17,X,Y)
for x,X,Y in [(-27.36,32,440),(-6.08,162,435),(6.08,269,429),(27.36,596,417)]:
 add(x,53.52,7.665,X,Y)
add(27.36,50.296,6.23,617,512)
add(27.36,50.296,7.93,590,513)
add(38.18,50.62,6.18,911,507)
add(38.18,64.78,6.18,901,10)
add(36.48,51.10,6.59,850,506)
add(21.28,51.10,6.59,490,491)
add(18.24,51.10,6.59,434,489)
data=np.array(pts)
def project(q,p):
 c=q[:3];r=Rotation.from_euler('YXZ',q[3:6],degrees=True).as_matrix()
 v=(p-c)@r
 return -v[:,:2]/v[:,2:]*[q[6],-q[6]]+[460.5,307]
def residuals(q):
 return (project(q,data[:,:3])-data[:,3:]).ravel()
res=least_squares(residuals,[42,2.4,22,47,10,0,700],loss='soft_l1',f_scale=3.)
q=res.x
def unproject(X,Y,y):
 r=Rotation.from_euler('YXZ',q[3:6],degrees=True).as_matrix()
 d=r@np.array([(X-460.5)/q[6],(307-Y)/q[6],-1])
 return q[:3]+d*((y-q[1])/d[1])
if __name__=='__main__':
 print(q,np.mean(abs(res.fun)))
 print(np.round(np.c_[data[:,[0,1]],data[:,3:],project(q,data[:,:3])],1)[-14:])
 for X,Y in [(541,535),(498,536),(439,535),(364,532),(111,509),(311,542),(557,527)]: print(X,np.round(unproject(X,Y,.78),2))
 print('model picks',project(q,np.array([[25,.79,15.7],[23,.79,16.91],[21,.79,16.91],[25,2.9,15.7]])).round(2))
