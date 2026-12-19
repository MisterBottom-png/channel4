from land import *
from scipy.spatial import ConvexHull
def car(x,z,col,style,faceDir):
 # oriented early-2000s cars, no badges or plates
 y=ht(x,z)+.034;sgn=faceDir
 def C(a,b,c):return [x+sgn*a,y+b,z+sgn*c]
 def cb(a,b,c,w,h,d,co,mat='Metal'):
  box(x+sgn*a,y+b,z+sgn*c,w,h,d,co,mat)
 def ring(b,c,w,d,h):
  return [C(a,b,c+e) for a,e in [(-w,-d+h),(-w,d-h),(-w+h,d),(w-h,d),(w,d-h),(w,-d+h),(w-h,-d),(-w+h,-d)]]
 def shell(lo,hi,color):
  for j in range(len(hi)):
   quad(lo[j-1],lo[j],hi[j],hi[j-1],color,'Metal')
 def cover(arr,color):
  for i in range(2,len(arr)):face([arr[0],arr[i-1],arr[i]],color,'Metal')
 window='495c65';tyre='2d2b29';bumper='41403e'
 l=[2.19,2.06,2.26][style]
 lo=ring(.24,0,.812,l-.11,.14);belt=ring(.70,0,.852,l,.127);top=ring(.85,0,.816,l-.11,.127)
 shell(lo,belt,col);shell(belt,top,tint(col,1.05));cover(top,col)
 q0=[-1.42,-1.86,-2.05][style];q1=[-1.17,-1.55,-1.86][style];roof=[1.404,1.443,1.495][style]
 low=ring(.85,(q0+1.092)/2,.787,(1.092-q0)/2,.092);high=ring(roof,(q1+.415)/2,.652,(.415-q1)/2,.149)
 shell(low,high,window);cover(high,col)
 for j in [0,1,2,3,4,5,6,7]:
  tube(low[j],high[j],.039 if j not in [0,5] else .054,col,5,cap=False)
  tube(high[j-1],high[j],.031,col,5,cap=False)
 for v in [-1,1]:
  tube(C(v*.795,.861,-.28),C(v*.655,roof,-.36),.047,'373636',5,cap=False)
  if style!=0:tube(C(v*.792,.86,-1.117),C(v*.658,roof,-1.123),.038,col,5,cap=False)
  cb(v*.855,.552,0,.026,.057,l*2-.38,bumper)
  for t in [-.159,-1.093]:cb(v*.85,.732,t,.029,.045,.153,'43403c')
  cb(v*.885,.952,.838,.214,.113,.126,col)
  cb(v*.89,.958,.768,.173,.082,.027,'89949b')
  cb(v*.559,.672,l,.372,.138,.027,'f3e5b6')
  cb(v*.614,.682,-l,.332,.177,.04,'992e19')
  cb(v*.72,.737,-l-.03,.082,.052,.03,'e19129')
  for t in [-1.34,1.34]:
   tube(C(v*.711,.292,t),C(v*.896,.292,t),.305,tyre,14)
   tube(C(v*.896,.292,t),C(v*.912,.292,t),.202,'9b9c9b',12)
   tube(C(v*.911,.292,t),C(v*.927,.292,t),.095,'565650',8)
  cb(0,.438,v*l,1.529,.139,.109,bumper)
  cb(0,.453,v*(l+.063),.461,.113,.012,'eee9d9')
 cb(0,.694,l,.632,.149,.032,tyre)
 for j in range(3):cb(0,.648+j*.045,l+.02,.598,.01,.02,'84837c')
 for j in range(3):cb(0,.88,1.24+j*.208,1.463,.029,.22,col)
def fine_tree(x,z,h,r,seed):
 y=ht(x,z)-.09;a=np.array([x,y,z]);rg=np.random.default_rng(759+seed)
 sunken=seed in [3,13];bend=.15 if seed!=1 else .85
 trunk=np.array([[0,0,0],[.015,.19*h,.24*bend],[.04,.34*h,.65*bend],[.03,.53*h,.96*bend],[0,.8*h,1.07*bend]])+a
 for k in range(4):
  tube(trunk[k],trunk[k+1],h*[.015,.014,.013,.008][k],'645445',8,mat='Bark',rend=h*[.014,.013,.008,.003][k])
 for j in range(21):
  angle=j*2.399963+seed
  t=(j+.06)/21;b=.29 if sunken else .515
  rise=h*(b+(.95-b)*t);rad=r*(1-t**2)**.64*rg.uniform(.42,.89)
  tip=a+np.array([cos(angle)*rad,rise,bend+sin(angle)*rad])
  root=trunk[1 if sunken and t<.4 else (2 if t<.61 else 3)]
  elbow=root*.368+tip*.632-[0,h*.066,0]
  tube(root,elbow,h*.0061,'6f5c48',6,rend=.013,mat='Bark')
  tube(elbow,tip,.014,'695643',5,rend=.006,mat='Bark')
  for l in range(3):
   v=tip+rg.uniform(-1,1,3)*r*.225;rr=r*rg.uniform(.178,.312)
   tube(elbow,v,.009,'6d5f4b',4,rend=.004,mat='Bark')
   dirs=rg.normal(0,1,(27,3));dirs/=np.linalg.norm(dirs,axis=1)[:,None]
   pts=v+dirs*rr*[.83,.98,.79]*rg.uniform(.49,.96,(len(dirs),1))
   base=['516935','688039','809040','6e8434','536a2e','5e772c'][rg.integers(6)]
   shade=.75+.21*t
   mesh=ConvexHull(pts)
   for tri in mesh.simplices:face(pts[tri],tint(base,rg.uniform(.75,.99)*shade),'Leaves',((0,0),(1,0),(.5,1)))
   count=59;norm=rg.normal(0,1,(count,3));norm/=np.linalg.norm(norm,axis=1)[:,None]
   for o in norm:
    center=v+o*rr*rg.uniform(.60,1.15)*[1.04,1.04,.97]
    dx=rg.normal(0,.054,3);dz=rg.normal(0,.045,3)
    mid=tint(base,shade*rg.uniform(1,1.55))
    face([center-dx,center+dz,center+dx,center-dz],mid,'Fine')
