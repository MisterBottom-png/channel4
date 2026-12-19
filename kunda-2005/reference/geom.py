import os,struct,json,math,io,random
import numpy as np
from pathlib import Path
from PIL import Image,ImageDraw,ImageFont
from collections import defaultdict
from scipy.ndimage import gaussian_filter
from functools import lru_cache
import cv2
from math import sin,cos,pi,sqrt
work=Path('work')
out=Path('out')
random.seed(494);rng=np.random.default_rng(954)
rand=random.uniform; pick=random.choice
def noise(n,m,w,h=None):
 h=h if h is not None else w
 arr=rng.standard_normal((int(h),int(w))).astype('f')
 a=cv2.resize(arr,(m,n),interpolation=cv2.INTER_CUBIC)
 return a
tex={}
def texture(name,ar,qual=89):
 buf=io.BytesIO()
 if isinstance(ar,Image.Image):img=ar
 else:img=Image.fromarray(np.uint8(np.clip(ar,0,255)))
 img.convert('RGB').save(buf,format="JPEG",quality=qual,subsampling=0)
 tex[name]=buf.getvalue()
def textures():
 n=512
 y,x=np.mgrid[0:1:512j,0:1:512j]
 for name,base,scale in [('Plaster',238,1),('Aggregate',218,1.35),('Felt',221,.72),('Metal',239,.62),('Ceramic',238,1.12),('Glass',222,1.)]:
  v=noise(n,n,5)*4+noise(n,n,18)*4+noise(n,n,52)*3+noise(n,n,190)*5+noise(n,n,512)*8
  if name=='Aggregate':
   v+=noise(n,n,50)*5+noise(n,n,17)*6-18*np.maximum(0,(noise(n,n,55)+.51*noise(n,n,10)-.94))
  if name=='Felt':
   v-=(np.mod(x*5,1)<.021)*37+(np.mod(y*2,1)<.012)*31
  if name in ['Plaster','Ceramic']:
   streak=np.maximum(0,(noise(n,n,54,3)*.65+noise(n,n,14,4)*.5+noise(n,n,120,4)*.26))
   v-=streak*(51*np.exp(-y*6)+22*np.exp((y-1)*8)+4)
   v-=np.exp(-y*29)*14+np.exp((y-1)*33)*12
  if name=='Ceramic':
   v-=np.mod(15*x,1).__lt__(.038)*11+np.mod(10*y,1).__lt__(.03)*13
  if name=='Glass':
   v=10+np.sin(x*92)*3+noise(n,n,32,1)*7-48*y+noise(n,n,4,5)*5
  ar=(base+v*scale)[:,:,None]*np.array([1.,1.,.992])
  texture(name,ar,85)
 for t,label in [('Name','MÄE'),('No','20'),('Flats','1 – 15')]:
  w,h=(520,240) if t!='No' else (352,272)
  im=Image.new('RGB',(w,h),'#f8f6e8');d=ImageDraw.Draw(im)
  fnt=ImageFont.truetype(os.getenv('MAE20_FONT','/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf'),int(h*(.88 if t=='No' else .65)))
  d.rounded_rectangle((5,5,w-6,h-6),24,outline='#404852',width=4)
  d.text((w/2,h*.48),label,font=fnt,anchor='mm',fill='#182535')
  texture(t,im,96)
textures()
@lru_cache(None)
def rgb(code):
 if isinstance(code,str):
  code=code.strip('#')
  return tuple(int(code[i:i+2],16) for i in [0,2,4])
 return code
def tint(color,v):return tuple(min(255,max(0,int(t*v))) for t in rgb(color))
data=defaultdict(lambda:[[],[],[],[]])
group='Building'
def setg(s):
 global group
 group=s
uv=((0,1),(1,1),(1,0),(0,0))
def face(ps,col,mat='Solid',uvs=uv):
 a,b,c,d=data[(group,mat)];j=len(a);n=len(ps)
 a.extend(ps);b.extend([rgb(col)]*n);c.extend(uvs[:n]);d.extend((j,j+1,j+2))
 if n==4:d.extend((j,j+2,j+3))
def quad(a,b,c,d,col,mat='Solid',uvs=uv):face([a,b,c,d],col,mat,uvs)
def box(x,y,z,w,h,d,col,mat='Solid',omit='',scale=0):
 X=x+w/2;x-=w/2;Y=y+h/2;y-=h/2;Z=z+d/2;z-=d/2
 def uvs(a,b):return ((0,b/scale),(a/scale,b/scale),(a/scale,0),(0,0)) if scale else uv
 if 'f' not in omit:quad((x,y,Z),(X,y,Z),(X,Y,Z),(x,Y,Z),col,mat,uvs(w,h))
 if 'b' not in omit:quad((X,y,z),(x,y,z),(x,Y,z),(X,Y,z),col,mat,uvs(w,h))
 if 'l' not in omit:quad((x,y,z),(x,y,Z),(x,Y,Z),(x,Y,z),col,mat,uvs(d,h))
 if 'r' not in omit:quad((X,y,Z),(X,y,z),(X,Y,z),(X,Y,Z),col,mat,uvs(d,h))
 if 't' not in omit:quad((x,Y,Z),(X,Y,Z),(X,Y,z),(x,Y,z),col,mat,uvs(w,d))
 if 'd' not in omit:quad((x,y,z),(X,y,z),(X,y,Z),(x,y,Z),col,mat,uvs(w,d))
