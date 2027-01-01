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
def shape():
 zs=dict(np.load('grid.npz')); pt=dict(np.load('samples.npz')); results=[]
 for k in cases:
  g=gf(zs[k],2);p=pt[k]
  if footprint(g) is None:continue
  t=desc(g);xy=[t['dx'],t['dy']]
  angle=t['az'];sn,cs=vec(angle)
  dx,dy=(p[:,:2]-xy).T
  along=dx*sn+dy*cs;across=dx*cs-dy*sn
  a,b,h=zs[k+'plane'];dz=p[:,2]-p[:,0]*a-p[:,1]*b-h
  print(k,'directly sampled on low strip ±0.6 @ 4 to 7m',end=' ')
  m=(abs(across)<.6)&(along>=4)&(along<=7)
  print(sum(m),'positions and heights',np.round(np.c_[along[m],dz[m]][:4],2).tolist())
  q=[]
  for frac in [.45,.55,.65,.75]:
   co=contour(g,*xy,t['depth'],frac)
   test=co
   if k.startswith('N'):
    g2=gf(zs['N'+str(4040-int(k[1:]))],2);tt=desc(g2)
    test=contour(g2,tt['dx'],tt['dy'],tt['depth'],frac)
   for expo in [2,4]:
    best=bestfit(co,expo)
    diag=abs(distance(best,test,expo)).mean();q.append(diag)
    results.append(dict(site=k,fraction=frac,p=expo,L=2*max(best[2:4]),W=2*min(best[2:4]),mae=diag,test='other_year' if k.startswith('N') else 'same'))
  print('contour err',np.round(np.reshape(q,(-1,2)).mean(0),3))
 writeout('shape.csv',results)
if __name__=='__main__':shape()
