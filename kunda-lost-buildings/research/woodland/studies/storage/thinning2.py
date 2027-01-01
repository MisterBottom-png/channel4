from terrain import *
from scipy.spatial import Delaunay
def interp_weights(xy,target):
 # For easy re-use at different orientation angles
 t=Delaunay(xy);ix=t.find_simplex(target)
 ok=ix>=0
 mats=t.transform[ix,:2,:];b=np.einsum('ijk,ik->ij',mats,target-t.transform[ix,2,:])
 wt=np.c_[b,1-b.sum(1)]
 return t.simplices[ix],wt,ok
def gridread(g,x,y):
 return map_coordinates(g,[(14-y)*10,(14+x)*10],order=1,mode='nearest')
def compact(z,dx,dy):
 # local grid coordinates are already centred on the chosen lowest part of the floor
 r=np.arange(0,8.51,.1)[:,None];angs=np.arange(0,360,1)[None,:]
 ss,cc=vec(angs)
 p=map_coordinates(z,[100-(r*cc+dy)*10,100+(r*ss+dx)*10],order=1,mode='nearest')
 q=gf1(p,math.degrees(.4/5),axis=1,mode='wrap').max(0)
 return q
def run():
 z=dict(np.load('grid.npz'));pts=dict(np.load('samples.npz'))
 ref={n:desc(z[n]) for n in ('N2019','N2021')}
 orig={n:model(pts[n])[0] for n in ref}
 yy,xx=np.mgrid[10:-10.001:-.1,-10:10.001:.1]
 m=np.hypot(xx,yy)<9.85;target=np.c_[xx[m],yy[m]]
 rows=[];angles=np.arange(0,360,10);g=np.zeros_like(xx)
 for k in ('Jarvekula-1','Jarvekula-2','Lauga-2','Lauga-4','Kolgumae-1','Sik-1','Sik-3','Sik-10','K5','K1'):
  t=desc(z[k]) if k in z else {'dx':0,'dy':0}
  xy=pts[k][:,:2]-[t['dx'],t['dy']];xy=xy[np.hypot(*xy.T)<13.0]
  indices,wt,ok=interp_weights(xy,target)
  if not ok.all():print('Skip',k,ok.mean());continue
  for n,s in ref.items():
   for angle in angles:
    sn,cs=vec(angle)
    x,y=xy.T
    vals=gridread(orig[n],x*cs+y*sn+s['dx'],y*cs-x*sn+s['dy'])
    g[m]=(vals[indices]*wt).sum(1)
    filtered=gf(g,2)
    q=compact(filtered,0,0)
    az=int(q.argmin());known=(s['az']-angle)%360
    lab,_=label(filtered<-.20);mask=lab==lab[100,100];assert not np.any(mask&~m)
    rows.append(dict(site=k,year=n[1:],orientation=angle,expected=known,observed=az,err=delta(known,az),area_m2=mask.sum()*.01,med_m=np.median(q),low_m=q[az],contrast_m=np.median(q)-q[az],depth=-np.percentile(filtered[mask],5)))
  take=[r for r in rows if r['site']==k]
  print(k,len(take),'median error',np.median([r['err'] for r in take]),'p10/50/90',np.round([np.percentile([r[item]for r in take],[10,50,90])for item in ['area_m2','med_m','contrast_m','depth']],2).tolist(),flush=True)
 writeout('density.csv',rows)
if __name__=='__main__':run()
