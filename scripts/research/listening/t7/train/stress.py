"""Development score when every recording gets a random smooth equalizer.
The level plane moves by the filter, novelty barely changes. Thresholds stay.
usage: stress.py ROOT RUN[,RUN...] [dB]"""
import sys,numpy as np,torch
from develop import Dev
from choose import restore,curves,best,panel,score
torch.set_num_threads(1);root=sys.argv[1];dB=float(sys.argv[3]) if len(sys.argv)>3 else 5.;sets={}
for name in sys.argv[2].split(','):
    net,A=restore(root,name);k=(A.get('pack','pack'),A.get('planes',2));d=sets.setdefault(k,None) or sets.__setitem__(k,Dev(root,*k)) or sets[k]
    s,g=best(curves(d,d.activations(net,torch,A.get('zero')),[0,1,2]));keep=[i['x'] for i in d.items];rng=np.random.default_rng(5)
    for i in d.items:
        q=np.interp(np.arange(40),np.linspace(0,39,7),rng.normal(0,dB/6.02,7))
        # A moving or per-band reference removes a fixed filter exactly.
        if k[0]=='pack-whole':i['x']=i['x'].astype('f4');i['x'][:,0]=i['x'][:,0]+(q-q.mean())*.5*20
    p=panel(curves(d,d.activations(net,torch,A.get('zero')),[0,1,2]),g);print(name,'clean %.2f'%s,'filtered %.2f'%score(p),{a:round(float(b),2) for a,b in p.items()},flush=True)
    for i,x in zip(d.items,keep):i['x']=x
