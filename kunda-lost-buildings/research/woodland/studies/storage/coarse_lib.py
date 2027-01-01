from main import *
def profile(h):
 # Contiguous region below 35% of local depth. Keep the centre for missing signals.
 a=h[24,24];row=col=24;area=np.nan;edge=True
 if a<0:
  lab,_=label(h<.35*a);yy,xx=np.where(lab==lab[24,24]);row=yy.mean();col=xx.mean()
  edge=bool(np.any((xx==0)|(xx==47)|(yy==0)|(yy==47)));area=len(yy)*.25
 w=np.arange(.5,16.)[:,None];az=np.arange(72)*np.pi/36
 p=map_coordinates(h,[row-w*np.cos(az),col+w*np.sin(az)],order=1,mode='nearest')
 bank=float(np.median(p.max(0)))
 r=(p-(p*w).sum()/(w.sum()*72))*np.sqrt(w)
 return r,[-a,area,bank,float(edge),float((a<=-.22) and not edge)]
def profiles(a):
 t=np.array(a);p,z=zip(*(profile(h) for h in t))
 return np.array(p),np.array(z)
def pairs(a,b):
 # Correlation and area-weighted RMSE at best rotation, no footprint or height rescaling.
 u=np.fft.rfft(a,axis=2);v=np.fft.rfft(b,axis=2).conj()
 s=np.sum(a*a,(1,2));t=np.sum(b*b,(1,2))
 ans=[]
 for i,p in enumerate(u):
  m=np.fft.irfft(np.sum(p*v,axis=1),axis=1).max(axis=1)
  ans.append(np.column_stack((m/np.sqrt(s[i]*t),np.sqrt(np.maximum(0,(s[i]+t-2*m)/(128*72))))))
 return np.stack(ans)
def arcs(test):
 t=np.array(test).astype(int);v=np.diff(np.r_[t[-1],t])
 s=np.where(v==1)[0];e=np.where(v==-1)[0]
 if len(s)==0:return [] if not t[0] else [(0,359,360)]
 out=[]
 for st in s:
  en=np.min((e-st)%360)
  out.append((int(st),int((st+en-1)%360),int(en)))
 return out
def summary(t):
 p,st=profile(t)
 d,area,b,_,ok=st
 if not ok:return None
 lab,n=label(t<-.35*d)
 ii,jj=np.where(lab==lab[24,24]);cy,cx=ii.mean(),jj.mean()
 if np.hypot(cx-24,cy-24)>7:return None
 deg=np.arange(360)
 az=np.deg2rad(deg)[None,:]
 radii=np.arange(0,8.05,.125)[:,None]
 ortho=np.arange(-.4,.41,.2)
 runs=[]
 for off in ortho:
  xx=cx+2*(radii*np.sin(az)+off*np.cos(az));yy=cy-2*(radii*np.cos(az)-off*np.sin(az))
  runs.append(map_coordinates(t,[yy,xx],order=1,mode='nearest'))
 pr=np.median(runs,axis=0)
 peak=pr.max(0);slope=(pr[8:]-pr[:-8]).max(0)
 return np.median(peak),np.median(slope),peak,slope,area,d
def metrics(q,h=.5,a=.8):
 ph,sa,pe,sl,ar,d=q
 sector=arcs((pe<ph*h)&(sl<sa*a))
 valid=[p for p in sector if p[-1]>=5]
 dr=wid=0
 if len(valid):
  s,e,wid=max(valid,key=lambda p:p[-1]);dr=(s+(wid-1)/2)%360
 return [ph,sa,ar,d,len(valid),dr,wid]
