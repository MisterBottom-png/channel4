"""Reproduce the two count checks using local metres and the original Z elevation.
No reclassification of above-ground returns. Epoch names are file years.
"""
from forest import *
def robust_surface(x,y,z,cls):
 r=np.hypot(x,y)
 m=(r>=9)&(r<=15)&np.isin(cls,[2,8])
 if m.sum()<8:return np.zeros_like(z)*np.nan
 mat=np.stack([x,y,1+0*x],axis=1)
 for _ in range(3):
  b=np.linalg.lstsq(mat[m],z[m],rcond=None)[0];res=z-mat@b
  dev=np.abs(res-np.median(res[m]))
  m=m&(dev<max(.2,3*1.4826*np.median(dev[m])))
 return res
def run():
 rows=[]
 prior={(r['label'],r['year']):r for r in readcsv(inv/'data'/'dated.csv')}
 with np.load(raw/'samples.npz') as points:
  for name in points.files:
   k,year=name.split('_')
   x,y,z,rn,cl=points[name].T
   r=np.hypot(x,y)
   a,b,c=planes[k]
   ht=z-(a*x+b*y+c)
   first=(rn==1)&(cl!=7)&(cl!=18)&(ht>-4)&(ht<43)
   dz=robust_surface(x,y,z,cl)
   core=(r<4)&np.isin(cl,[2,8])
   lows=core&(dz<-.55)
   anchor=prior.get((k,year))
   if anchor:
    assert int(anchor['both_low_r4'])==lows.sum(),(k,year,anchor['both_low_r4'],lows.sum())
   for radius in (6,10,15,25):
    m=first&(r<radius)
    vals=[np.sum(m&(ht>cut)) for cut in (6,8,10,12)]
    rows.append([k,year,radius,m.sum(),*vals,round(vals[1]*100/m.sum(),2),core.sum(),lows.sum(),int((lows&(cl==2)).sum()),int((lows&(cl==8)).sum())])
    if radius==10 and year=='2024':print(k,'over 8 m',vals[1],'of',m.sum())
 with open('forest-and-age.csv','w') as f:
  w=csv.writer(f);w.writerow('id year radius_m first_n over6 over8 over10 over12 pct_over8 ground_n_r4 low_n_r4 low_class2_r4 low_class8_r4'.split());w.writerows(rows)
if __name__=="__main__":run()
