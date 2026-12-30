"""Try two or more sources of transient evidence for the overlap prior.
Compute support from the *original* posteriors only. Updating one
class cannot change threshold tests or peak finding on another.
"""
from pathlib import Path
import numpy as np
from itertools import product
import sys,time
from collection6 import read,sha,store,home,locked
from measure6 import develop,ALL,CLEAN,BASS,WEAK
from scan6 import network,evaluate

def support(b,k,variant,close):
    rival=[a for a in range(3) if a!=k]
    along=.5+.5*b.z[:,6:9].astype('f8')
    p=b.p[:,rival]
    if close:p=np.maximum(p,along[:,rival])
    a=p.max(1);m=p.min(1)
    if variant==0:return a
    if variant==1:return m
    if variant==2:return np.sqrt(a*m)
    # Downweight new positives if the same class is already strong
    # at a nearby attack. A genuine fresh isolated hit still qualifies.
    if variant==3:return a*(1.-along[:,k])
    if variant==4:return m*(1.-along[:,k])
    if variant==5:return 1.-a
    if variant==6:return 1.-m
    raise ValueError(variant)

def interventions(style,k):
    lo=[-3.,-2.,-1.,0.,1.]
    hi=[-2.,-1.,0.,1.,2.,3.]
    levels=[.25,.4375,.625,.8125]
    rates=[0.,.5,1.]
    both=[0.,1.]
    strengths=[.375,1.25,4.]
    losses=[.5,2.]
    if style=='granular':
        lo=[-3.,-2.,-1.,-.5,0.,.5,1.,2.]
        hi=[-2.,-1.,-.5,0.,.5,1.,1.5,2.,3.]
        levels=[.125,.25,.375,.5,.625,.75,.875]
        rates=[0.,.25,.5,.75,1.]
    elif style=='reject':
        assert k==0
        # Kicks only. Does rejecting attacks unsupported by other
        # drums suppress bass notes without suppressing real kicks?
        return np.array([[0.]*7]+[[0.,0.,l,d,q,r,1.] for l,d,q,r in product(
            np.arange(-3,4,.25),[.25,.625,1.,2.,4.,7.],
            [s*q for q in [.0625,.1875,.375,.5625,.75,.875,.9375] for s in [1,-1]],
            [-.0,.25,.5,.75,1.,1.25])])
    elif style!='core':raise ValueError(style)
    ops=[[0.]*7]
    for g,r in product([s*v for v in levels for s in [1,-1]],rates):
        for h,u in product(hi,strengths):
            ops.append([h,u,0.,0.,g,r,0.])
            for l,d,v in product(lo,losses,both):
                if l<=h:ops.append([h,u,l,d,g,r,v])
        for l,d in product(lo,losses):ops.append([0.,0.,l,d,g,r,1.])
    return np.array(ops,dtype='f8')

def record(root,cache,folder,mode,names):
    begin=time.monotonic()
    banks,allsets=develop(root,cache)
    print('Base parity verified',round(time.monotonic()-begin,2),flush=True)
    style,groups=mode.split('-')
    sources={k:sha((home/k).read_bytes()) for k in ['collection6.py','measure6.py','scan6.py','learn6.py','rivals6.py']}
    proof=sha((root/'prior-dev-results.json').read_bytes())
    for name in names:
        modelpath=root/(name+'-head.json')
        net=read(modelpath)
        q=[network(net,b) for b in banks]
        for group in groups:
            variant=int(group)
            candidates={}
            for j,k in enumerate(net['config']['outputs']):
                for each in allsets[k]:
                    for close in (0,1):
                        each.cands[:,4+close]=support(each.b,k,variant,close)[each.keep]
                t=evaluate(allsets[k],[u[:,j] for u in q],k,interventions(style,k))
                for op in t['operations']:
                    if op[4]:op[4]+=variant*np.sign(op[4])
                v=np.array(t['points'])[:,0]
                print(name,k,variant,t['passCounts'][-1][-1],t['distinct'],t['eligible'],'triples',v[:,10:,ALL].sum(1).max(),
                    'true',v[:,10:,CLEAN].sum(1).max(),'low',v[:,6,BASS].min(),'weak',v[:,6,WEAK].max(),
                    round(time.monotonic()-begin,2),flush=True)
                candidates[str(k)]=t
            fold=style+'-'+group
            doc=dict(name=name,verify=proof,lock=locked,grid=fold,model=sha(modelpath.read_bytes()),code=sources,
                   candidates=candidates)
            store(folder/(name+'-'+fold+'.json'),doc)

if __name__=='__main__':record(*map(Path,sys.argv[1:4]),sys.argv[4],sys.argv[5:])
