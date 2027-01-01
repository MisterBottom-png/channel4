"""Show both scan traces and the distribution of gradients in the control groups."""
from examples import *
from ramp import fetch
def plate():
 out=Path('figures/Kunda-sloping-cuts.jpg')
 im=Image.new('RGB',(1400,1880),paper);d=ImageDraw.Draw(im)
 d.rectangle((0,0,1400,164),navy)
 text(d,44,25,'KUNDA    /    NORTHERN WOODLAND                                           LENGTHWISE VIEWS',25,'#98e2ca',True)
 text(d,43,78,'The ground rises toward the low bank',55,'white',True)
 text(d,45,199,'Each profile runs through the middle of one cut, toward its lower end.',33)
 text(d,45,250,'Dashed line = estimated ground level. Each view is 18 m across.',33)
 data=np.load(OUT/'axis-traces.npz')
 x=data['distance']
 info=fetch('ramp-main.csv')
 for i in range(9):
  k='L'+str(i+1);x0=44+443*(i%3);y0=324+246*(i//3)
  d.rounded_rectangle((x0,y0,x0+424,y0+228),fill='#ebece2',radius=9)
  row=next(r for r in info if r['year']=='2021' and r['id']==k)
  delta=float(row['near_minus_far'])
  text(d,x0+17,y0+14,k,30,navy,True)
  text(d,x0+407,y0+17,('+' if delta>0 else '')+str(round(delta*100))+' cm',26,teal,True,'rt')
  def point(t,h):return round(x0+212+t*21.4),round(y0+111-h*91)
  for t in range(-9,9):
   d.line([point(t,0),point(t+.56,0)],fill='#63716b',width=2)
  for yr,c,w in [('2019',orange,7),('2021',teal,4)]:
   z=data[k+'_'+str(yr)]
   pts=[point(x1,y1)for x1,y1 in zip(x,z)]
   d.line(pts,fill=c,width=w,joint='curve')
  for f,key in [(.25,'far_interior'),(.75,'near_interior')]:
   t=float(row['far_edge'])+float(row['length'])*f
   u,v=point(t,float(row[key]))
   d.ellipse((u-6,v-6,u+6,v+6),fill=navy,outline='white',width=2)
  u,v=point(8.7,-.83);d.line((u-45,v,u,v),fill=navy,width=4)
  d.polygon([(u+3,v),(u-10,v-8),(u-10,v+8)],fill=navy)
 for n,(yr,c) in enumerate([('2019',orange),('2021',teal)]):
  u=47+187*n;d.line((u,1097,u+54,1097),fill=c,width=6)
  text(d,u+73,1096,yr,28,c,True,'lm')
 text(d,445,1096,'Dots give the 2021 heights compared. Vertical scale ×4.25.',27,navy,False,'lm')
 d.line((45,1148,1354,1148),fill='#99ada3',width=2)
 text(d,44,1180,'Do the slopes resemble vehicle shelters?',42,navy,True)
 text(d,44,1250,'A separate test used lower-density scans and the same method for all sites.',30)
 rows=fetch('axis-groups.csv')
 for i,(tag,name) in enumerate([('L2022','Kunda narrow cuts'),('Vehicle','Koverhar vehicle pits'),('Soviet','Koverhar dugouts')]):
  row=next(r for r in rows if r['group']==tag and r['radius']=='2' and r['level']=='0.35' and r['subset']=='good')
  m=float(row['central_slope_pc'])
  y=1345+i*79
  text(d,51,y,name,30,navy,True,'lm')
  col=teal if i==0 else '#275869' if i==1 else '#657780'
  d.rounded_rectangle((474,y-15,474+int(m*132),y+15),fill=col,radius=5)
  text(d,1036,y,'%.1f%%'%m,33,col,True,'lm')
  text(d,1200,y,row['kept']+' / '+row['n'],30,navy,False,'lm')
 text(d,51,1559,'Bars show the median interior slope. Counts show usable profiles / sites tested.',29)
 text(d,51,1623,'The nine cuts are narrower than the vehicle pits. Their floors rise toward',31)
 text(d,51,1669,'the lower bank, but these profiles cannot identify their use.',31)
 text(d,51,1759,'Maa- ja Ruumiamet, 2019 and 2021 • Comparison using 2022 and 2011 surveys',25,teal,True)
 text(d,51,1802,'National Land Survey of Finland via Paituli • Lagerstedt, Koverhar survey 2016, §5.5 and maps',24)
 im.save(out,quality=96)
if __name__=="__main__":plate()
