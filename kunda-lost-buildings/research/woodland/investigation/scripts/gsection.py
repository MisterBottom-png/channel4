"""Long and short profiles in privately held ground. Worn outlines are not original construction dimensions."""
from examples import *
from PIL import ImageOps
import json
from shapely.geometry import shape, Point, box
def graph(d,x,y,w,h,data,lo,hi,title,keys,accent):
 f=lambda m:x+60+(m-lo)/(hi-lo)*(w-72)
 t=lambda m:y+39+(0.5-m)/2.5*(h-93)
 text(d,x,y,title,30,accent,True)
 for a in [-2,-1,0]:
  yy=t(a)
  text(d,x+46,yy,str(a),23,navy,False,'rm')
  d.line((f(lo),yy,f(hi),yy),fill='#a8b8b2' if a==0 else '#d3d9d3',width=3 if not a else 2)
 for g,v in zip([lo,(lo+hi)/2,hi],[keys[0],'Centre',keys[1]]):
  d.line((f(g),t(-2),f(g),t(.25)),fill='#cdd3c9',width=1)
  text(d,f(g),t(-2)+18,v,22,navy,False,'mt' if g==0 else 'lt' if g<0 else 'rt')
 for year,col,width in [('2019','#c4693b',10),('2021','#075b59',5)]:
  pts=[(f(float(r['distance_m'])),t(float(r['height_m']))) for r in data if r['year']==year]
  d.line(pts,fill=col,width=width)
def main():
 im=Image.new('RGB',(1370,1810),paper);d=ImageDraw.Draw(im)
 d.rectangle((0,0,1370,168),fill=navy)
 text(d,41,26,'KUNDA    /    AT THE EDGE OF THE FIELD                                         CUT G',26,'#98e2ca',True)
 text(d,38,78,'Could G have held winter fodder?',55,'white',True)
 text(d,40,204,'The pale area crosses the same mapped soil boundary as the cut.',32)
 text(d,40,250,'Dashed line = approximate modern soil division. North is up.',31)
 soils=json.load(open(D/'soil-units.geojson'))
 geom=shape(next(r for r in soils['features'] if r['properties']['row_in_clip']==71)['geometry'])
 cx,cy=640901.,6597663.2;scale=8
 rect=box(cx-39,cy-24,cx+39,cy+24)
 path=geom.boundary.intersection(rect)
 assert path.geom_type=='LineString'
 photo=np.load(D/'clearing.npz')['f141951']
 # West 640862 to 640940, North 6597687.2 to 6597639.2.
 photo=ImageOps.autocontrast(Image.fromarray(photo[128:272,306:540]),cutoff=(.3,.3)).resize((624,384),Image.Resampling.BICUBIC)
 # map is 3 px/m starting 640200,6598500
 relief=Image.open(D.parent/'field/assets/2021.webp').crop((1986,2438,2220,2582)).resize((624,384),Image.Resampling.BICUBIC)
 for i,(pic,title) in enumerate([(photo,'1959    /    V-2420'),(relief,'2021    /    Laser relief')]):
  x=40+i*662;v=342
  text(d,x,303,title,28,teal,True)
  im.paste(pic,(x,v))
  for j in np.arange(0,path.length,3):
   line=[path.interpolate(l).coords[0] for l in [j,min(path.length,j+1.6)]]
   co=[(x+312+(a-cx)*scale,v+192+(cy-b)*scale) for a,b in line]
   d.line(co,fill='white',width=7);d.line(co,fill=orange,width=4)
  d.rectangle((x+15,v+340,x+190,v+372),fill=navy)
  d.line((x+23,v+356,x+103,v+356),fill='white',width=5);text(d,x+110,v+346,'10 m',20,'white',True)
  if i:
   for j,l in enumerate(['Fine sand','Gleyed sand']):
    yy=v+20+j*247
    d.rounded_rectangle((x+15,yy,x+222,yy+40),radius=6,fill=navy)
    text(d,x+25,yy+7,l,25,'white',True)
 text(d,40,765,'The soil survey puts G between two types of sandy ground. The land to',31)
 text(d,40,810,'the south shows signs of seasonal wetness. Surveyors used terrain and',31)
 text(d,40,855,'vegetation to draw boundaries, so this line cannot date the cut.',31)
 d.line((40,921,1324,921),fill='#bac7c2',width=2)
 p=list(csv.DictReader(open(OUT/'trough-profiles.csv')))
 graph(d,40,962,618,339,[r for r in p if r['axis']=='long'],-12,12,'Along G    /    24 m',['West','East'],teal)
 graph(d,706,962,618,339,[r for r in p if r['axis']=='cross' and float(r['along_m'])==0],-7,7,'Across G    /    14 m',['North','South'],teal)
 text(d,40,1314,'Height in metres relative to nearby ground. The vertical scale is exaggerated.',27,navy)
 for n,(yr,col) in enumerate([('2019','#c4693b'),('2021',teal)]):
  a=40+178*n;d.line((a,1380,a+51,1380),fill=col,width=7);text(d,a+63,1368,yr,25,navy,True)
 text(d,403,1368,'Both scans show a longer, gentler rise at the west end.',26)
 for i,st in enumerate(['A 1957 handbook averages upper and lower widths for sloping silage trenches.',
 'Across the middle 10 m of G the median is 3.45 m using two 20 cm offsets.',
 'With the upper width measured at ground level it is 3.76 m in 2021.',
 'The tables span 2.6–3.4 m. They estimate capacity and set no size limit.']):
  text(d,40,1444+i*44,st,29,teal if i==3 else navy,i==3)
 d.line((40,1644,1324,1644),fill='#bac7c2',width=2)
 text(d,40,1673,'Maa- ja Ruumiamet   •   Mullastiku kaart, Maa-amet 2001   •   Fotoladu / Keskkonnaagentuur',24,teal,True)
 text(d,40,1715,'J. Ümarik, Koresööda ja silo kaalu määramine (1957), pp. 96–97. Soil mapping at 1 : 10 000.',24)
 text(d,40,1756,'Allow several metres of photo error and further uncertainty in the mapped soil boundary.',24)
 im.save('figures/Kunda-G-fodder.jpg',quality=94)
if __name__=="__main__":main()
