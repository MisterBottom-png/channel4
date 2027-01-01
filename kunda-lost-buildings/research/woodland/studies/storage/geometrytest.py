from traits import *
from scipy.optimize import least_squares
def contour(g,cx,cy,dep,frac=.6):
 rr=np.arange(0,9.801,.04)
 az=np.arange(0,360,3)
 arr=radial(g,rr[:,None],cx,cy,az[None,:])
 j=np.argmax(arr > -frac*dep,axis=0)
 if j.min()<=0:raise ValueError('incomplete contour')
 dz=(arr[j,np.arange(len(j))]-arr[j-1,np.arange(len(j))])
 r=rr[j-1]+.04*(-frac*dep-arr[j-1,np.arange(len(j))])/dz
 return np.stack((cx+np.sin(np.deg2rad(az))*r,cy+np.cos(np.deg2rad(az))*r),axis=-1)
def distance(x,c,p):
 a,b,h,w,ang=x;cc,ss=np.cos(ang),np.sin(ang)
 pt=c-np.array([a,b])
 xx,yy=(pt@np.array([[cc,ss],[-ss,cc]]).T).T
 rr=(abs(xx/h)**p+abs(yy/w)**p)**(1/p)
 return (1-1/rr)*np.hypot(xx,yy)
def bestfit(c,p=2):
 fit=[]
 for a in ([0] if p==2 else np.linspace(0,np.pi/2,4,endpoint=False)):
  x0=[*np.mean(c,axis=0),2.5,2.5,a]
  f=least_squares(distance,x0,args=(c,p),loss='soft_l1',f_scale=.14,bounds=([-6,-6,.4,.4,-np.inf],[3,3,7,7,np.inf]))
  fit.append(f)
 v=min(fit,key=lambda k:k.cost)
 return v.x
