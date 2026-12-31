import sys, json
sys.path.insert(0,'/home/user/channel4/kunda-lost-buildings/tools')
import view
from PIL import Image, ImageDraw, ImageFont
out=sys.argv[1]; e0,n0,e1,n1=(float(v) for v in sys.argv[2:6]); scale=float(sys.argv[6]); layers=sys.argv[7].split(','); amin=float(sys.argv[8])
font=ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf",10)
S='/tmp/claude-0/s/683972018912/scratchpad/'
d=json.load(open(S+'work/c63_bld_matched.json'))
panels=[]
for l in layers:
    p=view.grid(view.window(l,e0,n0,e1,n1,scale),e0,n0,e1,n1,scale,l)
    dr=ImageDraw.Draw(p,"RGBA")
    for i,b in enumerate(d):
        if b.get('state')!='gone' or b['area']<amin: continue
        cx,cy=b['c']
        if not (e0<=cx<=e1 and n0<=cy<=n1): continue
        pts=[((x-e0)*scale,(n1-y)*scale) for x,y in b['poly']]
        dr.line(pts+[pts[0]],fill=(255,0,0,255),width=2)
        dr.text(((cx-e0)*scale+4,(n1-cy)*scale-5),str(i),fill=(255,255,0,255),font=font,stroke_width=2,stroke_fill=(0,0,0,255))
    panels.append(p)
w,h=panels[0].size
sheet=Image.new("RGB",(len(panels)*w+(len(panels)-1)*4,h),(255,255,255))
for i,p in enumerate(panels): sheet.paste(p,(i*(w+4),0))
sheet.save(out,quality=88); print(out,sheet.size)
