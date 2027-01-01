from main import *
def transect(g,x,y,az,along,across):
 sn,cs=vec(az)
 return map_coordinates(g,[(14-y-along*cs+across*sn)*10,(14+x+along*sn+across*cs)*10],order=1,mode='nearest')
def lateral(g,cx,cy,d,r,h=.5):
 b=np.arange(-4.,4.01,.02)
 p=np.median(transect(g,cx,cy,d,r+np.linspace(-.20,.20,9)[:,None],b[None,:]),axis=0)
 # Side heights at +/- 2 m. Half depth relative to the lower of the two sides.
 l,m,n=[np.median(p[abs(b-b0)<.30]) for b0 in [-2,0,2]]
 mark=m+h*(min(n,l)-m)
 lo=np.where((b<0)&(p>mark))[0];hi=np.where((b>0)&(p>mark))[0]
 width=b[hi[0]]-b[lo[-1]] if len(lo)*len(hi)>0 and min(n,l)>m else np.nan
 return l,m,n,width
def through(g,ctr,d):
 ranges=np.arange(-10.,10.01,.1)
 vals=np.median(transect(g,*ctr,d,ranges[:,None],np.linspace(-.4,.4,9)[None]),axis=1)
 return np.round(ranges,3),vals
def gow():
 gs=dict(np.load('grid.npz'));rows=[];details=[];q=[]
 for k in cases:
  g=gf(gs[k],2)
  if footprint(g) is None:continue
  t=desc(g);xy=[t['dx'],t['dy']]
  h,f=crests(g,*xy);dd=t['az'];a,b,c=gs[k+'plane']
  print(k,'Slope of ground',np.round([a,b],3),'az',dd,'low min',round(h.min(),2),'pr 0-10m',np.round(f[::10,dd],2))
  if k in meta:
   angle=meta[k][2];ix=delta(np.arange(360),angle)<=22.5
   mindir=int(np.argmin(np.where(ix,h,999)))
   print(' field compass',angle,'local drop',mindir,'pr',np.round(f[::10,mindir],2))
  else:mindir=dd
  for az in sorted(set([dd,mindir]+([196,201,206] if k.startswith('N') else [meta[k][2]]))):
   x0,y0=through(g,xy,az)
   for xx,yy in zip(x0,y0):rows.append(dict(site=k,az=az,distance=xx,local_height=yy))
   for r in np.arange(3.0,9.1,.5):
    l,m,rh,w=lateral(g,*xy,az,r)
    details.append(dict(site=k,az=az,distance=r,side1=l,center=m,side2=rh,halfwidth_total=w))
    if k.startswith('N') and az==dd and r<=7.5:print(' ',r,np.round([l,m,rh,w],2))
  variants=[]
  for cen,(dx,dy) in enumerate(triplet(g)):
   for sm in [.2,.4,.7]:
    for r in [7.,8.5,10.]:
     az,lo,med,*_=pks(g,dx,dy,sm,r)
     q.append(dict(site=k,center=cen,sigma=sm,radius=r,az=az,low=lo,med=med))
     variants.append(az)
  print(' 27 versions',np.round(np.percentile((np.array(variants)-dd+180)%360-180+dd,[0,50,100]),1),'matched within 22.5',np.sum(delta(np.array(variants),meta[k][2] if k in meta else 202)<=22.5))
 writeout('long.csv',rows);writeout('lateral.csv',details);writeout('sensitivity.csv',q)
if __name__=='__main__':gow()
