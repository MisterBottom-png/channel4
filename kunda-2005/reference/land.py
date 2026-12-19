from entry import *
from scipy.interpolate import RegularGridInterpolator
p=np.load(work/'site.npz')
xx=p['xx'];zz=p['zz'];H=p['H']
def ht(x,z):
 i=max(0,min(289,int((x+58)/.4)));j=max(0,min(139,int((z+33)/.4)))
 a=(x+58)/.4-i;b=(z+33)/.4-j
 return (H[j,i]*(1-a)+H[j,i+1]*a)*(1-b)+(H[j+1,i]*(1-a)+H[j+1,i+1]*a)*b
px=21;w=116*px;h=56*px
surface=np.zeros((h,w),np.uint8)
def P(x,z):return (int((58+x)*px),int((33+z)*px))
def poly(pts,c=1):cv2.fillPoly(surface,[np.array([P(*pt) for pt in pts],np.int32)],c)
def rect(x,z,X,Z,c=1):poly([(x,z),(X,z),(X,Z),(x,Z)],c)
def sty(x,z):return surface[min(h-1,max(0,P(x,z)[1])),min(w-1,max(0,P(x,z)[0]))]
def ground():
 setg('Terrain')
 # roads, paths, park bays reconstructed from 2005 imagery and 2006 linework
 poly([(-43.8,-39),(-37,-39),(-41.1,-21),(-40.7,-18),(-38.3,-17),(-35.5,-17.2),(-32,-21.45),(31.6,-21.4),(33.5,-20.4),(35.2,-17.2),(48,-17.1),(51,-15.9),(52,-14.5),(52.2,24),(46.5,24),(46.4,-5.7),(45,-6.6),(41,-6.7),(39.9,-8.6),(36,-10.65),(-38.7,-10.52),(-41.7,-9.6),(-42.45,-7.3),(-42.76,25),(-49,25),(-48.7,-13.6),(-47.5,-17)])
 poly([(-50.5,-35),(-48.5,-35),(-52.3,-17),(-52.55,25),(-54.9,25),(-54.5,-15)],2)
 poly([(-61,-9),(-60,-14.4),(-47,-19),(-44.4,-13.5)],1)
 poly([(-58,13),(-46,10.48),(-46,13),(-58,15.2)],2)
 rect(-42.96,10.77,58,14.01,2)
 rect(8.42,12.41,35.63,23.1,1);rect(-9,20.47,12.5,23.1,2)
 rect(-34.3,22.26,-9,24,2);rect(6.7,17.92,10,24,2)
 rect(-40.22,-7.17,40.31,7.23,3)
 rect(-41.35,-5.97,-38.92,6.99,2);rect(38.85,-7,40.42,7.74,2)
 rect(-41.1,-12,-39.09,-5,2)
 for t in entries:
  rect(t-1.42,6.37,t+1.42,11.02,2)
  a=t-np.sign(t)*.667;rect(a-1.05,-10.8,a+1.05,-7.01,2)
 # The northeast corner of the courtyard bay becomes grass in front of the east frame.
 rect(28.62,14.01,35.65,19.58,0)
 # Foot wear under the two frames
 for X,Z in [(-25.28,18.115),(31.52,15.29)]:
  cv2.ellipse(surface,P(X,Z),(int(2.35*px),int(.77*px)),0,0,360,5,-1)
 for X,Z in [(21.03,-29.035),(22.65,-28.895),(20.79,-26.25),(22.41,-26.11)]:
  cv2.ellipse(surface,P(X,Z),(4,3),0,0,360,5,-1)
 # worn walking desire lines
 for a,b in [((-8.5,-18),(-17.7,-33)),((-53,11),(-54,-30)),((43,-16),(50,-25))]:
  cv2.line(surface,P(*a),P(*b),4,10)
 dx=np.arange(w,dtype='f')/px-58;dz=np.arange(h,dtype='f')[:,None]/px-33
 # tile the noise continuously in site coordinates
 shade=noise(h,w,18,8)*6+noise(h,w,54,24)*5+noise(h,w,140,80)*5+noise(h,w,605,275)*4+noise(h,w,w,h)*13
 patch=noise(h,w,21,11)*.4+noise(h,w,70,30)*.21+noise(h,w,230,130)*.24
 worn=cv2.distanceTransform((surface==0).astype('uint8'),cv2.DIST_L2,3)/px
 carves=np.clip(.53-1.6*worn+patch*.47,0,1)
 lawn=np.array([103,126,69],dtype='f')+shade[:,:,None]+patch[:,:,None]*[13,10,2]+carves[:,:,None]*[70,36,23]
 road=np.array([125,123,116],dtype='f')+shade[:,:,None]*.88+8*patch[:,:,None]
 for zz0 in [-15.6,-13.9]:
  road-=np.maximum(.0,1.0-abs(dz-zz0+np.sin(dx*.16)*.205)/.65)[:,:,None]*8.
 walk=np.array([167,161,146],dtype='f')+shade[:,:,None]*.83+patch[:,:,None]*4
 paths=np.where((surface==1)[:,:,None],road,walk)
 edge=np.clip(cv2.distanceTransform((surface>0).astype('uint8'),cv2.DIST_L2,3)/px*7,0,1)
 paths*=.86+edge[:,:,None]*.14
 sm=cv2.GaussianBlur((surface>0).astype('f'),(5,5),.85)[:,:,None]
 im=(lawn*(1-sm)+paths*sm).astype('f')
 # The rear parking strip received its asphalt in October 2005, after the target date.
 band=(dz<-16.42+patch*.085)&(dz>-21.55)&(np.abs(dx)<34)&(surface==1)
 aggregate=(np.array([164,159,146])+shade[:,:,None]*1.47+noise(h,w,1250,605)[:,:,None]*12).astype('f')
 im[band]=aggregate[band]
 tracks=np.clip(.47+patch*.8+shade*.008,0,1)
 bare=np.array([158,145,111])+shade[:,:,None]+patch[:,:,None]*8
 dry=tracks[:,:,None]*bare+(1-tracks[:,:,None])*lawn
 im[surface==5]=dry[surface==5]
 # fine asphalt cracks
 for i in range(330):
  x=rand(-55,53);z=rand(-23,23)
  if z<-16 or sty(x,z) not in [1,2,3]: continue
  angle=rand(0,6.28)
  for j in range(random.randint(4,17)):
   a=x;b=z;angle+=rand(-.64,.64);x+=sin(angle)*rand(.12,.42);z+=cos(angle)*rand(.12,.42)
   if sty(x,z) not in [1,2,3]:break
   cv2.line(im,P(a,b),P(x,z),(96,92,82),1)
 # ambient shading
 near=np.sqrt(np.maximum(0,np.abs(dx)-38.22)**2+np.maximum(0,np.abs(dz)-6.143)**2)
 im*=1-.45*np.exp(-near[:,:,None]*2.47)
 for x,z,w0,d0 in [(t,s*6.86,1.3,1.) for t in entries for s in (-1,1)]+[(t-np.sign(t)*.66,-8.3,.73,.85) for t in entries]+[(t,8.2,1.13,.37) for t in entries]:
  x0,z0=P(x-3,z-3);x1,z1=P(x+3,z+3)
  r=np.sqrt(np.maximum(0,np.abs(dx[x0:x1]-x)-w0)**2+np.maximum(0,np.abs(dz[z0:z1]-z)-d0)**2)
  im[z0:z1,x0:x1]*=1-.43*np.exp(-r[:,:,None]*3.1)
 texture('Ground',im,91)
 (work/'ground.jpg').write_bytes(tex['Ground'])
 a,b,c,d=data[('Terrain','Ground')]
 # retain 40 cm samples, indexed mesh
 X,Z=np.meshgrid(xx,zz)
 a.extend(np.c_[X.ravel(),H.ravel(),Z.ravel()])
 b.extend([(255,255,255)]*len(a));c.extend(np.c_[((X.ravel()+58)/116),((Z.ravel()+33)/56)])
 j=np.arange(len(a)).reshape(H.shape)[:-1,:-1].ravel();o=len(xx)
 d.extend(np.c_[j,j+o,j+1,j+1,j+o,j+o+1].ravel())
 # pale sectional band on edges
 setg('Cut_earth')
 base=43.13
 for ii in [list(zip(xx,H[-1,:],zz[-1]+xx*0)),list(zip(xx[::-1],H[0,::-1],zz[0]+xx*0)),list(zip(xx[0]+zz*0,H[:,0],zz)),list(zip(xx[-1]+zz*0,H[::-1,-1],zz[::-1]))]:
  for j in range(1,len(ii)):
   (x,y,z),(X,Y,Z)=ii[j-1:j+1]
   quad((x,y-.158,z),(X,Y-.158,Z),(X,Y,Z),(x,y,z),'746e54')
   quad((x,base,z),(X,base,Z),(X,Y-.158,Z),(x,y-.158,z),'a28a70','Aggregate',((j*.1,1),(j*.1+.1,1),(j*.1+.1,0),(j*.1,0)))
 box(0,base-.096,-5,116.03,.21,56.03,'51493e')
