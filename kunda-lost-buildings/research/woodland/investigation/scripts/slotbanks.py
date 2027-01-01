"""Low banks in the narrower cuts. The chosen axis is a low route, not a confirmed door."""
from measure import *
from scipy.spatial import cKDTree
def delta(a,b):
 return abs((a-b+180)%360-180)
def run():
 OUT.mkdir(exist_ok=True)
 sites=readf('slot-sites.csv')
 data=array('slot-ground.npz')
 targets=readf('centres.csv')
 n=[r for r in targets if r['id'].startswith('N')]
 qxy=np.float64([[r['easting'],r['northing']]for r in n])
 main=[];samples=[];sensitivity=[];alt=[]
 for r in sites:
  k,yr=r['id'],int(r['year'])
  x,y,z=data[k+'_'+str(yr)].T
  m=(np.hypot(x,y)>=9)&(np.hypot(x,y)<=15)
  A=np.stack([x,y,1+x*0],axis=1)
  for it in range(3):
   a,b,h=np.linalg.lstsq(A[m],z[m],rcond=None)[0];res=z-A@[a,b,h]
   m=m&(np.abs(res-np.median(res[m]))<max(.2,3*1.4826*np.median(np.abs(res[m]-np.median(res[m])))))
  raw=LinearNDInterpolator(np.c_[x,y],z-a*x-b*y-h)(u,v)
  if not np.all(np.isfinite(raw)):
   miss=~np.isfinite(raw);tx,ty=u[miss],v[miss]
   j=cKDTree(np.c_[x,y]).query(np.c_[tx,ty])[1];raw[miss]=res[j]
  g=gf(raw,2);xy=np.float64([r['east'],r['north']])
  dn=np.hypot(*(qxy-xy).T)
  nearN=dn.argmin()
  if footprint(g) is None:continue
  t1,*rest=one(g,k,.2)
  if not np.isfinite(t1[:4]).all():continue
  axis=t1[0];down=compass(-a,-b)
  for i,(dx,dy) in enumerate(triplet(g)):
   for sm in [.2,.4,.7]:
    for radius in [7.,8.5,10.]:
     t=pks(g,dx,dy,sm,radius)
     samples.append([yr,k,i,sm,radius,t[0],round(t[1],3),round(t[2],3)])
     if i==2 and sm==.4 and radius==8.5:
      az=t[0];orig=pks(g+u*a+v*b,dx,dy,sm,radius)[0]
      info=[n[nearN]['id'],*np.round([dn[nearN],compass(*(qxy[nearN]-xy)),delta(az,compass(*(qxy[nearN]-xy))),down,100*np.hypot(a,b),delta(az,down),float(r['near']),float(r['road_distance']),delta(az,float(r['near'])),min(delta(az,axis),delta(az,axis+180))],2)]
      main.append([yr,k,az,orig,*np.round([t[1],t[2],t[2]-t[1],*t1[:9]],3),*info])
  a1=np.array([v[5] for v in samples if v[0]==yr and v[1]==k])
  sensitivity.append([yr,k,az,int((delta(a1,az)<=30).sum()),int(((a1>=0)&(a1<=90)).sum()),int(((a1>=135)&(a1<=225)).sum()),int((delta(a1,0)<=90).sum())])
  # Average height in three-lane longitudinal transects. Compare the lower
  # and upper bank end using three widths about the midline of the .20 m mask.
  mask=rest[2]
  center=np.array([u[mask].mean(),v[mask].mean()])
  for width in [1.,1.5,2.]:
   az=np.deg2rad(axis);length=t1[1]
   rad0=np.arange(-9.,9.01,.1)[:,None]
   lateral=np.arange(-width/2,width/2+.01,.1)[None,:]
   xx=center[0]+rad0*np.sin(az)+lateral*np.cos(az)
   yy=center[1]+rad0*np.cos(az)-lateral*np.sin(az)
   path=np.median(map_coordinates(g,[(14-yy)*10,(14+xx)*10],order=1),axis=1)
   lev=rad0[:,0]
   fr=path[(lev>=0)&(lev<=length/2+3.5)].max();bk=path[(lev<=0)&(lev>=-length/2-3.5)].max()
   alt.append([yr,k,width,round((axis if fr<bk else axis+180)%360,2),round(min(fr,bk),3),round(max(fr,bk),3),round(abs(fr-bk),3)])
 csvout('slot-banks.csv','year id azimuth raw low median contrast axis length width area depth bottom_L bottom_W bottom_area low_flat_area nearestN distN bearingN deltaN downhill grade_pc deltaSlope road road_m deltaRoad deltaAxis'.split(),main)
 csvout('slot-tests.csv','year id center smooth radius az min_crest median_crest'.split(),samples)
 csvout('slot-stability.csv','year id main within30 northeast south north_half'.split(),sensitivity)
 csvout('slot-axis.csv','year id transect_width azimuth lower_end upper_end difference'.split(),alt)
if __name__=="__main__":run()
