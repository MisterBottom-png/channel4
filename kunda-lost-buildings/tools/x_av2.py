"""Area view 2: several layers side by side, today's building outlines drawn on top (cyan = building, orange = ruin/foundation),
optional points (label,E,N[,azimuth]) with an arrow for camera direction.
python3 av2.py OUT.jpg E0 N0 E1 N1 SCALE layers [points.json] [nofp]
"""
import sys, json, math
sys.path.insert(0,'/home/user/channel4/kunda-lost-buildings/tools')
import view
from PIL import Image, ImageDraw, ImageFont
out=sys.argv[1]; e0,n0,e1,n1=(float(v) for v in sys.argv[2:6]); scale=float(sys.argv[6]); layers=sys.argv[7].split(',')
pts=json.load(open(sys.argv[8])) if len(sys.argv)>8 and sys.argv[8]!='-' else []
nofp=len(sys.argv)>9
font=ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf",11)
S='/tmp/claude-0/s/683972018912/scratchpad/'
fp=json.load(open(S+'vec/e_401_hoone_ka.json'))['features']
def rings(g):
    if g['type']=='Polygon': return [g['coordinates'][0]]
    if g['type']=='MultiPolygon': return [p[0] for p in g['coordinates']]
    return []
panels=[]
for l in layers:
    p=view.grid(view.window(l,e0,n0,e1,n1,scale),e0,n0,e1,n1,scale,l)
    d=ImageDraw.Draw(p,"RGBA")
    if not nofp and l not in ('pohi_vr2',):
        for f in fp:
            t=f['properties'].get('tyyp_tekst') or ''
            col=(255,140,0,255) if ('Vare' in t or 'Vundament' in t) else (0,230,255,230)
            for r in rings(f['geometry']):
                xs=[c[0] for c in r]; ys=[c[1] for c in r]
                if max(xs)<e0 or min(xs)>e1 or max(ys)<n0 or min(ys)>n1: continue
                d.line([((x-e0)*scale,(n1-y)*scale) for x,y in r],fill=col,width=1)
    for pt in pts:
        lab,E,N=pt[0],pt[1],pt[2]
        if e0<=E<=e1 and n0<=N<=n1:
            x,y=(E-e0)*scale,(n1-N)*scale
            if len(pt)>3 and pt[3] is not None:
                a=math.radians(pt[3]); L=28
                x2,y2=x+L*math.sin(a),y-L*math.cos(a)
                d.line([x,y,x2,y2],fill=(255,255,0,255),width=2)
                d.ellipse([x-3,y-3,x+3,y+3],fill=(255,255,0,255),outline=(0,0,0,255))
                tc=(255,255,0,255); bg=(0,0,0,170)
            else:
                d.ellipse([x-4,y-4,x+4,y+4],outline=(255,0,255,255),width=2)
                tc=(255,120,255,255); bg=(0,0,0,170)
            d.rectangle([x+5,y-6,x+7+7*len(str(lab)),y+7],fill=bg)
            d.text((x+6,y-6),str(lab),fill=tc,font=font)
    panels.append(p)
cols=len(panels) if len(panels)<=2 else 2
rows=(len(panels)+cols-1)//cols
w,h=panels[0].size
sheet=Image.new("RGB",(cols*w+(cols-1)*4,rows*h+(rows-1)*4),(255,255,255))
for i,p in enumerate(panels): sheet.paste(p,((i%cols)*(w+4),(i//cols)*(h+4)))
sheet.save(out,quality=88); print(out,sheet.size)
