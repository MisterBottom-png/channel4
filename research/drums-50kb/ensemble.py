"""How good is the average of several of our networks? (Not a candidate: it is over 50 KB. It shows what a teacher could add.)
usage: python ensemble.py DATA pre|cv RUN:SEED RUN:SEED ..."""
import sys,json
import numpy as np,torch,evalu
from net import load
from pathlib import Path
torch.set_num_threads(1);D,kind,*R=sys.argv[1:];dev=evalu.Dev(D);F=json.loads(Path('folds.json').read_text())['folds']
run0=evalu.run
def many(nets,xs):
    P=[run0(n,xs) for n in nets];return [np.mean([p[i] for p in P],0) for i in range(len(xs))]
evalu.run=many;so={};co=[]
for i,f in enumerate(F if kind=='cv' else [sum(F,[])]):
    nets=[load(f"{D}/runs/{r.split(':')[0]}/{'fold%d'%i if kind=='cv' else 'pre'}-{r.split(':')[1]}.bin")[0] for r in R];so.update(dev.mdb(nets,f));co.append(dev.clip(nets))
r=evalu.report(evalu.tables(so,co));print(R,{k:(round(v,2) if isinstance(v,float) else v) for k,v in r.items() if k in('score','drum','mix','clips','fpm','classes','cut')},'free',round(r['free']['score'],2))
