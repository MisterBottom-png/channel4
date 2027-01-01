from terrain import *
from geometrytest import contour,distance,bestfit
def extras():
 grid=dict(np.load('grid.npz'));pt=dict(np.load('samples.npz'))
 rows=[];shapes=[]
 for k,g in grid.items():
  t=desc(g);xy=[t['dx'],t['dy']];p=pt[k][:,:2]-xy
  density=(np.hypot(*p.T)<=6).sum()/(36*np.pi)
  H,F=crests(g,*xy);low=t['az'];arr=[];i=rad<=8
  gap=cKDTree(p).query(np.c_[u[i],v[i]])[0]
  st=[pks(g,dx,dy,sm,r)[0] for dx,dy in triplet(g) for sm in [.2,.4,.7] for r in [7.,8.5,10.]]
  side=np.arange(360)
  for th in [0.2,0.3,0.4,0.6]:
   arr.append(np.mean(H>=th))
  a=H[(delta(side,low)<=15)].mean()
  b=np.median(H[delta(side,low)>20])
  rows.append(dict(site=k,ppsqm=density,p95dist=np.percentile(gap,95),maxdist=np.max(gap),crest_pct20=100*arr[0],crest_pct30=100*arr[1],crest_pct40=100*arr[2],crest_pct60=100*arr[3],mean30deg=a,elsewhere=b,stable22=sum(delta(np.array(st),low)<=22.5)))
  if k not in ['N2019','N2021','K1','K4','K5','K11','Lauga-2','Lauga-4','Jarvekula-1','Jarvekula-2','Sik-1','Sik-10','Kolgumae-1']: continue
  print(k,round(density,2),np.round(arr,2),'stable',rows[-1]['stable22'],np.round([a,b],2))
  for fr in [.45,.55,.65,.75]:
   try:coords=contour(g,*xy,t['depth'],fr)
   except ValueError:continue
   err=[np.mean(abs(distance(bestfit(coords,m),coords,m))) for m in [2,4]]
   shapes.append(dict(site=k,level=fr,ellipse=err[0],rounded=err[1]))
  print('  contour',np.round(np.mean([[r['ellipse'],r['rounded']] for r in shapes if r['site']==k],axis=0),3))
 writeout('arcs.csv',rows);writeout('shapes.csv',shapes)
def ring():
 pt=dict(np.load('samples.npz'));rows=[]
 for k in ('N2021','N2019','K5','K1','K4','Jarvekula-1','Jarvekula-2','Lauga-2','Lauga-4','Sik-1','Sik-3','Sik-10','Kolgumae-1'):
  for a,b in [(8,12),(9,15),(10,17)]:
   g=gf(model(pt[k],ring=(a,b))[0],2)
   if (g[rad<2]>=-.2).all() or np.max(rad[footprint(g)[0]])>9: continue
   t=desc(g)
   rows.append(dict(site=k,r1=a,r2=b,area=t['cut_area'],depth=t['depth'],crest=t['med_m'],low=t['low_m'],az=t['az'],contrast=t['contrast']))
 writeout('ring.csv',rows)
if __name__=='__main__':extras();ring()
