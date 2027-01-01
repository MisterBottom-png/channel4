"""Objective small multiples for the Kunda comparison plate. Requires Pillow and DejaVu Sans."""
from compare import *
from PIL import Image,ImageDraw,ImageFont
import os
FONT=Path(os.environ.get('FONT_DIR','/usr/share/fonts/truetype/dejavu'))
navy='#12343c';teal='#00635b';orange='#ad3613';blue='#005392';paper='#fbf8ef'
def text(d,x,y,s,size=30,c=navy,bold=False,anchor='lt'):
 f=ImageFont.truetype(str(FONT/('DejaVuSans'+('-Bold' if bold else '')+'.ttf')),size)
 d.text((x,y),s,font=f,fill=c,anchor=anchor)
 return d.textbbox((x,y),s,font=f,anchor=anchor)
slots=[('A2022','South','A–F'),('N2022','North','N1–N9'),('Skogby','Skogby','Finnish shelters'),('Soviet','Koverhar','Soviet positions'),('EE military','Estonia','Military sites'),('Sikonummi','Sikonummi','Potato storage'),('EE potatoes','Estonia','Potato storage'),('Jarvekula','Järveküla','Large potato pit')]
def render(arr):
 pc=np.array([[-1.45,9,24,49],[-.90,17,75,122],[-.47,33,125,158],[-.20,154,200,201],[-.08,221,233,220],[.025,248,244,218],[.16,236,176,107],[.33,174,70,37],[.61,91,36,23]])
 v=np.stack([np.interp(arr,pc[:,0],p) for p in pc[:,1:].T],2)
 return Image.fromarray(np.uint8(v))
def selection():
 u,flags,detail=make()
 rows=[]
 for k,name,lbl in slots:
  p,v=profiles(u[k]);id0=np.where(v[:,4]==1)[0]
  # minimum median distance to the other samples, same field size and resolution
  dist=pairs(p[id0],p[id0])[:,:,1]
  pos=np.argmin(np.median(dist,axis=1));j=id0[pos]
  if k=='Jarvekula':j=np.argmax(v[:,0])
  sources=[]
  if k in flags:
   for q in np.where(flags[k])[0]:
    f=detail[0][q];sources.append(f['group']+' / '+str(f['site'])+' / row '+str(q))
  elif k in names:
   sources=list('ABCDEF') if k.startswith('A') else ['N%d'%i for i in range(1,10)]
  elif k in sets:
   for group in sets[k]:sources.extend([group+' #'+str(i+1) for i in range(len(u[group]))])
  else:sources=[k+' #'+str(i+1) for i in range(len(u[k]))]
  fields=np.median(v[id0,:3],0) if k!='Jarvekula' else v[j,:3]
  rows.append([k,j,sources[j],len(p),len(id0),*np.round(fields,5)])
  yield k,name,lbl,j,u[k][j],sources[j],len(p),len(id0),fields
 csvout('examples.csv',['group','index','source','n','resolved','depth','area','bank'],rows)
def plate(path):
 w,h=1370,1830
 p=Image.new('RGB',(w,h),paper);d=ImageDraw.Draw(p)
 d.rectangle((0,0,w,168),fill=navy)
 text(d,41,26,'TOOLSE RIVER     /     KUNDA                                  LASER SURVEYS     2008–2024',26,'#98e2ca',True)
 text(d,39,81,'How large are the pits and their banks?',53,'white',True)
 text(d,41,205,'Every view is 24 m across, with the same colours and a 5 m bar.',32)
 text(d,41,255,'Dark blue marks low ground. Orange marks raised ground.',32)
 scale=render(np.linspace(-1,.50,721)[None,:]).resize((721,30))
 p.paste(scale,(290,319))
 text(d,269,322,'−1.0 m',27,navy,True,'rt');text(d,1032,322,'+0.5 m',27,navy,True)
 d.rectangle((769,315,772,356),fill=navy)
 text(d,770,362,'0',22,navy,True,'mt')
 for i,(k,name,lbl,j,z,src,n,m,fields) in enumerate(selection()):
  x=40+i%4*324;y=407+(i//4)*589
  c=teal if i<2 else navy if i<5 else orange
  text(d,x,y,name,33,c,True)
  sub=lbl+'    •    '+src+' shown' if i<2 else lbl
  text(d,x,y+47,sub,24,navy)
  a=render(z).resize((305,305),Image.Resampling.BICUBIC)
  p.paste(a,(x,y+87))
  d.rectangle((x+12,y+364,x+86,y+381),fill=paper);d.rectangle((x+17,y+369,x+81,y+375),fill=navy)
  b1,b2,b3=fields
  text(d,x,y+414,('Measurable  %d of %d'%(m,n)) if i<7 else 'Deeper of 2 pits',23,c,True)
  for nrow,(label0,number) in enumerate([('Depth',f'{b1:.2f} m'),('Area',f'{b2:.1f} m²'),('Bank',f'{b3:.2f} m')]):
   yy=y+461+nrow*34;text(d,x,yy,label0,25);text(d,x+289,yy,number,25,navy,True,'rt')
  if i%4!=3:d.line((x+314,y,x+314,y+554),fill='#bfcac6',width=2)
 d.line((40,1564,1322,1564),fill='#bfcac6',width=2)
 for j,line in enumerate(['The figures give group medians. Järveküla shows the deeper of two pits for comparison.',
                          'I kept enclosed lows at least 0.22 m deep and measured area at 35% of each depth.',
                          'Depth and bank height use filtered relief. They differ from field measurements.',
                          'Storage sites can have individual pits as large as some dugouts.']):
  text(d,40,1591+42*j,line,26,teal if j==3 else navy,j==3)
 text(d,40,1786,'Maa- ja Ruumiamet    /    Maanmittauslaitos via Paituli    /    EELIS    /    Museovirasto',23,teal,True)
 p.save(path,quality=96)
if __name__=='__main__':
 OUT.mkdir(exist_ok=True)
 Path('figures').mkdir(exist_ok=True)
 plate('figures/Kunda-comparison.jpg')
