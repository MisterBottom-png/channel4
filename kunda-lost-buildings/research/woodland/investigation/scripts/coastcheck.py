import numpy as np,csv,math
from pathlib import Path
p=Path('data');z=np.load(p/'coast-profiles.npz')['grid']
xs=list(csv.DictReader(open(p/'coast-lines.csv')));w=np.linspace(0,1,z.shape[1])
out=[]
for x,g in zip(xs,z):
 d=float(x['distance']);h=float(x['ground']);X=w*d
 # Flat-earth optimistic test, zero curvature. Average over nearest 100 m of terrain,
 # check maximum margin for 3 and 5 m eyes, as well as standing height
 win=2*math.ceil(50/d*(len(w)-1))+1
 for a in (1.7,3,5,8,15):
  y=(h+a)*(1-w);m=(X>100)&(X<d-100)
  margin=np.convolve(g-y,np.ones(win)/win,mode='same')
  left=np.sum((y<g)&m)*d/(len(w)-1)
  out.append([x['name'],x['profile'],a,g[-1],round(margin[m].max(),2),round(left)])
q=np.array([r[2:] for r in out if r[0] not in ['Rohna','Castle','Sawmill']])
for a in [1.7,3,5,8,15]:
 b=q[q[:,0]==a]
 print(a,'min max m, min max distance',b.min(0).round(2),b.max(0).round(2),sum(b[:,2]>0))
with open('results/coast-smooth.csv','w') as f:
 wr=csv.writer(f);wr.writerow(['site','profile','eye_height','sea_height','max_100m_mean_above_line','metres_obstructed']);wr.writerows(out)
