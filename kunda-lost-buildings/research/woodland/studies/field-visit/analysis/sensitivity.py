from gaps import *
from itertools import product
def run():
 rows=[]
 for k in ids:
  for yr in [2019,2021]:
   n=[0,0,0]
   for width,sm,step in product([.6,.8,1.], [1.5,2.,3.],[.8,1.,1.2]):
    h,a,*_=rays(k,yr,width,sm,True,step)
    for hc,sc in product([.2,.25,.3],[30,35,40]):
     ok=(h<hc)&(a<sc); ar=arcs(ok)
     retained=[q for q in ar if q[2]>=3]
     j=len(retained);n[min(2,j)]+=1
     z=max(retained,key=lambda q:q[2]) if j else (None,None,0)
     rows.append([k,yr,width,sm/10,step,hc,sc,j,*z])
   print(k,yr,'0/1/2+',*n,flush=True)
 with open('sensitivity.csv','w') as f:
  w=csv.writer(f);w.writerow(['id','year','strip_m','smooth_m','slope_base_m','crest_limit_m','slope_limit_deg','n_sectors_3deg_min','start','end','width']);w.writerows(rows)
if __name__=="__main__":run()
