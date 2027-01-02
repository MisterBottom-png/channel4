"""Все 25 ям на советской карте 1:10 000, лист C5927Av3, 1970 год. Слой nltopo_c63_10T Maa- ja Ruumiamet.
Запуск: python scripts/map1970.py. Нужна сеть. Рисунок figures/map1970.jpg, увеличенные окна 60 x 60 м складываются рядом."""
import csv,io
from pathlib import Path
import requests
from PIL import Image,ImageDraw,ImageFont
H=Path(__file__).resolve().parents[1]
P=[(r['id'],float(r['E_m']),float(r['N_m']))for r in csv.DictReader(open(H/'tables/index75.csv',encoding='utf-8-sig'))if r['main']=='1']
assert len(P)==25
def wms(b,w,h):
    r=requests.get('https://kaart.maaamet.ee/wms/ajalooline',params=dict(service='WMS',version='1.1.1',request='GetMap',layers='nltopo_c63_10T',styles='',srs='EPSG:3301',bbox=','.join(map(str,b)),width=w,height=h,format='image/png'),timeout=60)
    r.raise_for_status();return Image.open(io.BytesIO(r.content)).convert('RGB')
x0=min(p[1]for p in P)-120;x1=max(p[1]for p in P)+120;y0=min(p[2]for p in P)-120;y1=max(p[2]for p in P)+120
k=2.5;big=wms((x0,y0,x1,y1),int((x1-x0)*k),int((y1-y0)*k))
try:F=ImageFont.truetype('DejaVuSans.ttf',22)
except OSError:F=ImageFont.load_default()
def px(e,n):return (e-x0)*k,(y1-n)*k
cells=[]
for i,e,n in P:
    x,y=px(e,n);c=big.crop((int(x-75),int(y-75),int(x+75),int(y+75))).resize((300,300),Image.LANCZOS)
    ImageDraw.Draw(c).text((6,4),i,fill=(200,0,0),font=F);cells.append(c)
m=big.copy();d=ImageDraw.Draw(m)
for i,e,n in P:
    x,y=px(e,n);d.ellipse((x-16,y-16,x+16,y+16),outline=(210,0,0),width=3);d.text((x+18,y-12),i,fill=(210,0,0),font=F)
g=Image.new('RGB',(1500,1500),'white')
for j,c in enumerate(cells):g.paste(c,(j%5*300,j//5*300))
s=1500/m.height;m=m.resize((int(m.width*s),1500))
o=Image.new('RGB',(m.width+1520,1500),'white');o.paste(m,(0,0));o.paste(g,(m.width+20,0));o.save(H/'figures/map1970.jpg',quality=88)
print(o.size)
