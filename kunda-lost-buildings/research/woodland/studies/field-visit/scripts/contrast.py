"""Diagnose why two local relief signatures can correlate. Run alongside compare.py.

No formal hypothesis tests. Groups, controls and thresholds were explored after
seeing the target. Each row or score describes a landscape rather than a probability.
"""
from compare import *
def centred(h):
 # component and profile diagnostics for already centred relief patches
 p,v=profile(h)
 a,area,b,c,ok=v
 if ok!=1.:return [a,area,b,np.nan,np.nan,np.nan,np.nan,np.nan]
 lab,_=label(h<-.35*a)
 yy,xx=np.where(lab==lab[24,24]);cov=np.cov(np.c_[xx,yy].T,bias=True)+np.eye(2)/12
 e=np.linalg.eigvalsh(cov);stretch=np.sqrt(e[-1]/e[0])
 ctr=np.array([yy.mean(),xx.mean()])
 radius=np.hypot(*np.indices(h.shape)-ctr[:,None,None])/2
 m=radius<=8
 positive=np.maximum(h[m],0).sum()*.25;negative=np.maximum(-h[m],0).sum()*.25
 av=p.mean(-1,keepdims=True)
 asym=1-(av**2).sum()*72/(p**2).sum()
 return [a,area,b,stretch,positive,negative,asym,1]
def empirical():
 u,flags,(a,g,site,z,r0,p1,s,sh)=make()
 tests=['A2022','N2022','A2018','N2018','Skogby','Soviet','Soviet resolved','Finnish','Sikonummi','EE potatoes','EE 5','EE military','Jarvekula','Kolgumae','Sesniki','Lauga','Erastvere','Kinksi','Pikasilla','Voika','Poland']
 pt={k:profiles(h) for k,h in u.items() if k in tests}
 rows=[];rat=[];matched=[]
 for k in tests:
  p,v=pt[k];ok=v[:,4]==1
  X=np.array([centred(h) for h in u[k]])[ok]
  med=np.median(X[:,:7],0)
  rows.append([k,len(p),len(X),*np.round(med,5)])
  if k in names:continue
  # all pairs against A-F and North, compare before/after subtracting angular mean at each radius
  for t in names:
   y,_=pt[t]
   full=pairs(p,y);res=pairs(p-p.mean(2,keepdims=True),y-y.mean(2,keepdims=True))
   ans=[np.median(w[m,:,j]) for m in [slice(None),ok] for w in [full,res] for j in [0,1]]
   rat.append([k,t,len(p),int(ok.sum()),*np.round(ans,5)])
   for tag,mask in [('resolved',ok),('depth',ok&(v[:,0]>=.6)),('area',ok&(v[:,1]>=15)),('both',ok&(v[:,1]>=15)&(v[:,0]>=.6))]:
    if not mask.sum():continue
    scores=full[mask];amask=res[mask]
    matched.append([k,t,tag,len(scores),*np.round([np.median(scores[:,:,0]),np.median(scores[:,:,1]),np.median(amask[:,:,0]),np.median(amask[:,:,1])],5)])
 csvout('size-check.csv',['group','n','resolved','centre_depth','area','crest','elongation','above','below','asymmetric_energy_fraction'],rows)
 csvout('angular-check.csv',['group','target','n','resolved',*[b+q+j for b in ['all_','resolved_'] for q in ['full_','angular_'] for j in ['r','rmse']]],rat)
 csvout('size-subsets.csv',['group','target','cut','n','r','rmse','angular_r','angular_rmse'],matched)
 # Compare ideal smooth depressions, not measured natural or archaeological reference examples.
 yy,xx=np.mgrid[-27:27.01:.5,-27:27.01:.5]
 radius=np.hypot(xx,yy);synth=[]
 for sig in [1,1.5,2,2.5,3,3.5]:
  smooth=-np.exp(-.5*(radius/sig)**2)
  a=cut(relief(smooth[None])[0],0)[0];r,_=profiles([a])
  for t in names:
   y=pt[t][0]
   z=pairs(r,y)[0,:,0]
   synth.append([t,sig,*np.round([sig*np.sqrt(8*np.log(2)),z.min(),np.median(z),z.max()],5)])
 csvout('round-check.csv',['group','sigma','fwhm_raw','min_r','median_r','max_r'],synth)
 # Check distance in regional reference samples. Show median of group medians per site.
 rows=[]
 for t in names:
  y=pt[t][0]
  for k in ['EE potatoes','EE 5','EE military','Soviet','Finnish','Skogby','Sikonummi']:
   if k in sets: units={q:u[q] for q in sets[k]}
   else:
    mask=flags[k];units={str(i):r0[mask&(site==i)] for i in np.unique(site[mask])}
   scores=[]
   for name,h in units.items():
    p,_=profiles(h);values=pairs(p,y);med=np.median(values[:,:,0]);scores.append(med)
    rows.append([t,k,name,len(p),round(float(med),5)])
   rows.append([t,k,'median across sites',len(scores),round(float(np.median(scores)),5)])
 csvout('site-check.csv',['target','group','site','n','r'],rows)
if __name__=='__main__':
 OUT.mkdir(exist_ok=True)
 empirical()
