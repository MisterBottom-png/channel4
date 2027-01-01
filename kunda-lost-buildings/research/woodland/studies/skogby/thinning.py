"""What would survive if a dense N3 digital terrain model had the gaps of the Skogby surveys? This is a sensitivity test, not independent surveys."""
from traits import *
from scipy.interpolate import LinearNDInterpolator
from scipy.spatial import Delaunay
from scipy.stats import rankdata
def morph(g,cx,cy,az=0):
 r=np.arange(.25,8.01,.25)[:,None]
 z=radial(g,r,cx,cy,az+np.arange(0,360,3)[None,:])
 # angle 0 at the selected lowest side; no extra optimisation
 return z
def corr(a,b,mode):
 if mode=='asym':a=a-a.mean(1,keepdims=True);b=b-b.mean(1,keepdims=True)
 w=np.arange(1,a.shape[0]+1)[:,None].astype(float)
 def normalize(t):
  f=(t-(w*t).sum()/(w.sum()*t.shape[1]))*np.sqrt(w)
  return f/np.linalg.norm(f)
 return (normalize(a)*normalize(b)).sum()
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
 z=dict(np.load('grid.npz'));pts=dict(np.load('samples.npz'));ref={};plans={}
 # Use observed N3 and Finnish centres to eliminate survey marker offsets
 for k in cases:
  g=gf(z[k],2)
  if footprint(g) is None:continue
  t=desc(g);xy=np.array([t['dx'],t['dy']]);ref[k]=t;plans[k]=morph(g,*xy,t['az'])
 yy,xx=np.mgrid[10:-10.001:-.1,-10:10.001:.1]
 m=np.hypot(xx,yy)<9.85;target=np.c_[xx[m],yy[m]]
 rows=[];r0=[];angles=np.arange(0,360,10);g=np.zeros_like(xx)
 for k in meta:
  if k not in ref:continue
  t=ref[k];xy=pts[k][:,:2]-[t['dx'],t['dy']];xy=xy[np.hypot(*xy.T)<13.0]
  indices,wt,ok=interp_weights(xy,target)
  assert ok.all(),(k,ok.mean())
  for n in ('N2019','N2021'):
   s=ref[n];b=z[n]
   corrdata=dict(site=k,year=n[1:],r_shape=corr(plans[k],plans[n],'full'),r_asym=corr(plans[k],plans[n],'asym'))
   r0.append(corrdata)
   for angle in angles:
    sn,cs=vec(angle)
    x,y=xy.T
    vals=gridread(b,x*cs+y*sn+s['dx'],y*cs-x*sn+s['dy'])
    g[m]=(vals[indices]*wt).sum(1)
    filtered=gf(g,2)
    q=compact(filtered,0,0)
    az=int(q.argmin());known=(s['az']-angle)%360
    lab,_=label(filtered<-.20);mask=lab==lab[100,100];assert not np.any(mask&~m)
    rows.append(dict(site=k,year=n[1:],orientation=angle,expected=known,observed=az,err=delta(known,az),area_m2=mask.sum()*.01,med_m=np.median(q),low_m=q[az],contrast_m=np.median(q)-q[az],depth_max=-filtered.min()))
 writeout('aligned.csv',r0);writeout('resample.csv',rows)
 for k in list(ref)[2:]+['all']:
  take=[r for r in rows if k=='all' or r['site']==k]
  print(k,len(take),'median error',np.median([r['err'] for r in take]),'within 22.5',sum(r['err']<=22.5 for r in take),'p10 50 90',[(item,*np.round(np.percentile([r[item]for r in take],[10,50,90]),2))for item in ['med_m','low_m','contrast_m']])
if __name__=='__main__':run()
