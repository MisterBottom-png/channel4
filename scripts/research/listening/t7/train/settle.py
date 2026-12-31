"""Fine threshold choice on the 1/32 grid stored in the file, development only.
Prints the chosen cuts, the surface around them and the drumless exposure.
usage: settle.py ROOT RUN [OUT.t7]"""
import sys,os,json,hashlib,numpy as np,torch
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
import choose
from develop import Dev
from export import pack
torch.set_num_threads(1);root,name=sys.argv[1:3];net,A=choose.restore(root,name);d=Dev(root,A.get('pack','pack'));acts=d.activations(net,torch)
base=choose.score;choose.score=lambda p:base(p,5)
C=choose.curves(d,acts,[0,1,2]);s,g=choose.best(C);center=[float(choose.GRID[i]) for i in g]
empty=sum(1 for i in d.items if not i['truth_all'] and i['set'] in('probe-first','probe-broad','probe-noise'));print('coarse',round(s,2),center,'drumless control clips on development',empty)
choose.GRID=np.arange(-9,10)/32
fine=[choose.curves(d,[a-np.array([[round(c*32)/32 for c in center]]) for a in acts],[0,1,2])];s,g=choose.best(fine[0])
# Prefer the middle of the plateau within 0.05 of the best score.
import itertools
top=[q for q in itertools.product(range(len(choose.GRID)),repeat=3) if choose.score(choose.panel(fine[0],q))>=s-.05];mid=np.mean(top,0);g=min(top,key=lambda q:np.abs(np.array(q)-mid).sum())
cuts=[round(c*32)/32+float(choose.GRID[i]) for c,i in zip(center,g)];p=choose.panel(fine[0],g);print('fine best %.2f, chosen %.2f from a plateau of %d'%(s,choose.score(p),len(top)),cuts,{k:round(float(v),2) for k,v in p.items()})
if len(sys.argv)>3:
    with torch.no_grad():b,i=pack(net,cuts,A.get('pack','pack')[5:] or 'mean')
    open(sys.argv[3],'wb').write(b);print(i,hashlib.sha256(b).hexdigest())
