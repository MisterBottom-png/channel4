"""List Fotoladu oblique frames whose map point lies near an L-EST97 point and build a contact sheet.
Usage: python frames.py E N RADIUS_M out.jpg [YEAR ...]   (years filter, default all; max 24 frames, nearest first, earliest years first)
Each tile is labelled with the photo id and date. Map point is only roughly the scene centre."""
import sys, json, io, math, requests
from pyproj import Transformer
from PIL import Image, ImageDraw
def near(e,n,rad,years=None):
    d=json.load(open(__file__.rsplit('/',2)[0]+'/fotoladu/index.json'))
    t=Transformer.from_crs(4326,3301,always_xy=True); out=[]
    for f in d['features']:
        p=f['properties']; x,y=t.transform(*f['geometry']['coordinates'])
        r=math.hypot(x-e,y-n)
        if r<=rad and (not years or p['date'][:4] in years): out.append((p['date'][:4],round(r),p,round(x-e),round(y-n)))
    return sorted(out,key=lambda a:(a[0],a[1]))
def sheet(rows,out,cols=4,w=640):
    s=requests.Session(); s.headers['Referer']='https://fotoladu.maaruum.ee/'; ims=[]
    for y,r,p,dx,dy in rows:
        u=f"https://fotoladu.maaruum.ee/data/{p['dir']}/hd/{p['file']}"
        try: im=Image.open(io.BytesIO(s.get(u,timeout=60).content)).convert('RGB')
        except Exception as ex: print('fail',p['id'],ex); continue
        im=im.resize((w,int(w*im.height/im.width))); ImageDraw.Draw(im).rectangle((0,0,330,16),fill='black')
        ImageDraw.Draw(im).text((3,2),f"{p['id']} {p['date']} {r}m dx{dx} dy{dy}",fill='yellow'); ims.append(im)
    if not ims: return
    h=max(i.height for i in ims); S=Image.new('RGB',(cols*w,h*math.ceil(len(ims)/cols)))
    for k,i in enumerate(ims): S.paste(i,((k%cols)*w,(k//cols)*h))
    S.save(out,quality=85)
if __name__=='__main__':
    a=sys.argv[1:]; rows=near(float(a[0]),float(a[1]),float(a[2]),set(a[4:]) or None)
    for y,r,p,dx,dy in rows: print(p['id'],p['date'],p['dir'],p['file'],r,dx,dy)
    sheet(rows[:24],a[3])
