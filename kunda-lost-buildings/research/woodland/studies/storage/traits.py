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
