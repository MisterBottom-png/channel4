"""Modern bare-earth cross-sections toward the Gulf. Reject using these to infer weapons range."""
from compare import *
def main():
 recs=readf('coast-lines.csv');z=array('coast-profiles.npz')['grid'];rows=[]
 u=np.linspace(0,1,z.shape[1])
 for r,g in zip(recs,z):
  dist=float(r['distance']);h=float(r['ground'])
  m=(dist*u>25)&(dist*(1-u)>10)
  # spherical Earth, no refraction. Give the ground spectator a clear 25 m radius,
  # and assume a hypothetical raised platform in the sensitivity checks.
  for obj in [0,5]:
   for eye in [1.7,8.,15.]:
    line=(h+eye)*(1-u)+obj*u-dist**2*u*(1-u)/(2*6371000)
    margin=line-g
    ind=np.where(m)[0][np.argmin(margin[m])]
    rows.append([r['name'],r['profile'],obj,eye,*np.round([h,g[-1],margin[ind],u[ind]*dist,g[ind]],2)])
 csvout('coast-test.csv',['name','section','target_above_sea','eye_height','local_ground','end_ground','minimum_clearance','distance_to_obstacle','obstacle_height'],rows)
 for label,keys in [('A-F',list('ABCDEF')),('North',['N%d'%i for i in range(1,10)]),('G',['G']),('Rohna',['Rohna']),('Castle',['Castle']),('Sawmill',['Sawmill'])]:
  for obj in [0,5]:
   vals=np.array([[r[6] for r in rows if r[0] in keys and r[2]==obj and r[3]==eye] for eye in [1.7,8.,15.]])
   print(label,obj,'clear',np.sum(vals>=0,1),'out of',vals.shape[1], 'margins at 1.7',np.percentile(vals[0],[0,50,100]).round(1))
if __name__=="__main__":
 OUT.mkdir(exist_ok=True)
 main()
