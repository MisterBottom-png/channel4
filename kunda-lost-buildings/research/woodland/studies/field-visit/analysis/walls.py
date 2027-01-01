from tube import *
from scipy.optimize import least_squares
def contour(k,yr,frac=.6):
 g,_,_,cx,cy,dep=floor(k,yr)
 rr=np.arange(0,8.01,.04)
 az=np.arange(0,360,3)
 arr=sample(g,cx,cy,az[None,:],rr[:,None],0)
 j=np.argmax(arr > -frac*dep,axis=0)
 assert j.min()>0
 dz=(arr[j,np.arange(len(j))]-arr[j-1,np.arange(len(j))])
 r=rr[j-1]+.04*(-frac*dep-arr[j-1,np.arange(len(j))])/dz
 return np.stack((cx+np.sin(np.deg2rad(az))*r,cy+np.cos(np.deg2rad(az))*r),axis=-1)
def distance(x,c,p):
 a,b,h,w,ang=x;cc,ss=np.cos(ang),np.sin(ang)
 pt=c-np.array([a,b])
 xx,yy=(pt@np.array([[cc,ss],[-ss,cc]]).T).T
 rr=(abs(xx/h)**p+abs(yy/w)**p)**(1/p)
 return (1-1/rr)*np.hypot(xx,yy)
def bestfit(k,yr,frac=.6,p=2):
 c=contour(k,yr,frac)
 fit=[]
 for a in ([0] if p==2 else np.linspace(0,np.pi/2,4,endpoint=False)):
  x0=[*np.mean(c,axis=0),2.5,2.5,a]
  f=least_squares(distance,x0,args=(c,p),loss='soft_l1',f_scale=.14,bounds=([-3,-3,1,1,-np.inf],[3,3,7,7,np.inf]))
  fit.append(f)
 v=min(fit,key=lambda k:k.cost)
 return v.x
def run():
 rows=[]
 for k in ids:
  for frac in [.45,.55,.65,.75]:
   out=[]
   for yr in [2019,2021]:
    tb=contour(k,4040-yr,frac)
    vlist=[]
    for p in (2,3,4):
     x=bestfit(k,yr,frac,p)
     score=np.mean(abs(distance(x,tb,p)))
     rows.append([k,yr,4040-yr,frac,p,*x,score])
     vlist.append(round(score,2))
    out.append(vlist)
   print(k,frac,out,flush=True)
 with open('walls.csv','w') as f:
  w=csv.writer(f);w.writerow(['id','fit','test','depth_fraction','p','x','y','a','b','angle','mae_m']);w.writerows(rows)
if __name__=='__main__':run()