def curb(x,z,X,Z,width=.139,high=.106):
 length=math.hypot(X-x,Z-z);n=int(length/.91+.5)
 if n==0:return
 for k in range(n):
  xx=x+(X-x)*(k+.5)/n;zz=z+(Z-z)*(k+.5)/n
  y=ht(xx,zz)
  w,d=(width,length/n-.016) if x==X else (length/n-.016,width)
  box(xx,y-.029,zz,w,high*1.95,d,tint('bcb5a2',rand(.87,1.05)),'Aggregate','d')
def site_details():
 setg('Paths_and_kerbs')
 for i in range(5):
  x0=([-40.1]+[t+1.46 for t in entries])[i];x1=([t-1.46 for t in entries]+[40.2])[i]
  curb(x0,10.789,x1,10.789)
  curb(x0,7.214,x1,7.214,.073,.064)
 for t in entries:
  for q in (-1,1):curb(t+q*1.46,7.21,t+q*1.46,10.8)
 curb(-42,14.02,8.43,14.02);curb(35.65,14.02,46.32,14.02)
 curb(8.43,14.02,8.43,20.47);curb(35.65,19.58,35.65,23);curb(28.62,14.02,28.62,19.58);curb(28.62,19.58,35.65,19.58);curb(28.62,14.02,35.65,14.02)
 curb(-31.52,-21.42,31.29,-21.42,.15,.082)
 curb(-42.7,-7.32,-42.7,10.73)
 curb(46.43,-5.59,46.43,10.73)
 for t in entries:
  a=t-np.sign(t)*.668
  for s in (1,-1):curb(a+s*1.08,-10.42,a+s*1.08,-7.28,.116,.087)
 for x,z in [(-16,-11.59),(-46,1.57),(1,12.5),(13,17.3),(48,1)]:
  y=ht(x,z)
  tube([x,y-.065,z],[x,y+.037,z],.333,'595548',16)
  tube([x,y+.022,z],[x,y+.042,z],.292,'726b5e',16)
  for v in range(-2,3):box(x+v*.083,y+.045,z,.018,.009,.40,'504c44')
def tuft():
 setg('Meadow')
 for j in range(23500):
  x=rand(-57.8,57.8);z=rand(-32.8,22.8)
  if sty(x,z)!=0:continue
  if abs(x)<38 and abs(z)<6.2: continue
  y=ht(x,z)-.018
  h=rand(.055,.175) if z>-21.4 else rand(.10,.30)
  c=pick(['7b9247','92a758','768e40','5b7533','a4a05d','6a853a'])
  dx=rand(-.045,.045);dz=rand(-.045,.045)
  for v in [-1,1]:
   face([(x-.026,y,z-v*.021),(x+.026,y,z+v*.021),(x+dx+v*.04,y+h,z+dz)],c,'Grass')
  if j%19==0:
   face([(x+dx-.06,y+h,z+dz),(x+dx,y+h+.035,z+dz+.041),(x+dx+.02,y+h,z+dz-.026)],pick(['e2be69','e6d79e']),'Grass')
