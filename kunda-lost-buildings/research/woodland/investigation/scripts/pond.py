"""Location check for the phosphate excavation mentioned in EGF 3200."""
from examples import *
from shapely.geometry import shape, Point
import json
def source():
 z=json.load(open(D/'pond.geojson'))['features']
 g=shape(z[0]['geometry']);p={r['properties']['nimi']:shape(r['geometry']) for r in z[1:]}
 records=readf('pond.csv')
 for r in records:
  x=Point(float(r['east']),float(r['north']))
  if abs(g.distance(x)-float(r['distance_m']))>.001:raise ValueError(r)
 assert all(g.contains(v) for v in p.values())
 print('Area',round(g.area,2),'m² / boreholes within',','.join(p.keys()))
 return g,p
def make_pond():
 g,p=source()
 img=Image.new('RGB',(1400,1944),paper)
 d=ImageDraw.Draw(img)
 d.rectangle((0,0,img.width,163),fill=navy)
 text(d,36,22,'KUNDA    /    TIGAPÕLLU                                                EXCAVATION RECORDS',27,'#93e4cc',True)
 text(d,34,79,'Where the geologists dug',59,'white',True)
 text(d,35,194,'22 April 2021   ·   Ground relief   ·   North up   ·   700 m across',31,teal,True)
 sx,sy,W,H=35,259,1330,855
 u=Image.open(D/'plate-pond.webp').resize((W,H),Image.Resampling.LANCZOS)
 img.paste(u,(sx,sy))
 def pt(x,y):return np.array([sx+(x-640720)*1.9,sy+(6598000-y)*1.9])
 def path(f):return [tuple(f(x,y))for x,y in g.exterior.coords]
 def marker(x,y,k,offset,c):
  x1,y1=pt(x,y);dx,dy=offset
  d.ellipse((x1-13,y1-13,x1+13,y1+13),outline=paper,width=6)
  d.ellipse((x1-13,y1-13,x1+13,y1+13),outline=c,width=3)
  a,b=x1+dx,y1+dy
  d.ellipse((a-20,b-20,a+20,b+20),fill=c,outline=paper,width=2)
  text(d,a,b-1,k,27,'white',True,'mm')
 for r,off in zip(readf('centres.csv')[:7],[(28,-27),(-33,-23),(-31,-21),(35,-12),(22,32),(-29,27),(-14,-35)]):
  marker(float(r['easting']),float(r['northing']),r['id'],off,navy if r['id']!='G' else orange)
 a=pt(640901.0,6597663.2);b=pt(641271.19,6597597.3)
 from shapely.ops import nearest_points
 v=nearest_points(g,Point(640901,6597663.2))[0];b=pt(v.x,v.y)
 for j in np.arange(.031,.99,.032):
  d.line([tuple(a+j*(b-a)),tuple(a+(j+.024)*(b-a))],fill=orange,width=5)
 c=(a+b)/2
 d.rounded_rectangle((c[0]-131,c[1]-38,c[0]+131,c[1]+35),10,fill=paper)
 text(d,c[0],c[1]-4,'376 m to edge',29,orange,True,'mm')
 d.line(path(pt),fill=blue,width=5)
 d.rounded_rectangle((1002,891,1330,942),9,fill=navy)
 text(d,1167,915,'Test excavation',29,'white',True,'mm')
 d.rectangle((63,1015,289,1086),fill=paper)
 text(d,173,1041,'100 m',27,navy,True,'mm')
 d.rectangle((82,1065,272,1073),fill=navy)
 # Two 130 m windows around the water body
 text(d,35,1158,'1980   /   Aerial photo',30,navy,True)
 text(d,491,1158,'2021   /   Boreholes',30,navy,True)
 w=424;l=641229;t=6597681
 for i in [0,1]:
  if i==0:source0=Image.open(D/'photomap-1980.png');x0,y0,fw,fh=640200,6598500,1260,1100
  else:source0=Image.open(D/'plate-pond.webp');x0,y0,fw,fh=640720,6598000,700,450
  kp=(source0.width/fw,source0.height/fh)
  box=(kp[0]*(l-x0),kp[1]*(y0-t),kp[0]*(l-x0+130),kp[1]*(y0-t+130))
  im=source0.resize((w,w),Image.Resampling.BICUBIC,box=box)
  base=35+456*i
  img.paste(im,(base,1216))
  if i:
   coord=lambda x,y:(base+(x-l)*w/130,1216+(t-y)*w/130)
   d.line(path(coord),fill=blue,width=4)
   for site,q in p.items():
    u,v=coord(q.x,q.y);d.ellipse((u-5,v-5,u+5,v+5),fill='#f24f0a',outline=navy,width=2)
   u,v=coord(p['869'].x,p['869'].y)
   d.line([(u+6,v-7),(u+40,v-54)],fill=navy,width=3)
   d.rounded_rectangle((u+20,v-100,u+123,v-50),8,fill=navy)
   text(d,u+70,v-78,'869',26,'white',True,'mm')
 for j,s in enumerate(['The 1969–71 survey','records a 30-tonne','sample taken by','borehole 869.','','The trench measured','40 × 25 m and was','10 m deep.','','G is about 18 × 6 m','and 1.8 m deep today.']):
  text(d,953,1161+j*44,s,30,teal if j in [0,3,9,10] else navy,j in [3,9])
 for j,s in enumerate(['Boreholes 869, 869I and 869K all fall inside the mapped pond. The modern','shoreline may differ from the original trench. This locates one excavation.','Other uses of nearby land remain possible.']):
  text(d,34,1681+42*j,s,30,navy)
 d.line((37,1828,1363,1828),fill='#8aada0',width=2)
 text(d,37,1851,'EGF 3200, vol. 1, pp. 57, 73, 104–105    /    EGT boreholes    /    ETAK pond 1972542',25,teal,True)
 text(d,37,1894,'Maa- ja Ruumiamet, ALS 597640–41 and Fotoladu MA 1980    /    Extracted 1 Jan 2027',24,teal,True)
 img.save('figures/Kunda-test-excavation.jpg',quality=96)
if __name__=="__main__":make_pond()
