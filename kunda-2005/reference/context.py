"""Soft background massing for the explanatory 0477 render only."""
from geom import *
from pathlib import Path
C=json.load(open('analysis/nearby.json'))
data.clear()
setg('Context')
for k in ['H0257','H0330','H0402','H0417']:
 pts=np.array(C[k]['outline'])[:-1]
 if k=='H0257':pts=pts[[0,1,2,-1]]
 bottom,top,cap=C[k]['z']
 for j,st in enumerate(pts):
  en=pts[(j+1)%len(pts)]
  length=np.linalg.norm(en-st)
  v=(en-st)/length; n=np.array([v[1],-v[0]])
  if np.dot(((st+en)/2-np.mean(pts,axis=0)),n)<0:n=-n
  def panel(u1,u2,lo,hi,col,push=0):
   a=st+v*u1+n*push;b=st+v*u2+n*push
   f=[(a[0],lo,a[1]),(a[0],hi,a[1]),(b[0],hi,b[1]),(b[0],lo,b[1])]
   if np.dot(np.cross(np.subtract(f[1],f[0]),np.subtract(f[2],f[0]))[[0,2]],n)<0:f=f[::-1]
   quad(*f,col)
  panel(0,length,bottom,top,'e7e6dc')
  if length>20:
   for i in range(5):
    low=top-3.10-i*2.83
    panel(.25,length-.25,low,low+1.34,'dcab8f',.08)
    for g in range(25):
     x=(g+.5)*length/25
     panel(x-.686,x+.685,low,low+1.34,pick(['8a9593','9fa6a1','afb1a7']),.15)
     panel(x-.3,x-.227,low,low+1.34,'deded4',.16)
   for g in (3.5,10.5,14.5,21.5):
    x=g*length/25
    panel(x-1.42,x+1.42,bottom,top+.16,'e4ded2',.21)
    for i in range(5):
     low=top-3.10-i*2.83
     panel(x-.51,x+.51,low,low+1.34,'8a9190',.26)
quad((-280,39,-300),(-280,39,80),(180,39,80),(180,39,-300),'778e58')
# a distant tree belt, colour only, used to close the horizon of the matched camera
for j in range(143):
 x=-201+rand(-12,10);z=rand(-217,74)
 tube([x,37.,z],[x,rand(51,57),z],rand(4.,8.),pick(['839171','91a37e','919776','7c926c']),7,rend=1.)
save(work/'context.glb')
