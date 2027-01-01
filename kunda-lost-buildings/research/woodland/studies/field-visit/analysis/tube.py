from gaps import *
from functools import lru_cache
def sample(g,cx,cy,angle,along,across):
 t=np.deg2rad(angle)
 x=cx+along*np.sin(t)+across*np.cos(t);y=cy+along*np.cos(t)-across*np.sin(t)
 return map_coordinates(g,[(14-y)*10,(14+x)*10],order=1,mode='nearest')
def testbar(k,yr,angle=None):
 g,_,_,_,_,dep=floor(k,yr)
 *_,cx,cy,_=floor(k,4040-yr)
 if angle is None:
  h,a,*_=rays(k,yr);angle=np.argmin(h)
 arr=np.arange(-9,9.05,.1)
 lateral=np.arange(-3,3.01,.1)
 pr=sample(g,cx,cy,angle,arr[:,None],lateral[None,:])
 center=np.median(pr[:,26:35],axis=1);left=np.median(pr[:,6:16],axis=1);right=np.median(pr[:,45:55],axis=1)
 ix=((left+right)*.5-center)
 top=np.where((arr>4.5)&(arr<7.5))[0]
 at=top[np.argmax(np.minimum(left,right)[top]-center[top])]
 return arr,center,left,right,at,pr
if __name__=="__main__":
 for k in ids:
  for yr in [2019,2021]:
   h,a,*_=rays(k,yr);dirs=arcs((h<.25)&(a<35))
   st,end,length=max(dirs,key=lambda d:d[2]);dr=round((st+end)/2)
   arr,center,left,right,j,_=testbar(k,yr,dr)
   print(k,yr,dr,'@%.1f: L/C/R %+.2f,%+.2f,%+.2f'%(arr[j],left[j],center[j],right[j]),'path every m',*('%+.2f'%v for v in center[90::10]))
