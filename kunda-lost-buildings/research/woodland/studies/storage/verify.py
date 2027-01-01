from main import *
from scipy.ndimage import minimum_filter
import json
def scan():
 reg={r['kood']:r for r in csv.DictReader(open('registry.csv'))}
 s=dict(np.load('checks.npz'));rows=[]
 for k,p in s.items():
  x,y,z=p.T
  vv,uu=np.mgrid[33:-33.01:-.5,-33:33.01:.5]
  h=LinearNDInterpolator(np.c_[x,y],z)(uu,vv);w=gf(h,1)-gf(h,8)
  near=np.hypot(uu,vv)<=float(reg[k]['ulatus'])
  lows=near&(w==minimum_filter(w,7))&(w<=-.22)
  rows.append(dict(code=k,coverage=np.isfinite(w[near]).mean(),radius=reg[k]['ulatus'],minima=int(lows.sum()),largest_response=-np.nanmin(w[near]),source=reg[k]['url']))
  print(k,reg[k]['ulatus'],round(rows[-1]['largest_response'],2),lows.sum())
 writeout('individual.csv',rows)
if __name__=='__main__':scan()
