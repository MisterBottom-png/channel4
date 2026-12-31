from grids import read, LinearNDInterpolator
from compare import np, gf, groups
x,y,z=read(20);v,u=np.mgrid[27:-27:-.5,-27:27:.5];rng=np.random.default_rng(42)
for den in [.9,.5]:
 out=[]
 for a,b in groups[20][:6]:
  mask=(abs(x-a)<29)&(abs(y-b)<29)
  xx,yy,zz=x[mask]-a,y[mask]-b,z[mask];rate=den*144/np.sum((abs(xx)<6)&(abs(yy)<6))
  for j in range(12):
   s=rng.random(len(xx))<rate;h=LinearNDInterpolator(np.c_[xx[s],yy[s]],zz[s])(u,v)
   r=gf(h,1)-gf(h,8)
   out.append(-np.min(r[50:59,50:59]))
 print(den,np.nanmedian(out))
