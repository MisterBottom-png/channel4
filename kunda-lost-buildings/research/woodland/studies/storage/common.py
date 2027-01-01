from main import *
import json
from coarse_lib import *
def normalized(z):
 a=z-z.mean(1,keepdims=True)
 return a/np.linalg.norm(a) if np.linalg.norm(a) else a*0
def run():
 patches=dict(np.load('patches.npz'));info=json.load(open('info.json'));rows=[]
 pp,stats=profiles(np.array(list(patches.values())))
 vals=pairs(pp,pp[:2])
 for i,(k,h) in enumerate(patches.items()):
  q=summary(h)
  a=metrics(q,.5,.8) if q else [np.nan]*7
  p=pp[i]
  c=np.fft.irfft(np.fft.rfft(p,axis=1)*np.fft.rfft(pp[0],axis=1).conj(),axis=1).sum(axis=0).argmax()
  asym=(normalized(np.roll(p,-int(c),axis=1))*normalized(pp[0])).sum()
  rows.append(dict(site=k,group=info[k]['group'] if k in info else 'N3',depth_response=stats[i,0],area35=stats[i,1],crest=stats[i,2],unclipped=1-stats[i,3],accepted=int(bool(q)),sectors=a[4],az=a[5],width=a[6],r22=vals[i,0,0],RMSE22=vals[i,0,1],asym22=asym,r18=vals[i,1,0],RMSE18=vals[i,1,1]))
 writeout('coarse.csv',rows)
 for labelname in ['N3','Skogby','EE','Sikonummi','Jarvekula','Hindaste','Kolgumae']:
  r=[o for o in rows if (labelname=='EE' and o['group'] not in ['N3','Skogby','Sikonummi']) or o['group']==labelname]
  qr=[o for o in r if o['accepted']]
  print(labelname,len(r),len(qr),sum(o['sectors']==1 for o in qr),np.round([np.nanmedian([o[v] for o in r]) for v in ['r22','RMSE22','asym22','r18']],3),'acc.',np.round([np.nanmedian([o[v] for o in qr]) for v in ['area35','crest','depth_response','r22','r18']],3))
  for o in sorted(r,key=lambda o:-o['r22'])[:(6 if labelname=='Skogby' else 3)]:print(' ',o['site'],np.round([o[v] for v in ['area35','crest','depth_response','r22','RMSE22','asym22','r18','sectors','az','width']],3))
if __name__=='__main__':run()
