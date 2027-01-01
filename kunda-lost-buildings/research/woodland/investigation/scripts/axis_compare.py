"""Measure registered hollows with a common method on half-metre grids.

Cut shape uses the 35% local relief contour, independent of the plane fit.
Fit and sample heights on the original TINs. Each report lists excluded cases.
"""
from ramp import *
from alternatives import coordinates
from local import group
from scipy.ndimage import gaussian_filter as gf
def sources():
 rows=[];arr=[]
 def add(name,site,label,z):
  a,b=np.array(z.shape)//2
  rows.append([name,site,label]);arr.append(z[a-39:a+40,b-39:b+40])
 f=array('local-reference.npz')
 for r in readf('local-reference.csv'):
  k=r['id'];y=r['year']
  if k=='R6':continue
  add(group(k)+y,'Kunda' if k[0]!='R' else 'Toolse',k,f[k+'_'+y])
 f=array('finland.npz')
 for kind,loc in [('military','fikores.csv'),('field','fiagres.csv')]:
  for i,(r,z)in enumerate(zip(readf(loc),f[kind])):
   if r['group']=='Pelto':continue
   add(r['group'],r['site'],i,z)
 for i,(r,z) in enumerate(zip(readf('vehicle.csv'),array('vehicle.npz')['z'])):
  # Reject a sparsely supported coastal edge. Keep its metadata.
  if float(r['density'])<.1:continue
  add('Vehicle',r['site'],i,z)
 f=array('alternatives.npz')
 for r in readf('alternatives.csv'):
  src,x,y=coordinates(r);x=round(x);y=round(y)
  v=f[src]
  add(r['group']+r['year'],r['group'],r['id'],v[y-40:y+41,x-40:x+41])
 return rows,np.stack(arr)
def metric(z,h,r,level=.35):
 c=len(z)//2;w=round(2*r)
 y,x=np.unravel_index(h[c-w:c+1+w,c-w:c+1+w].argmin(),(2*w+1,2*w+1))
 y+=c-w;x+=c-w
 lo=-h[y,x]
 if lo<.22:return None,'shallow'
 labels,_=label(h<-level*lo)
 ok=binary_fill_holes(labels==labels[y,x])
 i,j=np.where(ok)
 if (np.max(np.abs(i-y))>=24) or (np.max(np.abs(j-x))>=24):return None,'edge'
 if len(i)<8:return None,'small'
 cx=(j.mean()-c)*.5;cy=(c-i.mean())*.5
 box=cv.minAreaRect(np.float32(np.c_[(j-c)*.5,(c-i)*.5]))
 _,(width,length),angle=box
 if width>length:length,width=width,length;angle+=90
 length+=.5;width+=.5
 az=(180-angle)%180
 u,v=np.meshgrid(np.arange(-c,c+.1)/2,np.arange(c,-c-.1,-1)/2)
 a,b=plan(z,u-cx,v-cy,9,15)
 miss=np.median(abs(a[(np.hypot(u-cx,v-cy)>=9)&(np.hypot(u-cx,v-cy)<=15)]))
 a=gf(a,.55)
 # Sample a 1.5 m strip. Orient by the smaller crest at either end.
 d=np.arange(-10.,10.01,.10)
 pp=line(a,(cx,cy),az,2,d,np.arange(-.75,.76,.10))
 scale=min(9.9,length/2+3.5)
 fp=pp[(d>=0)&(d<=scale)].max();bp=pp[(d<=0)&(d>=-scale)].max()
 if fp>bp:az+=180
 cr=abs(fp-bp)
 vals=[(x-c)/2,(c-y)/2,lo,len(i)*.25,length,width,length/width,az,cr,min(fp,bp),max(fp,bp),miss,np.linalg.norm(b[:2])*100,-np.percentile(a[ok],5)]
 test=longitudinal(a,2,az,1.5,(cx,cy))
 if test is None:return vals+[np.nan]*len(cols),'no_transect'
 return vals+test[2],'ok'
def run():
 OUT.mkdir(exist_ok=True)
 rows,z=sources();h=relief(z)
 fields='dx dy low area box_L box_W aspect bearing crest_difference near_crest far_crest ground_mad grade_pc depth5'.split()+cols
 log=[];sg=[]
 for r0,level in [(2,.35),(1,.35),(3,.35),(2,.25),(2,.50)]:
  for v,raw,g in zip(rows,z,h):
   name,site,num=v
   r=r0 if name!='Sikonummi' else 0
   data,result=metric(raw,g,r,level)
   log.append([*v,r0,level,result,*np.round(data if data is not None else [np.nan]*len(fields),5)])
  for name in dict.fromkeys(v[0] for v in rows):
   values=[v for v in log[-len(z):]if v[0]==name]
   i=np.array([v[5]=='ok' for v in values]);s=np.array([v[6:]for v in values],float)
   for select in ['terrain','good','slot']:
    a=np.isfinite(s[:,2]) if select=='terrain' else i if select=='good' else i&(s[:,6]>=1.8)
    if not a.any():continue
    def med(k):
     u=s[a,fields.index(k)]
     return np.nanmedian(u) if np.isfinite(u).any() else np.nan
    summary=[med(k) for k in fields[2:]]
    n_ramp=int((s[a,fields.index('near_minus_far')]>.10).sum())
    n_goodside=int((s[a,8]>=.15).sum())
    sg.append([name,r0,level,select,len(s),a.sum(),n_goodside,n_ramp,*np.round(summary,4)])
 csvout('axis-marks.csv','group site id radius level result'.split()+fields,log)
 csvout('axis-groups.csv','group radius level subset n kept crest_15 rise_10'.split()+fields[2:],sg)
if __name__=="__main__":run()
