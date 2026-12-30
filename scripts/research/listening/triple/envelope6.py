"""Train an alternative six-unit low-frequency head. Use the same
short-time descriptors that the frozen classifier already computed.
The extra features are simple caliper measurements over six windows,
not a new model or arbitrary banks of decision thresholds.
"""
from pathlib import Path
import numpy as np
import sys,time
from collection6 import Panel,fit,home,read,sha,store,locked
from screen6 import gram
from variants6 import kick
def extend(b,x):
    if b.z.shape[1]==256:return b
    assert b.z.shape[1]==192 and x.shape==(len(b.z),361)
    # First 54, all level ratios and persistence across six bands.
    # Last 10, the comb frequency and spectral centroid over five times.
    indices=list(range(307,361))+[137+34*j+k for j in range(5) for k in (30,24)]
    b.z=np.column_stack([b.z,2*x[:,indices]-1]).astype('f4',copy=False)
    return b

def enrich(b,a):
    assert a.name==b.name and a.n==b.n and a.digest==b.digest
    extend(b,a.x)
    q=np.zeros(b.n,bool)
    present=np.zeros(b.n,bool)
    for (lo,hi),row in zip(a.bounds,a.rows):
        for v in row.get('actors',[]):
            if v.get('family')=='bass' or (not v.get('family') and v['kind']==5):
                frame=np.abs(b.times[lo:hi]-v['time'])<.05
                q[lo:hi]|=frame
                present[lo:hi]=True
    b.bass=q
    b.bed=present
    b.original=b.levels.copy()

def tasks(b):
    true=b.d[:,0]<.025
    neg=b.d[:,0]>.05
    p=b.p[:,0]
    risk=np.where(true,1.-p,p)
    error=(true|neg)&((p>.065)|true|b.bass)
    w=(.10+risk**.72)
    candidates=(
        ('all',error,w),
        ('shoulder',error&(p>.14)&(p<.94),w),
        ('survivors',error&(p>.40),np.ones(len(error))),
        ('bass',error&(true|b.bass),w),
        ('boundary',error&((true&~b.bass)|b.bass)&(p>.2),np.ones(len(error))),
        ('mix',error&b.bed,w),
        ('drumless',error&(true|b.nodrum),w))
    for k,m,weight in candidates:
        if min(np.sum(true&m),np.sum(neg&m))<12:continue
        yield k,gram(b.z[m],true[m],weight[m],True)

def discover(train):
    mats={}
    for b in train:
        for key,z in tasks(b):mats.setdefault(key,[]).append(z)
    def columns(weights,given,number):
        residuals={}
        for key in weights:
            h=np.mean(mats[key],axis=0)
            h+=np.diag(.05*np.maximum(.001,h.diagonal()))
            residuals[key]=h
        selected=[]
        while len(selected)<number:
            criterion=sum(weights[key]*z[:-1,-1]**2/(z[-1,-1]*np.maximum(1e-8,z.diagonal()[:-1]))
                           for key,z in residuals.items())
            criterion[selected]=-np.inf
            j=given[len(selected)] if len(selected)<len(given) else int(criterion.argmax())
            selected.append(j)
            for z in residuals.values():
                l=z[:,j].copy()
                z-=np.outer(l,l)/z[j,j]
        assert len(set(selected))==len(selected)
        return selected
    sets={'focus':dict(all=.4,shoulder=.9,survivors=.75,bass=1.,boundary=1.,mix=.6,drumless=.4),
          'tone':dict(shoulder=.1,bass=2.,boundary=3.,mix=1.),
          'peak':dict(all=.5,shoulder=1.6,survivors=2.,bass=.3,boundary=.25,drumless=.5)}
    return {f'{k}{w}':columns(g,[0,1,2],w) for k,g in sets.items() for w in [19,25]}

def options():
    # Keep 1,432 serialized bytes including the two-output correction.
    # 19 / 6 = 195 bytes, 25 / 4 = 169 including indices.
    defaults=dict(weight=0.,reserve=.0,background=0.,balance=1.,margin=.0)
    examples={
       'mass':dict(),
       'accent':dict(weight=3.),
       'secure':dict(weight=3.,reserve=.75),
       'listen':dict(weight=2.,reserve=.45,skip=.43),
       'guard':dict(weight=6.,reserve=.84,background=1.,balance=1.5),
       'exclude':dict(weight=2.,reserve=.5,background=1.,balance=2.,margin=.8),
       'sieve':dict(weight=2.,reserve=.86,background=.6,balance=1.,margin=.4,skip=.3,focal=.5),
       'unbiased':dict(weight=.6,reserve=.88,margin=1.,dropbase=.28,noise=.025,sparse=.05)}
    return {f'{task}_{name}':dict(kick,**{**defaults,**case,'width':width,'fields':task})
        for family in ['focus','tone','peak'] for n,width in [(19,6),(25,4)] for task in [family+str(n)]
        for name,case in examples.items()}

def build(root,cache,out,names):
    from learn6 import run,data
    train=data(root,cache)
    for b in train:
        enrich(b,Panel(root,cache,b.name,True))
    found=discover(train)
    conf=options()
    for name in names:
        z=conf[name].copy()
        z['columns']=found[z['fields']]
        z['featureCode']=sha((home/'envelope6.py').read_bytes())
        for b in train:
            y=b.d[:,0]<.025
            p=b.p[:,0]
            levels=b.original.copy()
            levels*=1.+z['weight']*(b.bass&(b.d[:,0]>.05))
            levels*=1.+z['background']*b.nodrum
            levels[y]*=z['balance']
            levels*=1.-z['reserve']*(p<.115)
            levels*=1.+z['margin']*((p>.28)&(p<.84))
            b.levels=levels
        print(name,z['columns'],flush=True)
        run(train,z,out,name)

def scan(root,cache,folder,mode,names):
    from scan6 import network,evaluate,grid
    from measure6 import develop,ALL,CLEAN,BASS
    begin=time.monotonic()
    banks,allsets=develop(root,cache)
    for b in banks:extend(b,b.x)
    sources={k:sha((home/k).read_bytes()) for k in ['collection6.py','measure6.py','scan6.py','learn6.py','envelope6.py']}
    proof=sha((root/'prior-dev-results.json').read_bytes())
    for name in names:
        modelpath=root/(name+'-head.json')
        net=read(modelpath)
        assert net['config']['featureCode']==sources['envelope6.py']
        assert net['config']['outputs']==[0]
        q=[network(net,b)[:,0] for b in banks]
        t=evaluate(allsets[0],q,0,grid(mode))
        v=np.array(t['points'])[:,0]
        print(name,t['passCounts'][-1][-1],t['distinct'],t['eligible'],'triples',v[:,10:,ALL].sum(1).max(),
              'true',v[:,10:,CLEAN].sum(1).max(),'low',v[:,6,BASS].min(), round(time.monotonic()-begin,2),flush=True)
        doc=dict(name=name,verify=proof,lock=locked,grid=mode,model=sha(modelpath.read_bytes()),code=sources,
            candidates={'0':t})
        store(folder/(name+'-'+mode+'.json'),doc)

if __name__=='__main__':
    args=list(map(Path,sys.argv[1:4]))
    if sys.argv[4]=='--fit':build(*args,sys.argv[5:])
    else:scan(*args,sys.argv[4],sys.argv[5:])
