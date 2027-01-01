"""Check historical placement hypotheses, using existing 2019/2021 site coordinates.
Fit a fixed 70-yard square and regular rings (free radius). No function labels inferred.
"""
from pathlib import Path
import numpy as np
from itertools import combinations
import csv
D=Path(__file__).resolve().parent
def read(p):
 with open(D/p,encoding='utf-8-sig',newline='')as f:return list(csv.DictReader(f))
p={r['id']:complex(float(r['easting']),float(r['northing'])) for r in read('../data/centres.csv')}
def fit(a,n,side=0,fixed=None):
 # A complex rotation and translation, with vertices in counterclockwise order.
 c=a.mean(axis=-1,keepdims=True) if fixed is None else np.full(a.shape[:-1]+(1,),fixed)
 z=a-c
 o=np.argsort(np.angle(z),axis=-1)
 unit=np.exp(2j*np.pi*np.arange(n)/n)
 b=(np.take_along_axis(z,o,axis=-1)*unit.conj()).mean(axis=-1)
 r=np.abs(b) if not side else np.full(b.shape,side/np.sqrt(2))
 model=c+r[...,None]*np.exp(1j*np.angle(b))[...,None]*unit
 x=np.take_along_axis(a,o,axis=-1)
 e=np.abs(x-model)
 return (e**2).mean(axis=-1)**.5, r, o, e, np.abs(x-np.roll(x,1,axis=-1))
def write(name,table):
 with open(D/name,'w',newline='') as f:csv.writer(f,lineterminator='\n').writerows(table)
def test():
 north=[k for k in p if k.startswith('N')]
 south=list('ABCDEF')
 slots={r['id']:complex(float(r['east']),float(r['north'])) for r in read('slot-sites.csv')
        if r['year']=='2021' and r['id'].startswith('L')}
 p.update(slots)
 allcases=[['group','model','order','rms_vertex_m','largest_vertex_error_m','radius_m','side_lengths_m','rms_over_radius']]
 for label,ids in [('N',north),('L',list(slots)),('N+L',north+list(slots)),('A-F',south),('A-G',south+['G']),('around_N6',[x for x in north if x!='N6'])]:
  for n,s in [(4,70*.9144),(4,0),(5,0),(6,0)]:
   if label in ('N+L','L') and not s:continue
   if n==5 and label!='around_N6':continue
   if n==4 and not s and label=='around_N6':continue
   mode='square64' if s else 'regular'+str(n)
   names=np.array(list(combinations(ids,n)))
   a=np.array([[p[k]for k in q] for q in names])
   rm,r,o,e,l=fit(a,n,s,p['N6'] if label=='around_N6' else None)
   rank=rm if s else rm/r
   best=np.argmin(rank)
   for i in np.argsort(rank):
    row=[label,mode,' '.join(names[i][o[i]]),round(rm[i],2),round(max(e[i]),2),round(r[i],2),' '.join('%.1f'%j for j in np.roll(l[i],-1)),round(rm[i]/r[i],4)]
    if i==best:print(*row)
    allcases.append(row)
 write('layouts.csv',allcases)
 a=np.array([p[k]for k in north])
 print('distances to centroid',sorted(zip(np.round(abs(a-a.mean()),1).tolist(),north)))
 print('from N6',sorted(zip(np.round(abs(a-p['N6']),1).tolist(),north)))
 for year in ['2019','2021']:
  L=[r for r in read('slot-banks.csv')if r['year']==year and r['id'].startswith('L')]
  print(year,len(L),np.round([[min(q),np.median(q),max(q)]for q in [[float(r[k])for r in L]for k in ['length','width','depth']]],2).tolist())
if __name__=='__main__':test()
