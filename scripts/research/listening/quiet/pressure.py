"""Calibrate risks from simultaneous competing sounds.
Development-only sensitivity study, no labels in the observation transform.
Assess cutoffs against both all extra events and events on positive cases.
Do not export a stock SDQ4 head using these transformed observations.
"""
from pathlib import Path
import numpy as np
from scipy.special import expit
from scipy.ndimage import uniform_filter
from local import read,store,sha,here,infer,previous,priorprob
from decision import cells,reduce,reliability
import margins,frontier,grade
import sys

def transform(x,z,rival,bed,ring):
    # Score the other two hypotheses independently. Strong competitors that
    # already explain the observed rise are a form of uncertainty.
    p=expit(z)
    other=np.maximum(np.roll(p,1,1),np.roll(p,2,1))
    # Clarity under overlapping sustained energy, measured locally in
    # physical time. No dependency on tempo or file duration.
    pre=x[:,307:312].astype('f8')
    later=x[:,325:330].astype('f8')
    # A quiet foreground hit can emerge cleanly over a loud bass note.
    # Limit the contribution of any one dominant band.
    interference=np.clip((.895-pre.mean(1))*2.2,0,1)
    body=np.clip((later.mean(1)-.22)*2.8,0,1)
    return z-rival*other-bed*interference[:,None]-ring*body[:,None]

def assess(banks,cuts,data,base):
    valid,excess=margins.surface(np.array(data,dtype='i4'),base)
    count=int(valid.sum())
    pool=np.where(valid)
    out=dict(available=count)
    if not count:return out
    clear=(excess[pool]==0)
    # Prefer broad regions of stable performance. Keep the original kit F,
    # snare recovery, density and false positives as separate criteria.
    one=uniform_filter(valid.astype('f4'),size=3,mode='constant')[pool]
    two=uniform_filter(valid.astype('f4'),size=5,mode='constant')[pool]
    def pick(d):
        stats=d[np.arange(3)[None,:],np.array(pool).T,:]
        y,n,t,s,f=stats.sum(1).T
        macro=(2*stats[:,:,2]/np.maximum(1,stats[:,:,0]+stats[:,:,1])).mean(1)
        return macro,2*t/np.maximum(1,y+n),t/np.maximum(1,y),f,n-t-f,stats
    a,b,k,d,n,v,c=[pick(d) for d in data]
    y,m,t,_,_=k[5][:,1,:].T
    sp=t/np.maximum(1,m);sr=t/np.maximum(1,y)
    score=.25*k[1]+.18*d[1]+.13*c[1]+.05*d[2]+.12*sp+.11*sr+.07*(a[0]+b[0])
    score+=.009*one+.006*two-.001*k[3]-.0004*d[3]-.00034*v[3]-.0002*c[3]-.001*n[3]
    score-=np.maximum(0,.935-a[0])+.7*np.maximum(0,.91-b[0])+np.maximum(0,.86-k[1])
    score-=.5*np.maximum(0,.86-sp)+.45*np.maximum(0,.87-sr)
    score-=.00033*excess[pool]
    # The additional requirement is conservative. If it cannot be met,
    # save the development result and flag the unsolved tradeoff.
    pos=(score+clear*1.).argmax()
    indexes=np.array(pool)[:,pos]
    choose=cuts[indexes,np.arange(3)]
    result={b.name:reduce(d[np.arange(3),indexes,:],b) for d,b in zip(data,banks)}
    out.update(clean=int(clear.sum()),positive=int(excess[pool][pos]),minimum=int(excess[pool].min()),
        score=float(score[pos]),neighbors=[round(float(one[pos]*27)),round(float(two[pos]*125))],
        sets=result,cuts=choose.tolist(),ok=bool(clear[pos]))
    return out

def study(root,cache,out,commands):
    sets=grade.load(root,cache)[:-1]
    ref=read(root/'audit.json')['sets']
    assert [t.name for t in sets]==list(ref)
    base=np.array([v['counts'] for v in ref.values()],dtype='i4').sum(1)
    record=dict(code={n:sha((here/n).read_bytes()) for n in ('grade.py','pressure.py','frontier.py',
       'margins.py','local.py','../percussion/decision.py')},inputs={t.name:[t.source,t.target] for t in sets},models={})
    current=None
    for cmd in commands:
        name,key,a,b,c=cmd.split()
        if current!=key:
            path=root/(key+'-net.json')
            head=read(path)
            assert all(sha((here/n).read_bytes())==d for n,d in head['code'].items())
            assert 'profile' not in head and 'skip' not in head
            base_z=[infer(t.x,head) for t in sets]
            current=key
        args=np.array([a,b,c],dtype='<f4').tolist()
        p=[expit(transform(t.x,z,*args)) for t,z in zip(sets,base_z)]
        cuts,d=frontier.pr(sets,p)
        r=assess(sets,cuts,d,base)
        r.update(head=key,command=cmd,source=sha(path.read_bytes()),parameters=args,
                 reliability={b.name:reliability(b.y,s) for b,s in zip(sets,p)})
        if r['available']:
            print(r['clean'],r['available'],r['positive'],r['minimum'],r['neighbors'],end=' ')
            grade.display(name,r)
        else:print(name,'no admissible thresholds',flush=True)
        record['models'][name]=r
    store(root/(out+'.json'),record)

if __name__=='__main__':study(Path(sys.argv[1]),Path(sys.argv[2]),sys.argv[3],sys.argv[4:])
