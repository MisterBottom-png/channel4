"""Training-only selection for the common-input sharing experiments."""
from pathlib import Path
from copy import copy
import sys
import numpy as np
from lab50 import panel,fit,features,write,sha,LOCK

def subset(b,idx):
    t=copy(b)
    t.n=len(idx)
    for k in ('x','z','low','colour','patch','p'):
        setattr(t,k,getattr(b,k)[idx])
    return t

def select(paths):
    # Three views, balanced across classes. Compare a true strike against
    # (i) all confusers, (ii) high-scoring mistakes and (iii) its removal.
    cols=np.r_[0:361,380:993]
    stats=[]
    instances=[]
    rng=np.random.default_rng(907413)
    pairs=[]
    sources={}
    for key in fit:
        b=panel(*paths,key)
        sources[key]=b.digest
        def choose(where,count=400):
            i=np.flatnonzero(where)
            return rng.choice(i,min(count,len(i)),replace=False)
        slices=[]
        for k in range(3):
            missing=b.d[:,k]>.0500001
            near=b.one[:,k]
            slices.extend([choose(near),choose(missing),choose(near&(b.p[:,k]<.45)),
                           choose(missing&(b.p[:,k]>.06))])
        indices=np.concatenate(slices)
        x=features(subset(b,indices),cols)
        a=np.split(x,np.cumsum(list(map(len,slices)))[:-1])
        values=[]
        for i in range(0,len(a),4):
            def diff(g,h):
                if min(len(g),len(h))<12:return np.zeros(len(cols))
                return (g.mean(0)-h.mean(0))/(.1+g.std(0)+h.std(0))
            values.append([diff(*a[i:i+2]),diff(*a[i+2:i+4])])
        stats.append(values)
        instances.append(x[::5])
        if len(b.pairs):
            for k in range(3):
                v=b.pairs[b.pairs[:,2]==k]
                w=features(subset(b,v[:,1]),cols)-features(subset(b,v[:,0]),cols)
                pairs.append(w.mean(0)/(.11+w.std(0)))
        print('selection',key,len(indices),flush=True)
    stack=np.asarray(stats)
    views=np.r_[stack.mean(0).transpose(1,0,2),np.asarray(pairs)[None,:,:]]
    # Select a mix of independent measures across views and tasks. A
    # perfectly redundant rescaling contributes no extra information.
    x=np.concatenate(instances).astype('f8')
    x-=x.mean(0)
    x/=np.sqrt(1e-8+(x**2).sum(0))
    corr=np.abs(x.T@x).clip(0,1)
    priority=np.abs(views)
    priority/=(priority.max(2,keepdims=True)+1e-8)
    penalty=np.ones(len(cols))
    scores=.46*priority[0]+.25*priority[1]+.29*priority[2]
    selected=[]
    for i in range(200):
        k=i%3
        overall=scores.max(0)
        merit=(.57*scores[k]+.2*overall+.23*priority[(i//3)%3,k])*penalty
        j=np.argmax(merit)
        selected.append(int(cols[j]))
        penalty=np.minimum(penalty,(1-.99*corr[j])**1.5)
        penalty[j]=0
    assert len(set(selected))==200
    print('first 24',selected[:24])
    print('range counts',np.histogram(selected,[0,361,553,617,681,993])[0])
    return dict(baseline=LOCK,columns=selected,sources=sources,
                code=sha(Path(__file__).read_bytes()))
if __name__=='__main__':
    dest=Path(sys.argv[4])
    dest.mkdir(exist_ok=True,parents=True)
    write(dest/'columns.json',select(sys.argv[1:4]))
