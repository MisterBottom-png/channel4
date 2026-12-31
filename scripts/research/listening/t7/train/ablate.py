"""One development table for every arm on the same clock and scorer.
usage: ablate.py ROOT OUT.json RUN[,RUN...]   (one process per run)"""
import sys,os,json,numpy as np,torch
from concurrent.futures import ProcessPoolExecutor
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from develop import Dev,PANELS
from choose import restore,curves,best,panel,GRID,score
from events import f1
from export import pack
def one(a):
    root,name=a;torch.set_num_threads(1);net,A=restore(root,name);d=Dev(root,A.get('pack','pack'),A.get('planes',2));acts=d.activations(net,torch,A.get('zero'));cl=[0,1,2] if A['outs']==3 else [1,2]
    C=curves(d,acts,cl);s,g=best(C,cl);p=panel(C,g);D=curves(d,acts,cl,.025);r=lambda v:round(float(v),2)
    return name,dict(score=r(s),bytes=len(pack(net,[0,0,0])[0]) if A['bits'] else None,weights=net.count()[1],step=A['bits'],steps=A['steps'],thresholds=[float(GRID[i]) if k in cl else None for k,i in enumerate(g)],**{k:r(v) for k,v in p.items()},mix25=r(panel(D,g)['mix']),neuro25=r(panel(D,g)['neuro']),classes={n:[r(f1(*C[k,g[k],w,:3].sum(0) if isinstance(w,slice) else C[k,g[k],w,:3])) for k in range(3)] for n,w in (('mix',0),('neuro',2),('hist',slice(3,6)))})
if __name__=='__main__':
    root,out,names=sys.argv[1:4];T=json.load(open(out)) if os.path.exists(out) else {}
    if 'T6' not in T:
        d=Dev(root);c=d.count([i['t6'] for i in d.items]);where=[next(j for j,p in enumerate(PANELS) if i['set'].startswith(p)) for i in d.items];C=np.zeros((3,1,len(PANELS),4))
        for i,w in enumerate(where):
            for k in range(3):C[k,0,w]+=[*c[i,k],0 if d.items[i]['truth_all'] else c[i,k,1]]
        p=panel(C,(0,0,0));T['T6']=dict(score=round(float(score(p)),2),**{k:round(float(v),2) for k,v in p.items()},classes={n:[round(float(f1(*(C[k,0,w,:3].sum(0) if isinstance(w,slice) else C[k,0,w,:3]))),2) for k in range(3)] for n,w in (('mix',0),('neuro',2),('hist',slice(3,6)))})
    with ProcessPoolExecutor(int(os.environ.get('JOBS','2'))) as e:
        for n,v in e.map(one,[(root,n) for n in names.split(',') if n not in T]):T[n]=v;print(n,v['score'],v['bytes'],v['mix'],v['neuro'],v['hist'],v['fp_hist'],flush=True)
    json.dump(T,open(out,'w'),indent=1)
