"""Calibrate one threshold per class on development panels and print the table.
usage: choose.py ROOT RUN[,RUN...] [--k]   (--k keeps T6 kicks)
Objective: mean of the mixture and neurofunk F1, minus a penalty when the
parametric control falls under 91 or drumless calls exceed T6's own count."""
import sys,os,json,itertools,numpy as np,torch
sys.path.insert(0,os.path.dirname(__file__))
from net import Net
from develop import Dev,PANELS
from events import pick,matched,f1,SEP,SLOPE
from export import pack
GRID=np.round(np.arange(-3.2,1.81,.2),2)
def restore(root,name):
    d=torch.load(f'{root}/runs/{name}.pt');n=Net(**d['cfg']);n.load_state_dict(d['state']);n.bits(d['args']['bits']);n.eval();return n,d['args']
def curves(dev,acts,classes,tol=.05,sep=SEP,slope=SLOPE):
    """class x grid x panel x (matched, detected, reference, drumless detected)"""
    C=np.zeros((3,len(GRID),len(PANELS),4));where=[next(j for j,p in enumerate(PANELS) if it['set'].startswith(p)) for it in dev.items]
    for i,(it,a) in enumerate(zip(dev.items,acts)):
        w=where[i];empty=not it['truth_all']
        for k in range(3):
            r=it['truth'][k];s=it['soft'][k]
            def add(g,e):
                m=matched(r,e,tol);d=len(e)-(min(len(e)-m,matched(s,e,tol)) if len(s) and len(e) else 0);C[k,g,w]+=(m,d,len(r),d if empty else 0)
            if k in classes:
                j=classes.index(k)
                for g,th in enumerate(GRID):add(g,it['cand'][pick(a[:,j],it['cand'],th,sep[k],slope)[0]]*.005)
            else:
                for g in range(len(GRID)):add(g,it['t6'][k])
    return C
def panel(C,g):
    """pooled F1 of each reported panel for grid indices g"""
    t=sum(C[k,g[k]] for k in range(3));F=lambda v:f1(*v[:3]);h=t[3]+t[4]+t[5]
    return dict(mix=F(t[0]+t[1]*0),neuro=F(t[2]),hist=F(h),rung=F(t[6]),fp_mix=t[1,3],fp_hist=t[3,3]+t[4,3]+t[5,3],fp_rung=t[6,3])
def score(p,fp=8):return .6*p['mix']+.4*p['neuro']-2*max(0,91.-p['hist'])-.25*max(0,p['fp_hist']-fp)-.01*max(0,p['fp_mix']-60)
def best(C,free=(0,1,2)):
    R=[range(len(GRID)) if k in free else [0] for k in range(3)];b=None
    for g in itertools.product(*R):
        s=score(panel(C,g))
        if b is None or s>b[0]:b=(s,g)
    return b
def report(C,g,classes):
    p=panel(C,g);print({k:round(float(v),2) for k,v in p.items()},'thr',[float(GRID[i]) if k in classes else 't6' for k,i in enumerate(g)])
    print('   per class  mix',[round(f1(*C[k,g[k],0,:3]),1) for k in range(3)],' neuro',[round(f1(*C[k,g[k],2,:3]),1) for k in range(3)],' hist',[round(f1(*C[k,g[k],3:6,:3].sum(0)),1) for k in range(3)])
if __name__=='__main__':
    torch.set_num_threads(int(os.environ.get('OMP_NUM_THREADS','2')));root=sys.argv[1];devs={}
    for name in sys.argv[2].split(','):
        net,A=restore(root,name);key=A.get('pack','pack');dev=devs.setdefault(key,None) or devs.__setitem__(key,Dev(root,key,A.get('planes',2))) or devs[key];acts=dev.activations(net,torch,A.get('zero'));cl=[0,1,2] if A['outs']==3 else [1,2]
        for keep in ([False,True] if A['outs']==3 else [True]):
            C=curves(dev,[a[:,1:] if keep and A['outs']==3 else a for a in acts],[1,2] if keep else cl);s,g=best(C,(1,2) if keep else (0,1,2));size=len(pack(net,[0,0,0])[0]) if A['bits'] else 0;print(f"== {name} {net.count()[1]} weights, step {A['bits']}, {size} bytes  {'T6 kick' if keep else 'own kick'}  score {s:.2f}");report(C,g,[1,2] if keep else cl)
            if not keep:
                m=(1.8,)  # unconstrained mixture optimum, shows the trade
                gg=[int(np.argmax([f1(*C[k,i,0,:3]) for i in range(len(GRID))])) for k in range(3)];print('   mix-best',end=' ');report(C,gg,cl)
