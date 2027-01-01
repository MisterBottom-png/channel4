"""Recompute the Kunda comparison tables using only the supplied terrain arrays.
Run from any directory with Python 3, numpy and scipy. Writes into ./results.
"""
from pathlib import Path
import numpy as np
from scipy.ndimage import gaussian_filter, label, map_coordinates
from scipy.spatial import cKDTree
import csv
D=Path(__file__).resolve().parents[1]/'data'
OUT=Path('results')
names=['A2022','N2022','A2018','N2018']
sets={'EE potatoes':['Lauga','Hindaste','Mustametsa','Magasimaa','Nohipalo','Jarvekula','Kolgumae','Sesniki'],
      'EE 5':['Lauga','Hindaste','Mustametsa','Magasimaa','Nohipalo'],
      'EE military':['Erastvere','Kinksi','Voika','Pikasilla']}
def readf(name):
 with open(D/name,encoding='utf-8') as f:return list(csv.DictReader(f))
def array(name):
 with np.load(D/name) as f:return {k:f[k].astype(float) for k in f.files}
def csvout(name,fields,rows):
 with open(OUT/name,'w',encoding='utf-8',newline='') as f:
  w=csv.writer(f);w.writerow(fields);w.writerows(rows)
def relief(grid):
 return gaussian_filter(grid,(0,1,1))-gaussian_filter(grid,(0,8,8))
def cut(z,r):
 v=len(z)//2;h=z[v-r:v+r+1,v-r:v+r+1]
 yy,xx=np.unravel_index(h.argmin(),h.shape);yy-=r;xx-=r
 return z[v+yy-24:v+yy+24,v+xx-24:v+xx+24],xx/2,-yy/2
def profile(h):
 # Contiguous region below 35% of local depth. Keep the centre for missing signals.
 a=h[24,24];row=col=24;area=np.nan;edge=True
 if a<0:
  lab,_=label(h<.35*a);yy,xx=np.where(lab==lab[24,24]);row=yy.mean();col=xx.mean()
  edge=bool(np.any((xx==0)|(xx==47)|(yy==0)|(yy==47)));area=len(yy)*.25
 w=np.arange(.5,16.)[:,None];az=np.arange(72)*np.pi/36
 p=map_coordinates(h,[row-w*np.cos(az),col+w*np.sin(az)],order=1,mode='nearest')
 bank=float(np.median(p.max(0)))
 r=(p-(p*w).sum()/(w.sum()*72))*np.sqrt(w)
 return r,[-a,area,bank,float(edge),float((a<=-.22) and not edge)]
def profiles(a):
 t=np.array(a);p,z=zip(*(profile(h) for h in t))
 return np.array(p),np.array(z)
def pairs(a,b):
 # Correlation and area-weighted RMSE at best rotation, no footprint or height rescaling.
 u=np.fft.rfft(a,axis=2);v=np.fft.rfft(b,axis=2).conj()
 s=np.sum(a*a,(1,2));t=np.sum(b*b,(1,2))
 ans=[]
 for i,p in enumerate(u):
  m=np.fft.irfft(np.sum(p*v,axis=1),axis=1).max(axis=1)
  ans.append(np.column_stack((m/np.sqrt(s[i]*t),np.sqrt(np.maximum(0,(s[i]+t-2*m)/(128*72))))))
 return np.stack(ans)
def prep():
 f=array('finland.npz');a=readf('fikores.csv')+readf('fiagres.csv')
 groups=np.array([v['group'] for v in a]);site=np.array([int(v['site']) for v in a])
 z=relief(np.concatenate([f['military'],f['field']]))
 return a,groups,site,z
def filt(z,g,r=2.):
 x,dx,dy=zip(*(cut(a,0 if k in ['Sikonummi','Pelto'] else round(2*r)) for a,k in zip(z,g)))
 p,s=profiles(x)
 return np.stack(x),p,s,np.c_[dx,dy]
def make():
 a,g,site,z=prep();r0,p,s,sh=filt(z,g)
 u=array('series.npz')
 for label0,l in sets.items():u[label0]=np.concatenate([u[x] for x in l])
 flags={}
 for q in ['Soviet','Finnish','Skogby','Sikonummi','Pelto']:
  m=(g==q)
  if q=='Sikonummi':m &= s[:,0]>=.22
  flags[q]=m.copy();u[q]=r0[m]
  if q!='Pelto':
   m&=s[:,4]>0;flags[q+' resolved']=m;u[q+' resolved']=r0[m]
 return u,flags,(a,g,site,z,r0,p,s,sh)
