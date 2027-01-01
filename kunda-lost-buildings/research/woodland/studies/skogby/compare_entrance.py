from thinning import *
def extension(t,g,az):
 r,h=through(g,[t['dx'],t['dy']],az)
 def reach(z):
  crit=np.flatnonzero((r>=0)&(h>=z))
  return float(r[crit[0]]) if len(crit) else np.nan
 return [reach(-.5),reach(-.2),*[np.interp(i,r,h)for i in [3.,4.,5.,6.,7.,8.]]]
def check():
 grid=dict(np.load('grid.npz'));t={};z={};d=[];r=[]
 for k in cases:
  g=gf(grid[k],2)
  if footprint(g) is None:continue
  t[k]=desc(g);m=t[k]
  z[k]=morph(g,m['dx'],m['dy'],0)
  for az in (sorted(set([m['az'],meta[k][2]])) if k in meta else sorted(set([m['az'],196,201,206]))):
   a=extension(m,g,az)
   print(k,az,np.round(a,2).tolist())
   d.append(dict(site=k,az=az,reach50=a[0],reach20=a[1],**{'h%d'%i:a[i-1] for i in range(3,9)}))
 for k in z:
  if k not in meta:continue
  for n in ('N2019','N2021'):
   base=morph(gf(grid[n],2),t[n]['dx'],t[n]['dy'],t[n]['az'])
   door=meta[k][2]
   for di in (0,-21,-15,-9,-3,3,9,15,21):
    rbody=np.roll(z[k],-round((door+di)/3),axis=1)
    r.append(dict(site=k,year=n[1:],door=door,variation=di,shape=corr(base,rbody,'full'),asym=corr(base,rbody,'asym')))
  rs=[b['asym']for b in r if b['site']==k]
  print(k,'field',np.round(rs[0],2),np.round(rs[9],2),'interval',np.round([min(rs),max(rs)],2))
 writeout('outward.csv',d);writeout('directions.csv',r)
if __name__=='__main__':check()
