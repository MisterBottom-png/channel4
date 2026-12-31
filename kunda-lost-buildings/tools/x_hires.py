"""Fetch a window from WMS at fine resolution and draw grid + points. python3 hires.py OUT service layer E0 N0 E1 N1 res [points.json]"""
import sys, json, math
sys.path.insert(0,'/home/user/channel4/kunda-lost-buildings/tools')
import wms
from PIL import Image, ImageDraw, ImageFont
out,svc,layer=sys.argv[1:4]; e0,n0,e1,n1=(float(v) for v in sys.argv[4:8]); res=float(sys.argv[8])
pts=json.load(open(sys.argv[9])) if len(sys.argv)>9 else []
im=wms.fetch(svc,layer,(e0,n0,e1,n1),res,"jpeg").convert("RGB")
sc=1/res
d=ImageDraw.Draw(im,"RGBA")
font=ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf",12)
e=(int(e0)//50+1)*50
while e<e1:
    x=(e-e0)*sc; d.line([(x,0),(x,im.height)],fill=(255,0,0,90 if e%100 else 150),width=1)
    if e%100==0: d.text((x+2,2),str(int(e))[-4:],fill=(255,0,0,255),font=font)
    e+=50
n=(int(n0)//50+1)*50
while n<n1:
    y=(n1-n)*sc; d.line([(0,y),(im.width,y)],fill=(255,0,0,90 if n%100 else 150),width=1)
    if n%100==0: d.text((2,y+2),str(int(n))[-4:],fill=(255,0,0,255),font=font)
    n+=50
for pt in pts:
    lab,E,N=pt[0],pt[1],pt[2]
    if e0<=E<=e1 and n0<=N<=n1:
        x,y=(E-e0)*sc,(n1-N)*sc
        if len(pt)>3 and pt[3] is not None:
            a=math.radians(pt[3]); L=30
            d.line([x,y,x+L*math.sin(a),y-L*math.cos(a)],fill=(255,255,0,255),width=2)
            d.ellipse([x-3,y-3,x+3,y+3],fill=(255,255,0,255),outline=(0,0,0,255)); tc=(255,255,0,255)
        else:
            d.ellipse([x-4,y-4,x+4,y+4],outline=(255,0,255,255),width=2); tc=(255,120,255,255)
        d.rectangle([x+5,y-6,x+7+7*len(str(lab)),y+7],fill=(0,0,0,170)); d.text((x+6,y-6),str(lab),fill=tc,font=font)
im.save(out,quality=88); print(out,im.size)
