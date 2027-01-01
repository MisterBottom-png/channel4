"""Draw the three central profiles with true horizontal distances and exaggerated heights."""
from examples import *
def simplefig():
 r=readf('coast-lines.csv');allz=array('coast-profiles.npz')['grid'];u=np.linspace(0,1,allz.shape[1])
 out=Image.new('RGB',(1260,1640),paper);d=ImageDraw.Draw(out)
 d.rectangle((0,0,1260,155),fill=navy)
 text(d,40,25,'KUNDA    /    LANDSCAPE                                                    LASER TERRAIN MODEL',24,'#98e2ca',True)
 text(d,40,75,'Could someone here see the bay?',54,'white',True)
 text(d,40,192,'These profiles run from each site to the same point on the water.',31)
 text(d,40,242,'Eye height is 1.7 m above nearby ground. Trees and buildings are omitted.',28)
 anchors=[('A','South    /    A'),('N8','North    /    N8'),('Rohna','Coast    /    Rohnamägi battery area')]
 for j,(k,title) in enumerate(anchors):
  idx=next(i for i,v in enumerate(r) if v['name']==k and v['profile']=='2')
  z=allz[idx];d0=float(r[idx]['distance']);H=float(r[idx]['ground']);L=(H+1.7)*(1-u)-d0*d0*u*(1-u)/(2*6371000)
  alpha=(u*d0>25)&((1-u)*d0>10)
  i=np.arange(len(z))[alpha][np.argmin((L-z)[alpha])]
  lo,hi=104,1209;start=320+350*j;base=start+297;ht=235;scale=ht/50
  def xy(x,y):return round(lo+x*(hi-lo)/7000),round(base-y*scale)
  end=xy(d0,0)[0]
  text(d,40,start,title,31,navy,True)
  col=orange if j<2 else teal
  text(d,1207,start,'Blocked by %.1f m'%(z[i]-L[i]) if j<2 else 'Clear above bare ground',29,col,True,'rt')
  d.rectangle((lo,start+62,end,base),fill='#e8f3f5')
  for h in [0,20,40]:
   yy=xy(0,h)[1];text(d,86,yy-9,f'{h} m',22,navy,False,'rt')
   d.line((lo,yy,hi,yy),fill='#c0d0d0',width=2)
  pts=[xy(x*d0,max(h,0)) for x,h in zip(u,z)]
  d.polygon([(lo,base),*pts,(end,base)],fill='#9ab6a6')
  d.line(pts,fill=teal,width=3)
  d.line([xy(x*d0,h) for x,h in zip(u[::5],L[::5])],fill=col,width=4)
  for xx,yy in [xy(0,H+1.7),xy(d0,0)]:
   d.ellipse((xx-7,yy-7,xx+7,yy+7),fill=col)
  if j<2:
   x,y=xy(u[i]*d0,z[i]);w=xy(u[i]*d0,L[i])[1]
   d.line((x,y,x,w),fill=orange,width=4);d.ellipse((x-6,y-6,x+6,y+6),fill=orange)
  for q in range(0,7):
   x,y=xy(q*1000,0)
   if x>end:continue
   text(d,x,y+14,str(q)+' km',20,navy,False,'mt')
  text(d,end-5,base-50,'Sea',23,teal,True,'rt')
 text(d,39,1384,'Five water points were tested from every hollow',34,navy,True)
 for j,line in enumerate(['Terrain blocked all 80 lines at standing height. All five from Rohnamägi cleared it.',
                           'The test covers the water surface. A tower, a distant ship or a different bearing',
                           'can change the result. Today’s terrain includes later quarrying and roads.']):
  text(d,40,1444+41*j,line,27)
 text(d,40,1589,'Maa- ja Ruumiamet   •   1 m DTM   •   Height exaggerated about 30 times   •   L-EST97',23,teal,True)
 out.save('figures/Kunda-to-sea.jpg',quality=97)
if __name__=="__main__":
 Path('figures').mkdir(exist_ok=True)
 simplefig()
