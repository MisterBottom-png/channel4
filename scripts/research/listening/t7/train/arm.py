"""Export a descriptive arm with its own coarse development thresholds.
usage: arm.py ROOT OUTDIR RUN[,RUN...]"""
import sys,os,torch
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from choose import restore,curves,best,GRID
from develop import Dev
from export import pack
torch.set_num_threads(1);root,out,names=sys.argv[1:4];sets={}
for name in names.split(','):
    net,A=restore(root,name);k=A.get('pack','pack');d=sets.setdefault(k,None) or sets.__setitem__(k,Dev(root,k)) or sets[k];s,g=best(curves(d,d.activations(net,torch,A.get('zero')),[0,1,2]))
    # A masked plane is exported as zero weights, so one reader serves all arms.
    if A.get('zero') is not None:
        with torch.no_grad():net.c1.weight[:,A['zero']]=0
    with torch.no_grad():b,i=pack(net,[float(GRID[j]) for j in g],k[5:] or 'mean')
    open(f'{out}/{name}.t7','wb').write(b);print(name,i['total'],[float(GRID[j]) for j in g],round(float(s),2),flush=True)
