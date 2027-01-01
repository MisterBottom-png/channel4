"""Independent, mixed-use German outpost controls and probable Vehendi tar site.

See the site notes and licensing details for the attribution of groups, not
individual objects. No land use was assigned solely from the fit to Kunda.
"""
from compare import *
from contrast import centred
from local import prep0,group,collect
def coordinates(row):
 # All stored height grids are 0.5 m, north-up. Positive y is north.
 tag='h' if row['group']=='Hirvasvuohppi' else 'j' if row['group'].startswith('Fig3') else 'v'+row['year']
 x0,y0={'h':(400,400),'j':(240,240)}.get(tag,(380,140))
 return tag,x0+float(row['dx'])*2,y0-float(row['dy'])*2
def examples():
 e=readf('alternatives.csv');z=array('alternatives.npz')
 arr={t:relief(a[None])[0] for t,a in z.items()}
 grids=[]
 for r in e:
  tag,x,y=coordinates(r)
  h=arr[tag]
  x,y=round(x),round(y)
  grids.append(h[y-44:y+45,x-44:x+45])
 return e,np.stack(grids)
def one(grids,buffer):
 a,dx,dy=zip(*(cut(h,round(2*buffer)) for h in grids))
 a=np.stack(a);p,s=profiles(a)
 return a,p,s,np.c_[dx,dy]
def run():
 OUT.mkdir(exist_ok=True)
 arr,entries=prep0()
 xs=[];sets0=[]
 for y in [2022,2018]:
  ys=[v['id'] for v in entries if v['year']==str(y)]
  keys=np.array([group(k) for k in ys])
  for g in 'ANGLT':
   lab=g+str(y)
   for k in np.array(ys)[keys==g]:
    xs.append(collect(arr,k+'_'+str(y),2)[1]);sets0.append(lab)
 targets=np.array(xs);labels=np.array(sets0);ordered=list(dict.fromkeys(sets0))
 e,z=examples()
 details=[];summary=[]
 selections={k:np.array([r['group']==k for r in e]) for k in ['Hirvasvuohppi','Fig3','Fig3-latrine','Vehendi','Crossing']}
 for cutoff in [16,18,20,22]:
  selections['H'+str(cutoff)]=np.array([float(r['radius'] or 0)>=cutoff for r in e])
 for buffer in [0,1,2,3]:
  a,p,s,sh=one(z,buffer)
  uv=pairs(p,targets)
  ua=pairs(p-p.mean(2,keepdims=True),targets-targets.mean(2,keepdims=True))
  good=s[:,4]==1
  for i,r in enumerate(e):
   details.append([r['group'],r['id'],r['year'],buffer,*sh[i],*np.round(s[i],4),*[round(np.median(uv[i,labels==k,0]),4)for k in ordered]])
  for name,ok in selections.items():
   for y in sorted(set(np.array([r['year']for r in e])[ok])):
    m=ok&np.array([r['year']==y for r in e]);m2=m&good
    res=np.median(s[m2,:3],0) if m2.any() else np.full(3,np.nan)
    scores=[]
    for mat in [uv,ua]:
     for j in [m,m2]:
      scores+=([np.median(mat[j][:,labels==k,0]) for k in ordered] if j.any() else [np.nan]*len(ordered))
    summary.append([name,y,buffer,m.sum(),m2.sum(),*np.round(res,5),*np.round(scores,5)])
 csvout('alternative-marks.csv','group id year recenter_m dx dy low area bank edge resolved'.split()+ordered,details)
 csvout('alternative-groups.csv','group year recenter_m n resolved med_low med_area med_bank'.split()+[prefix+k for prefix in ['all_','resolved_','angular_','angular_resolved_']for k in ordered],summary)
if __name__=='__main__':run()
