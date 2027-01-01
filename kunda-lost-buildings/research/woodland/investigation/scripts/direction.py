"""Compare the low ends with the nearest mapped tracks. Bearings use grid north.
The cut-off angles and the road comparison are exploratory, not a significance test.
Run in the study directory with output in results/ and figures/.
"""
from examples import *
import json,itertools
from shapely.geometry import Point,shape
from shapely.ops import nearest_points
from PIL import ImageOps
def delta(a,b):return abs((a-b+180)%360-180)
def az(dx,dy):return np.degrees(np.arctan2(dx,dy))%360
def obj():
 data=json.loads((D/'paths.geojson').read_text())
 return {r['properties']['etak_id']:shape(r['geometry']) for r in data['features']}
def getr(name):
 with open(OUT/name) as f:return list(csv.DictReader(f))
def records(yr):
 coords={r['id']:(float(r['east']),float(r['north']))for r in readf('slot-sites.csv') if r['year']==str(yr)}
 coords.update({r['id']:(float(r['easting']),float(r['northing'])) for r in readf('centres.csv')})
 lines=obj()
 rows=[]
 for f in ['slot-banks.csv','bank-main.csv']:
  for r in getr(f):
   k=r['id']
   if r['year']!=str(yr) or k not in coords:continue
   p=Point(*coords[k])
   nr=min(lines,key=lambda a:lines[a].distance(p));near=nearest_points(lines[nr],p)[0]
   w=az(near.x-p.x,near.y-p.y);bearing=float(r['azimuth'])
   rows.append([yr,k,p.x,p.y,nr,near.x,near.y,p.distance(near),w,bearing,delta(w,bearing),float(r['downhill']),delta(float(r['downhill']),bearing)])
 return rows
def stats():
 t=[];summary=[]
 for year in [2019,2021]:
  rows=records(year)
  t.extend(rows)
  for g in 'LNA':
   ir=[v for v in rows if (v[1].startswith(g) if g!='A' else len(v[1])==1)]
   m=np.array([v[5:]for v in ir])
   d=m[:,5]
   summary.append([year,g,len(ir),*np.round(np.median(m[:,[2,5,7]],axis=0),2),*[(d<=theta).sum() for theta in [20,30,40,45,90]],int((m[:,7]<=45).sum())])
 csvout('path-fit.csv','year id east north etak_id closest_E closest_N dist_m bearing low_angle path_difference downhill slope_difference'.split(),t)
 csvout('path-summary.csv','year group n dist_m difference downhill_difference within20 within30 within40 within45 within90 slope45'.split(),summary)
def draw(year=2021):
 im=Image.new('RGB',(1400,1750),paper);d=ImageDraw.Draw(im)
 d.rectangle((0,0,1400,153),navy)
 text(d,44,23,'KUNDA     /     NORTHERN WOODLAND                                       LASER SURVEY     '+str(year),26,'#98e2ca',True)
 text(d,42,71,'The narrow cuts face the tracks',57,'white',True)
 text(d,44,186,'Arrows show the lowest part of each bank. North is up.',33,navy)
 z=array('layout.npz')['N'+str(year)]
 a=gaussian_filter(z,.75);dy,dx=np.gradient(a,.5)
 t=np.uint8(np.clip(174+185*(a-gaussian_filter(a,7))+95*(dy-dx),0,255))
 plate=ImageOps.colorize(Image.fromarray(t),'#0c2731','#fffdf3').resize((1316,1128))
 over=Image.new('RGBA',plate.size);dr=ImageDraw.Draw(over)
 def px(x,y):return np.array([(x-640310)*4.7,(6598440-y)*4.7])
 for n,g in obj().items():
  if n not in [5107095,5063426]:continue
  for l in [g] if g.geom_type=='LineString' else g.geoms:
   xy=[tuple(px(x,y))for x,y in l.coords]
   dr.line(xy,fill=(245,255,255,210),width=17)
   dr.line(xy,fill=(1,110,115,200),width=9)
 def arrow(xy,a,c):
  o=np.deg2rad(a);v=np.array([np.sin(o),-np.cos(o)])
  u=np.array([v[1],-v[0]])
  for s,cl in [(3,'white'),(0,c)]:
   dr.line((tuple(xy+v*13),tuple(xy+v*42)),fill=cl,width=8+2*s)
   dr.polygon([tuple(xy+v*(60+2*s)),tuple(xy+v*(35-s)+u*(14+s*1.6)),tuple(xy+v*(35-s)-u*(14+s*1.6))],fill=cl)
 off={'L1':(-1,-51),'L2':(-1,53),'L3':(26,52),'L4':(52,-12),'L5':(-49,3),'L6':(-42,45),'L7':(-52,0),'L8':(-56,-20),'L9':(13,54),
 'N1':(55,0),'N2':(-55,-26),'N3':(54,-7),'N4':(-59,-12),'N5':(-57,-23),'N6':(52,0),'N7':(59,0),'N8':(-55,0),'N9':(-56,0)}
 for r in records(year):
  k=r[1]
  if k not in off:continue
  xy=px(*r[2:4]);c=orange if k.startswith('L')else navy
  arrow(xy,r[9],c)
  x,y=xy+off[k]
  dr.rounded_rectangle((x-28,y-20,x+28,y+20),radius=6,fill=c,outline='white',width=2)
  text(dr,x,y-1,k,25,'white',True,'mm')
 dr.rounded_rectangle((16,16,318,81),radius=6,fill=paper)
 text(dr,27,42,'40 m',24,navy,True)
 dr.line((109,50,297,50),fill=navy,width=7)
 im.paste(plate,(42,252));im.paste(over,(42,252),over)
 text(d,45,1418,'L1–L9  Narrow cuts',31,orange,True)
 text(d,477,1418,'N1–N9  Wide pits',31,navy,True)
 text(d,910,1418,'Mapped path and road',31,'#00676c',True)
 text(d,44,1488,'In both surveys, eight of nine narrow cuts point within 40° of the',34)
 text(d,44,1537,'nearest route. Only two wide pits do. A low bank can suggest access.',34)
 text(d,44,1609,'The low points alone cannot show whether they were entrances.',32,teal,True)
 text(d,44,1690,'Maa- ja Ruumiamet   /   2019 and 2021 LiDAR   /   ETAK mapped routes 5107095 and 5063426',24)
 im.save('figures/Kunda-bank-directions'+('' if year==2021 else '-2019')+'.jpg',quality=96)
if __name__=="__main__":
 OUT.mkdir(exist_ok=True)
 stats()
 for y in [2021,2019]:draw(y)
