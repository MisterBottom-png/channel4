"""Recreate Kunda-maps.jpg from the published georeferenced crops."""
from measure import ROOT as R, rows, measure, geometry
from PIL import Image
import numpy as np
sources={int(row['sheet']):row for row in rows('sources.csv')}
relief=R.parent/'113-690/relief'
if not relief.exists():relief=R/'relief'
depth={row['year']:float(row['depth'])for row in rows('sections.csv') if row['id']=='N3' and row['threshold']=='0.2'}
from PIL import ImageDraw, ImageFont
from functools import lru_cache
c=(640680,6597980)
T,P=measure()
L,B=geometry(T,P)
@lru_cache(maxsize=3)
def im(n):return Image.open(R/'geo'/sources[n]['geotiff'])
def pic(n,size,res,center):
 w,h=size
 start=np.array(center)+np.array([-w,h])*res/2
 q=np.linalg.inv(T[n])@np.array([[res,0,start[0]],[0,-res,start[1]],[0,0,1]])
 q[:2,2]-=np.array([int(sources[n]['crop_left']),int(sources[n]['crop_top'])])
 return im(n).transform(size,Image.Transform.AFFINE,q[:2].ravel(),resample=Image.Resampling.BICUBIC).convert('RGB')
@lru_cache(None)
def font(size,b=0):return ImageFont.truetype('/usr/share/fonts/truetype/noto/NotoSans-'+('Bold'if b else 'Regular')+'.ttf',size)
ink='#103536';teal='#14726D';muted='#465f60';red='#b23c28';paper='#f7f5ec'
o=Image.new("RGB",(1520,2200),paper);d=ImageDraw.Draw(o)
def text(x,y,txt,sz,col=ink,b=0,anchor='lt',stroke=0):
 d.text((x,y),txt,font=font(sz,b),fill=col,anchor=anchor,stroke_width=stroke,stroke_fill='white')
def box(x,y,w,h,cl):d.rectangle((x,y,x+w,y+h),fill=cl)
def panel(i,n,title,ref):
 x=56+(i%2)*716;y=286+(i//2)*560;w,h=690,416
 text(x,y,title,30,ink,1)
 text(x,y+43,ref,20,muted)
 y+=87
 if n:
  s=4.5
  tile=pic(n,(w,h),s,c);o.paste(tile,(x,y))
  for k,v in P.items():
   a,b=(v-c)/[s,-s]+[x+w/2,y+h/2]
   col='#035b9d' if k=='N3' else '#d33029'
   rr=8 if k=='N3' else 6
   d.ellipse((a-rr,b-rr,a+rr,b+rr),fill=col,outline='white',width=2)
  for k in ['N3','F']:
   a,b=(P[k]-c)/[s,-s]+[x+w/2,y+h/2]
   col='#035b9d' if k=='N3' else '#ad241c'
   ax,ay=a-67,b+(-18 if k=='N3' else 20)
   d.line([(ax,ay),(a-5,b)],fill='white',width=6);d.line([(ax,ay),(a-5,b)],fill=col,width=3)
   text(ax-6,ay,k,25,col,1,'rm',2)
  box(x+15,y+h-48,138,37,'#fcfbf5')
  text(x+83,y+h-46,'500 м',17,ink,1,'mt')
  d.line((x+28,y+h-20,x+28+500/s,y+h-20),fill=ink,width=5)
 else:
  box(x,y,w,h,'#eae8de')
  for j,yr in enumerate([2019,2021]):
   x0=x+15+j*337
   k=Image.open(relief/f'N3-{yr}.png').convert('RGB')
   o.paste(k.resize((320,320)),(x0,y+14))
   text(x0,y+353,f'{yr}   ·   {depth[str(yr)]:.2f} м'.replace('.',','),25,ink,1)
def main():
 box(0,0,1520,242,ink)
 text(56,39,'ОЯКЮЛА     /     КУНДА                                      АРХИВНЫЕ КАРТЫ     +     ЛАЗЕРНЫЙ РЕЛЬЕФ',24,'#acd9c9',1)
 text(53,91,'Где проходила граница резерва?',65,'#ffffff',1)
 text(57,185,'16 впадин     •     N3 выделена синим     •     на всех картах север вверху, масштаб одинаковый',26,'#e1eae1')
 for i,v in enumerate([(32,'Печатная основа с пометками','Rahvusarhiiv   ·   ERA.R-358.2.32, лист 2   ·   1944'),
   (202,'Разведка побережья','9–12 мая   ·   T314-1018, кадр 202   ·   Arko 133'),
   (85,'Двойная линия района резерва','17 мая   ·   T312-1627, кадр 85'),
   (87,'Артиллерия у Кунда','18 мая   ·   T312-1627, кадр 87'),
   (92,'После смены подразделений','3 июня   ·   T312-1627, кадр 92'),
   (0,'N3   /   Глубина по двум съёмкам','По 28 × 28 м   ·   синий ниже, коричневый выше')]):panel(i,*v)
 box(55,1952,1408,3,teal)
 text(56,1980,'N3 находится в 270–310 м от одинарной линии на трёх картах. До внутреннего края',28,ink,1)
 text(56,2024,'двойной линии 17 мая около 53 м. Отдельные укрытия в этом месте не обозначены.',28,ink,1)
 text(56,2090,'Ошибки привязки карт составляют десятки метров. Размер N3 на листе 1:100 000 — около 0,08 мм.',23,muted)
 text(56,2133,'Источники   ·   NARA, RG 242   /   Rahvusarhiiv   /   Maa- ja Ruumiamet, 2019 и 2021. Листы RH 24-43/106 и /107 не получены.',20,muted)
 o.save(R/'Kunda-maps.jpg',quality=94,subsampling=0)
if __name__=='__main__':main()
