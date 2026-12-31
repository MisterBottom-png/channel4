"""Cutoffs under the STRICT.md rule. usage: strict.py ROOT RUN [OUT.t7]   env SHARE=.5 share of T6 false hits allowed on mixtures"""
import sys,os,itertools,json,hashlib,numpy as np,torch
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
import choose
from develop import Dev,PANELS
from events import f1
from export import pack
SHARE=float(os.environ.get('SHARE','.5'));torch.set_num_threads(1);root,name=sys.argv[1:3];net,A=choose.restore(root,name);d=Dev(root,A['pack'],A['planes'],tail=10);acts=d.activations(net,torch)
w=np.array([next(j for j,p in enumerate(PANELS) if i['set'].startswith(p)) for i in d.items]);c6=d.count([i['t6'] for i in d.items]);ref=np.stack([c6[w==j].sum(0) for j in range(len(PANELS))])
false=lambda c:c[...,1]-c[...,0];M6=false(ref[0]);N6=false(ref[2]).sum();H6=false(ref[3:6]).sum();R6=ref[0,0,0]/ref[0,0,2]
def solve(C):
    """All cutoff triples that meet the rule, best first."""
    n=len(choose.GRID);mix=C[:,:,0]+0;fm=false(mix);ok=[[g for g in range(n) if fm[k,g]<=SHARE*M6[k] and (k or mix[0,g,0]/mix[0,g,2]>=R6)] for k in range(3)];out=[]
    neu,his=C[:,:,2],C[:,:,3:6].sum(2)
    for g in itertools.product(*ok):
        t=sum(neu[k,g[k]] for k in range(3));h=sum(his[k,g[k]] for k in range(3))
        if t[1]-t[0]>.75*N6 or h[1]-h[0]>.75*H6 or h[3]>5:continue
        m=sum(mix[k,g[k]] for k in range(3));out.append((.6*f1(*m[:3])+.4*f1(*t[:3]),g))
    return sorted(out,reverse=True)
choose.GRID=np.arange(-88,65,4)/32;C=choose.curves(d,acts,[0,1,2]);s=solve(C)
if not s:
    n=len(choose.GRID);g=[next(i for i in range(n) if false(C[k,i,0])<=SHARE*M6[k]) for k in range(3)];h=[int(false(C[k,g[k],3:6]).sum()) for k in range(3)];print(name,'no cutoffs meet the rule. Kicks found at half of T6 false kicks %.1f, T6 %.1f, control false hits'%(100*C[0,g[0],0,0]/C[0,g[0],0,2],100*R6),h,'limit',.75*H6);sys.exit()
center=[choose.GRID[i] for i in s[0][1]];choose.GRID=np.arange(-6,7)/32;F=choose.curves(d,[a-np.array([center]) for a in acts],[0,1,2]);s=solve(F);best=s[0][0];top=[g for v,g in s if v>=best-.05];mid=np.mean(top,0);g=min(top,key=lambda q:np.abs(np.array(q)-mid).sum())
cuts=[float(center[k]+choose.GRID[g[k]]) for k in range(3)];p=choose.panel(F,g);row=lambda j:[int(false(F[k,g[k],j]).sum()) for k in range(3)];rec=lambda c:[round(100*c[k][0]/c[k][2],1) for k in range(3)]
print(name,'strict score %.2f'%dict((q,v) for v,q in s)[g],'cuts',cuts,'F1',{k:round(float(p[k]),2) for k in ('mix','neuro','hist')},'drumless',int(p['fp_hist']))
for lab,j in (('mix',[0]),('neuro',[2]),('control',[3,4,5])):print('  ',lab,'false kick/snare/cymbal',row(j),'T6',false(ref[j]).sum(0).astype(int).tolist(),' found',rec([F[k,g[k]][j].sum(0) for k in range(3)]),'T6',rec(ref[j].sum(0)))
if len(sys.argv)>3:
    with torch.no_grad():b,i=pack(net,cuts,A['pack'][5:] or 'mean')
    open(sys.argv[3],'wb').write(b);print(i,hashlib.sha256(b).hexdigest())
