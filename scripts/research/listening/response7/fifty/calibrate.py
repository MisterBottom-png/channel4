"""A conservative, event-aware development-only tail screen.
Uses the original twelve panels. The final JS rematch is authoritative.
"""
from pathlib import Path
import numpy as np
from lab50 import sha,read,write,LOCK,cuts,here,dev
from collections import defaultdict
import sys,csv,math
from scipy.stats import rankdata

classes=['Kick','Snare','Cymbal']
margins=[1,0,3,-2,-4,-8,-16]
rates=[0.,.25,.5,1.,2.,-.25,-.5]
def rows(folder,names=None):
    stage=folder/'development'
    meta=read(stage/'labels.json')
    assert meta['order']==dev and meta['baseline']==LOCK
    assert all(sha((here/n).read_bytes())==d for n,d in meta['code'].items())
    assert sha((stage/'labels.npz').read_bytes())==meta['file']
    with np.load(stage/'labels.npz',allow_pickle=False) as data:
        refs={k:data[k] for k in data.files}
    for path in sorted(stage.glob('*.json')):
        if path.name=='labels.json' or names and path.stem not in names:continue
        row=read(path)
        assert row['inputs']==meta['inputs'] and row['code']==meta['code'] and row['baseline']==LOCK
        net=read(folder/(row['path']+'.json'))
        assert net['digest']==row['net'] and net['baseline']==LOCK
        path64=path.with_suffix('.f64')
        assert sha(path64.read_bytes())==row['file']
        pred=np.fromfile(path64,'<f8').reshape(-1,row['width'])
        assert len(pred)==len(refs['p']) and np.isfinite(pred).all()
        for u,k in enumerate(range(3) if 'k' not in net else [net['k']]):
            yield refs,row['path'],net,k,pred[:,u]

def choose(r,indices,score,k,add):
    # The isolation condition has been evaluated on the *unchanged* T6
    # proposals. Never let a first correction enable a second one.
    if not add:return indices[r['p'][indices,k]>=cuts[k]]
    t=r['clock']
    result=[]
    taken=set()
    for i in indices[np.argsort(-score[indices],kind='stable')]:
        time=int(t[i])
        if time in taken:continue
        result.append(i)
        taken.update(range(time-14,time+15))
    return np.asarray(result,'i8')

def flag(r,k):
    p=r['p']
    a,b=(k+1)%3,(k+2)%3
    x=p[:,a]>=cuts[a]
    y=p[:,b]>=cuts[b]
    # Do not train or supply threshold masks. These are replayed from
    # the original T6 scores on a single proposal in TypeScript.
    return [np.ones(len(p),bool),x|y,x&y,(p[:,k]>=.02)|x|y,p[:,k]>=.10]

def report_row(r,k,add,ix):
    good=r['good'][ix,k] if add else ~r['near'][ix,k]
    count=int(good.sum())
    src=r['source'][ix][good]
    return dict(actions=len(ix),useful=count,risky=len(ix)-count,
                panels=len(np.unique(src)),stress=int((src==dev.index('stress-dev')).sum()),
                empty=int(r['empty'][ix][good].sum()),bass=int(r['bass'][ix][good].sum()) if k==0 else 0,
                quiet=int(r['quiet'][ix,k][good].sum()),overlap=int(r['both'][ix,k][good].sum()),
                triple=int(r['trio'][ix,k][good].sum()))