def tube(a,b,r,col,n=7,rend=None,mat='Solid',cap=True):
 a=np.array(a);b=np.array(b);ax=b-a;ax/=np.linalg.norm(ax)
 e=np.cross(ax,[1,0,0] if abs(ax[0])<.9 else [0,0,1]);e/=np.linalg.norm(e);f=np.cross(ax,e)
 pts=[cos(j*2*pi/n)*e+sin(j*2*pi/n)*f for j in range(n)]
 lo=[a+v*r for v in pts];hi=[b+v*(r if rend==None else rend) for v in pts]
 for j in range(n):
  quad(lo[j-1],lo[j],hi[j],hi[j-1],col,mat)
  if cap:
   face([hi[j-1],hi[j],b],col,mat)
   face([lo[j],lo[j-1],a],col,mat)
def save(path,exclusions=[]):
 gl={'asset':{'version':'2.0','generator':'Mäe 20 • Kunda  |  reconstruction in metres','copyright':'Terrain and site derived from Maa- ja Ruumiamet. Photos used for interpretation only.'},'scenes':[{'nodes':[]}],'scene':0,'nodes':[],'meshes':[],'materials':[],'textures':[],'images':[],'bufferViews':[],'accessors':[]}
 bin=bytearray()
 def view(b):
  j=len(gl['bufferViews']);gl['bufferViews'].append({'buffer':0,'byteOffset':len(bin),'byteLength':len(b)});bin.extend(b);bin.extend(b'\x00'*(-len(bin)%4));return j
 def acc(ar,typ,spec,norm=False):
  j=len(gl['accessors']);v={'bufferView':view(ar.tobytes()),'componentType':typ,'count':len(ar),'type':spec}
  if spec=='VEC3' and typ==5126:v.update(min=ar.min(axis=0).tolist(),max=ar.max(axis=0).tolist())
  if norm:v['normalized']=True
  gl['accessors'].append(v);return j
 mats={}
 for mat in sorted(set(k[1] for k in data)):
  p={'metallicFactor':.11 if mat=='Glass' else .025 if mat=='Metal' else 0,'roughnessFactor':.32 if mat=='Glass' else .64 if mat=='Metal' else .91}
  if mat in tex:
   p['baseColorTexture']={'index':len(gl['textures'])}
   gl['textures'].append({'source':len(gl['images'])});gl['images'].append({'bufferView':view(tex[mat]),'name':mat,'mimeType':'image/jpeg'})
  mats[mat]=len(gl['materials']);gl['materials'].append({'name':mat,'pbrMetallicRoughness':p,'doubleSided':mat in ['Leaves','Grass','Bark','Fine']})
 for group in dict.fromkeys(k[0] for k in data):
  if group in exclusions:continue
  prims=[]
  for (k,mat),(a,b,c,d) in data.items():
   if k!=group:continue
   p=np.array(a,dtype='f4');p[:,1]-=49
   colors=np.clip(np.array(b,dtype='f4')/255,0,1)
   lin=np.where(colors<.04045,colors/12.92,((colors+.055)/1.055)**2.4)
   colors=np.rint(np.c_[lin,np.ones(len(lin))]*65535).astype('u2')
   attrs={'POSITION':acc(p,5126,'VEC3'),'COLOR_0':acc(colors,5123,'VEC4',True)}
   if mat in tex:attrs['TEXCOORD_0']=acc(np.array(c,dtype='f4'),5126,'VEC2')
   idx=np.array(d,'u2' if len(a)<65536 else 'u4')
   prims.append({'attributes':attrs,'indices':acc(idx,5123 if idx.itemsize==2 else 5125,'SCALAR'),'material':mats[mat]})
  gl['scenes'][0]['nodes'].append(len(gl['nodes']));gl['nodes'].append({'name':group,'mesh':len(gl['meshes'])})
  gl['meshes'].append({'name':group,'primitives':prims})
 gl['buffers']=[{'byteLength':len(bin)}]
 j=json.dumps(gl,separators=(',',':'),ensure_ascii=False).encode();j+=b' '*(-len(j)%4)
 path.write_bytes(struct.pack('<4sIIII4s',b'glTF',2,28+len(bin)+len(j),len(j),0,b'JSON')[:16]+b'JSON'+j+struct.pack('<I4s',len(bin),b'BIN\x00')+bin)
 print(path,path.stat().st_size,sum(len(v[3])//3 for v in data.values()),'triangles')