def score_all():
 OUT.mkdir(exist_ok=True)
 u,flags,detail=make()
 a,g,site,z,r0,p,s,sh=detail
 terms={q:profiles(h) for q,h in u.items()}
 ts=np.concatenate([terms[k][0] for k in names])
 slices=[slice(0,6),slice(6,15),slice(15,21),slice(21,30)]
 vals={};rows=[];perpit=[]
 def summarize(h):return [round(float(np.median(h[:,k,j])),5) for j in [0,1] for k in slices]
 for name,(r,stats) in terms.items():
  if name in names:continue
  mat=pairs(r,ts);vals[name]=mat
  rr=stats[stats[:,4]==1]
  meds=np.median(rr[:,:3],0) if len(rr) else ['','','']
  rows.append([name,len(mat),len(rr),*meds,*summarize(mat)])
  for i,t in enumerate(list("ABCDEF")+['N%d'%n for n in range(1,10)]):
   vec=mat[:,i,0]
   perpit.append([name,t,*np.round(np.percentile(vec,[25,50,75,100]),5),round(float(np.median(mat[:,i,1])),5)])
 scols=[q+tag for tag in ('_r','_RMSE') for q in names]
 csvout('summary.csv',['group','n','resolved','resolved_low','resolved_area','resolved_crest',*scols],rows)
 csvout('pit-scores.csv',['group','pit','r25','r50','r75','rmax','RMSE50'],perpit)
 # Include every military map point, including those with no equivalent low.
 frows=[];sens=[]
 for rad in (0,1,2,3,4):
  _,p1,s1,sh1=filt(z,g,rad);m1=pairs(p1,ts)
  if rad==2:
   csvout('archive-matches.csv',['index','group','site','offset_e','offset_n','low','area','bank','edge','resolved',*scols],
    ([i,g[i],site[i],*np.round(sh1[i],2),*np.round(s1[i],4),*summarize(m1[i:i+1])] for i in range(len(p1))))
  for k in flags:
   q=flags[k]
   if k.endswith(' resolved') or k=='Pelto':continue
   sel=q&(s1[:,4]>0)
   # Each site has equal weight in the grouped statistic. Avoid treating the pair count as independent evidence.
   msite=[summarize(m1[q&(site==j)]) for j in np.unique(site[q])]
   sens.append([rad,k,int(sum(q)),int(sum(sel)),*summarize(m1[q]),*summarize(m1[sel])[:4],*np.median(msite,axis=0)[:4]])
 csvout('position-sensitivity.csv',['half_box_m','group','n','resolved',*scols,*['resolved_'+q for q in scols[:4]],*['site_median_'+q for q in scols[:4]]],sens)
 base=readf('sparse-index.csv'); patches=array('sparse.npz')['patches'];sp,ss=profiles(patches)
 assert len(patches)==len(base)==720
 main=['Soviet','Soviet resolved','Finnish','Skogby','Sikonummi','Sikonummi resolved','EE potatoes','EE 5','Jarvekula','Kolgumae','EE military','Erastvere','Voika','Kinksi','Pikasilla','Poland']
 hl=[*main];arr=np.stack([np.median(pairs(sp,terms[n][0]),axis=1) for n in main],axis=1)
 csvout('sparse-results.csv',['year','pit','trial','density',*hl],
  ([q['year'],q['pit'],q['trial'],q['realised_density'],*np.round(h[:,0],5)] for q,h in zip(base,arr)))
 for group in ('A-F','N1-9'):
  sel=np.array([b['pit'].startswith('N')==(group=='N1-9') for b in base])
  z=arr[sel,:,0]
  print(group,sel.sum(),'median of trial-wise correlations',dict(zip(hl,np.median(z,axis=0).round(3).tolist())))
  for test in ('Sikonummi','Jarvekula','EE potatoes'):
   print('  Soviet sites above',test,int(np.sum(z[:,0]>z[:,hl.index(test)])),'of',sel.sum())
if __name__=='__main__':score_all()