def assess(r,k,values):
    p=r['p'][:,k]
    logit=np.log((p+1e-8)/(1-p+1e-8)).clip(-14,14)
    flags=flag(r,k)
    for add in [True,False]:
        risky=~r['good'][:,k] if add else r['near'][:,k]
        mask=r['clear' if add else 'alone'][:,k]
        # Share the simple rejection condition across classes. Only the
        # addition side can require support from another instrument.
        for gate,g in enumerate(flags if add else flags[:1]):
            use=mask&g
            pos=np.flatnonzero(use)
            safety=use&risky
            if safety.sum()<20 or len(pos)<30:continue
            base=dict(action='add' if add else 'reject',gate=gate,candidates=len(pos),
                support=int((~risky&use).sum()),unsafe=int(safety.sum()))
            for rate in rates:
                score=values+rate*logit
                score=score if add else -score
                edge=np.max(score[safety])
                # Margin is measured from the first eighth above the
                # wrong maximum. The zero-margin case still excludes ties.
                tick=math.floor(8*edge)+1
                for m in margins:
                    bound=(tick+m)*.125
                    candidates=pos[score[pos]>bound]
                    ix=choose(r,candidates,score,k,add)
                    yield dict(**base,beta=rate,most_dangerous=float(edge if add else -edge),margin=m,
                            threshold=float(bound if add else -bound),**report_row(r,k,add,ix))

def performance(r,k,y):
    # AUROC and average precision refer to the provisional, conservative
    # labels. Tied scores enter together. Never call these event F1.
    for add in [True,False]:
        z=r['p'][:,k]
        use=r['clear'][:,k] if add else r['alone'][:,k]&(z>=cuts[k])
        target=r['good'][use,k] if add else r['near'][use,k]
        n=int(target.sum())
        for y0,tag in [(z,'T6'),(y,'network')]:
            score=y0[use]
            if n==0 or n==len(score):continue
            order=np.argsort(-score,kind='stable')
            ends=np.r_[np.flatnonzero(np.diff(score[order])),len(score)-1]
            ytp=np.cumsum(target[order])[ends]
            ap=(np.diff(np.r_[0,ytp])*ytp/(ends+1)).sum()/n
            auc=(rankdata(score)[target].sum()-n*(n+1)*.5)/(n*(len(score)-n))
            yield dict(direction='add' if add else 'keep',method=tag,n=len(score),positive=n,
                       roc_pct=round(float(100*auc),6),ap_pct=round(float(100*ap),6))

def preference(row):
    # Lexicographic screen. Extra weak, concurrent and bass-associated
    # recoveries receive modest preference. Do not rank using evaluation
    # recordings. A zero-action rule has no value.
    value=(row['useful']+1.5*row['quiet']+.75*row['triple']+.1*row['overlap']+
           (row['bass']*.4 if row['action']=='reject' else 0))
    return value,row['panels'],-row['gate'],-abs(row['beta'])

def export_csv(dest,items):
    with dest.open('x',newline='') as f:
        out=csv.DictWriter(f,fieldnames=items[0].keys(),lineterminator='\n')
        out.writeheader()
        out.writerows(items)

def run(folder,stem,names=None):
    scores=[]
    policy=[]
    quality=[]
    for r,path,net,k,pred in rows(folder,names):
        prefix=dict(head=Path(path).name,family=classes[k],packed=net['bytes'])
        group=[dict(**prefix,**q) for q in assess(r,k,pred)]
        quality.extend(dict(**prefix,**q) for q in performance(r,k,pred))
        scores.extend(group)
        results=[]
        for action in ['add','reject']:
            items=[q for q in group if q['action']==action and q['margin']==1]
            assert items and all(q['risky']==0 for q in items)
            best=max(items,key=preference)
            results.append([best[q] for q in ['useful','panels','quiet','bass','beta','gate','threshold']])
            policy.append(dict(path=path,digest=net['digest'],k=k,**best))
        print(path,k,*results,flush=True)
    assert len(quality)>0 and len(policy)>0
    export_csv(folder/(stem+'-precision.csv'),quality)
    export_csv(folder/(stem+'-sensitivity.csv'),scores)
    export_csv(folder/(stem+'-operating.csv'),policy)
    write(folder/(stem+'.json'),dict(baseline=LOCK,code=sha(Path(__file__).read_bytes()),selected=policy))
if __name__=='__main__':run(Path(sys.argv[1]),sys.argv[2],sys.argv[3:])
