"""Does the borrowed T6 clock limit T7? Same activations, several clocks.
usage: clock.py ROOT RUN"""
import sys,numpy as np,torch
from events import clock
from develop import Dev
from choose import restore,curves,best,panel
torch.set_num_threads(1);root,name=sys.argv[1:3];net,A=restore(root,name);d=Dev(root,A.get('pack','pack'));acts=d.activations(net,torch)
for name,gap in (('T6 candidates',0),('T6 + gaps over 15 ms',3),('T6 + gaps over 20 ms',4),('T6 + gaps over 30 ms',6),('network frames',None)):
    for i in d.items:i['cand']=np.arange(i['n'])*2 if gap is None else clock(i['old'],i['n'],gap)
    C=curves(d,acts,[0,1,2]);s,g=best(C);p=panel(C,g);q=panel(curves(d,acts,[0,1,2],.025),g)
    print(name.ljust(21),'score %.2f'%s,{k:round(float(v),2) for k,v in p.items()},'±25 ms',{k:round(float(q[k]),2) for k in ('mix','neuro','hist')},flush=True)
