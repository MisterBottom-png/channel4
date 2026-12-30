import sys,os,json,numpy as np
sys.path.insert(0,os.path.dirname(__file__))
from scenes import pack
src,out,fold,shard=sys.argv[1:5]
rows=json.load(open(f'{src}/probes-{fold}-{shard}.json'));x=np.memmap(f'{src}/probes-{fold}-{shard}.i16','<i2','r');f=[];meta=[];at=0
for r in rows:
    z=pack(np.asarray(x[r['at']:r['at']+r['n']],'f4')/32000*1.5);f.append(z);meta.append(dict(set='probe-'+r['set'],kit='param',mode=r['set'],seed=r['seed'],at=at,n=len(z),samples=r['n'],wave=r['at'],truth=[[t,k,100] for k,t in sorted(r['truth'],key=lambda e:e[1])]));at+=len(z)
np.concatenate(f).tofile(f'{out}/probe-{fold}-{shard}.f16');json.dump(meta,open(f'{out}/probe-{fold}-{shard}.json','w'));print(fold,shard,len(meta),round(at/360000,2))
