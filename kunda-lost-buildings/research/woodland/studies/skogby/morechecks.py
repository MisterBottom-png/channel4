from traits import *
def compare():
 d=dict(np.load('grid.npz'));points=dict(np.load('samples.npz'))
 rows=[]
 for k in cases:
  g=gf(d[k],2)
  if footprint(g) is None:continue
  t=desc(g);xy=np.array([t['dx'],t['dy']]);az=t['az']
  for level in (.15,.2,.3,.4,.6,.8):
   if t['depth']<level:continue
   c,L,W,a,F,ct=footprint(g,level)
   rows.append(dict(site=k,level_m=level,area_m2=c.sum()*.01,length_m=L+.1,width_m=W+.1,axis=a,diff=(az-a+90)%180-90,fill=F))
  p=points[k]
  gap=az if k not in meta else meta[k][2];dr=vec(gap)
  x,y=(p[:,:2]-xy).T;z=p[:,2]-np.c_[p[:,0],p[:,1],np.ones(len(p))] @ d[k+'plane']
  rad0=x*dr[0]+y*dr[1];off=x*dr[1]-y*dr[0]
  q=(abs(off)<.6)&(rad0>4)&(rad0<8)
  print(k,'along',gap,'direct h min/median/max',np.round(np.percentile(z[q],[0,50,100]),2) if q.any() else None,'n',q.sum())
 writeout('levels.csv',rows)
if __name__=='__main__':compare()
