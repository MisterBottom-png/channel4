from pathlib import Path
from points import pts
import numpy as np
from scipy.interpolate import LinearNDInterpolator
from scipy.ndimage import gaussian_filter,label
from PIL import Image,ImageOps
out=Image.new('RGB',(960,640),'white')
data=[np.load(str(Path(__file__).resolve().parents[1] / 'terrain' / 'wood')+k+'_t.npz') for k in ['18','22']]
v,u=np.mgrid[12:-12:-.2,-12:12:.2]
for j,(ex,ny) in enumerate(pts):
 hs=[]
 for l in data:
  x=l['x']-ex+640000;y=l['y']-ny+6590000
  use=(abs(x)<17)&(abs(y)<17)
  x,y,z=x[use],y[use],l['z'][use]
  s=(np.hypot(x,y)>10)&(np.hypot(x,y)<15)
  p,q,b=np.linalg.lstsq(np.c_[x[s],y[s],np.ones(s.sum())],z[s],rcond=None)[0]
  h=gaussian_filter(LinearNDInterpolator(np.c_[x,y],z-p*x-q*y-b)(u,v),1.6)
  hs.append(h)
  from scipy.ndimage import map_coordinates,gaussian_filter1d
  az=np.arange(360)*np.pi/180
  xx=u[h<-.55];yy=v[h<-.55]
  cx=np.median(xx);cy=np.median(yy)
  rr=np.arange(1,8,.1)[:,None]
  rays=map_coordinates(h,[(12-cy-rr*np.cos(az))*5,(12+cx+rr*np.sin(az))*5],order=1)
  crest=gaussian_filter1d(rays.max(0),7,mode='wrap')
  k=crest.argmin()
  print(chr(65+j),k,np.round([crest[k],np.median(crest),crest.max()],2))
  im=ImageOps.colorize(Image.fromarray(np.uint8(np.clip(130+h*145,0,255))),'#00305a','#b5370c','#f9f8ed',midpoint=130)
  im.resize((420,420)).save(f'pit{j}-{len(hs)}.png')
  a,n=label(h<-.2);m=a==a[60,60]
  print(chr(65+j),round(m.sum()*.04),round(h[m].min(),2),round(np.ptp(u[m]),1),round(np.ptp(v[m]),1))
 h=np.mean(hs,0)
 im=ImageOps.colorize(Image.fromarray(np.uint8(np.clip(130+h*145,0,255))),'#00305a','#b5370c','#f9f8ed',midpoint=130)
 im=im.resize((320,320))
 if j<6:out.paste(im,(j%3*320,j//3*320))
 else: im.save('cutG.png')
out.save('six.png')