def tree(x,z,height,r,seed):
 if seed in [0,1,3,13]:return fine_tree(x,z,height,r,seed)
 y=ht(x,z)-.1
 base=pick(['546930','546d33','5b7533','6d8035','5c773b','64763b'])
 bark=pick(['71604a','574a39','6f6755','7d755f'])
 a=np.array([x,y,z]);lean=.46 if seed==1 else 0.02
 b=a+np.array([.14,height*.725,lean])
 tube(a,b,height*.018,bark,8,rend=.035,mat='Bark')
 for j in range(14):
  theta=j*2.399963+seed
  rad=r*rand(.52,.9)*(1-.55*(j/13)**3)
  dx=cos(theta)*rad;dz=sin(theta)*rad
  dy=height*(.45+.444*j/13.)
  root=a+np.array([.076,dy*.635,.03+lean*dy*.87/height]);mid=a+np.array([dx*.682,dy*.836,dz*.64+lean*.9]);tip=a+np.array([dx,dy,dz+lean])
  tube(root,mid,height*.0089,bark,5,rend=.035,mat='Bark',cap=False)
  tube(mid,tip,height*.0055,bark,5,rend=.019,mat='Bark',cap=False)
  for k in range(2):
   rr=r*rand(.33,.595); ctr=tip+rng.normal(0,.20,3)*rr
   dirs=rng.normal(size=(27,3));dirs/=np.linalg.norm(dirs,axis=1)[:,None]
   pts=ctr+dirs*[rr,rr*1.14,rr]*rng.uniform(.8,1.19,(len(dirs),1))
   hull=ConvexHull(pts)
   tone=rand(.8,1.12)
   for tri,normal in zip(hull.simplices,hull.equations):
    f=pts[tri]
    if np.dot(np.cross(f[1]-f[0],f[2]-f[0]),normal[:3])<0:f=f[::-1]
    color=tint(base,rand(.91,1.09)*tone*(.90+normal[1]*.18))
    face(f,color,'Leaves',((0,0),(1,0),(.5,1)))
   for j0 in range(33):
    v=pick(pts)
    d=rng.normal(0,rr*.115,3)
    p1=v+d;p2=v+rng.normal(0,.176*rr,3);p3=v+rng.normal(0,.163*rr,3)
    face([p1,p2,p3],tint(base,rand(.76,1.41)),'Fine')
def extras():
 setg('Cars')
 for x,z,col,k,v in [(-19.1,-18.48,'313c4c',0,1),(-13.55,-18.55,'753c36',1,-1),(-1.85,-18.51,'bf3c2a',1,1),(24.14,-18.44,'58646d',0,-1),(33,-18.21,'a63b2b',0,1),(10.37,17.41,'34445d',1,1),(12.47,17.58,'3e3539',2,-1),(21.22,17.42,'3b444a',0,-1),(25.51,17.52,'dadbcb',1,1)]:
  setg('Cars_rear' if z<0 else 'Cars')
  car(x,z,col,k,v)
 setg('Street_furniture')
 for x,z in [(-14.75,22.62)]:
  y=ht(x,z);s=1 if z<0 else -1
  tube([x,y-.13,z],[x,y+6.92,z],.086,'828379',8,rend=.056)
  tube([x,y-.11,z],[x,y+.83,z],.128,'696a60',9,rend=.113)
  tube([x,y+6.82,z],[x,y+7.13,z+s*1.59],.045,'858780',7)
  box(x,y+7.16,z+s*1.754,.29,.097,.832,'7f817d','Metal')
  box(x,y+7.078,z+s*1.754,.24,.093,.677,'efe6c8','Glass')
 for i in range(3):
  x=-39.77;z=-4.15+1.56*i;y=ht(x,z)
  box(x,y+.608,z,.87,1.093,1.322,pick(['3a7755','3a7657','3b764c']),'Metal')
  box(x,y+1.19,z,.985,.124,1.38,'424f44','Metal')
  for k in [-1,1]:box(x+k*.414,y+.10,z,.144,.204,1.054,'343532')
 setg('Planting')
 ar=137+noise(64,64,16)*38+noise(64,64,55)*23
 texture('Leaves',np.stack([ar]*3,axis=-1)*1.59)
 for j,(x,z,h,r) in enumerate([(-7.12,-23.15,5.6,1.40),(14.96,-22.04,5.25,1.86),(37.36,-26.91,4.05,1.76),(28.52,-23.65,3.92,1.06),(36.55,-25.17,6.81,2.53),(41.47,-22.77,8.52,2.2),(47.63,-25.99,9.21,2.41),(52.7,-21.15,7.37,2.31),(55.17,-29.54,8.763,2.37),(55.44,-17.85,6.89,2.11),(-55.16,-21.22,5.4,1.68),(-53.69,-28.11,7.12,2.36),(3.38,8.475,1.59,.48),(11.04,-9.6,3.24,1.06)]):tree(x,z,h,r,j)
