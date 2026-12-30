"""Development-only search for a bounded signed correction.
Compare logits on the same input frame. Margin, slope and rival gates
are quantized on the actual export grid before the first search.
"""
from pathlib import Path
import numpy as np
from itertools import product
import sys,time,base64
from collection6 import read,sha,store,home,locked
from measure6 import develop,cuts3,Y,CALL,HIT,NEG,WEAK,OVER,ALL,ABSENT,CLEAN,BASS

def network(model,b,fp=False):
    c=model['config']
    assert model['lock']==locked
    assert all(sha((home/i).read_bytes())==d for i,d in model['code'].items())
    if fp:(a,l),(w,t)=[(np.array(x),np.array(b)) for x,b in model['float']]
    else:
        raw=base64.b64decode(model['int8'])
        assert sha(raw)==model['payload']
        at=0;m=len(c['columns'])
        arrays=[]
        for n in (c['width'],len(c['outputs'])):
            q=np.frombuffer(raw,'i1',count=n*m,offset=at).reshape(m,n)
            at+=m*n
            v=np.frombuffer(raw,'<f4',count=2*n,offset=at).astype('f8')
            at+=8*n
            arrays.append((q*v[:n],v[n:]))
            m=n
        assert at==len(raw)==model['bytes']
        (a,l),(w,t)=arrays
    z=np.tanh(b.z[:,c['columns']].astype('f8')@a+l)@w+t
    if c['skip']:
        p=b.p[:,c['outputs']]
        z+=float(np.float32(c['skip']))*np.log((p+1e-8)/(1-p+1e-8)).clip(-14,14)
    return z

def grid(name):
    if name=='small':
        plus=[.5,1.5,3.5]
        hi=[-1.,0.,1.,2.,3.,4.]
        minus=[.5,2.]
        lo=[-3.,-1.,0.,1.,2.]
        gates=[0.,.375,.6875,-.6875]
        rates=[0.,.5]
        modes=[0]
    elif name=='wide':
        plus=[.3125,.625,1.,1.625,2.5,4.]
        hi=[-3.,-2.,-1.,-.5,0.,.5,1.,1.5,2.,2.5,3.,3.5,4.]
        minus=[.25,.625,1.25,2.5,4.]
        lo=[-4.,-3.,-2.,-1.5,-1.,-.5,0.,.5,1.,1.5,2.,3.]
        gates=[0.,.25,.5,.75,.875,-.3125,-.625,-.875]
        rates=[0.,.25,.5,.75,1.]
        modes=[0,1]
    elif name=='kick':
        plus=[.5,1.5,3.5]
        hi=[-2.,-1.,0.,1.,2.,3.]
        minus=[.5,1.5,3.5]
        lo=[-3.,-2.,-1.,0.,1.,2.]
        gates=[0.,.25,.625,-.25,-.625]
        rates=[0.,.5,1.]
        modes=[0]
    elif name=='coarse':
        plus=[.375,1.,2.,4.]
        hi=[-3.,-2.,-1.,0.,1.,2.,3.]
        minus=[.25,1.,3.]
        lo=[-3.,-2.,-1.,0.,1.,2.]
        gates=[0.,.25,.5,.75,-.375,-.75]
        rates=[0.,.5,1.]
        modes=[0,1]
    else:raise ValueError(name)
    opts=[[0.]*7]
    for r in rates:
        for l,d in product(lo,minus):opts.append([0.,0.,l,d,0.,r,0.])
        for h,u,g in product(hi,plus,gates):
            opts.append([h,u,0.,0.,g,r,0.])
            for l,d,m in product(lo,minus,modes):
                if l>h or (g==0 and m==1):continue
                opts.append([h,u,l,d,g,r,m])
    return np.array(opts,dtype='f8')

def admissible(v,base,k,i):
    # Forbid trading false drums across classes or between clips with
    # and without drums. No extra kick false calls next to bass on stress.
    x=v[:,NEG]<=base[NEG]
    x&=v[:,CALL]-v[:,HIT]-v[:,NEG]<=base[CALL]-base[HIT]-base[NEG]
    if k==0:
        x&=v[:,HIT]>=base[HIT]
        if i==6:x&=v[:,BASS]<=31
    if k==1:
        if i==6:x&=v[:,WEAK]>=74
        if i==2:x&=(v[:,HIT]>=.7938*v[:,CALL])&(v[:,HIT]>=.75*v[:,Y])
    return x

def basic(v,expect):
    # Per-class scores used only to order a diverse shortlist. Final
    # selection considers all three families and all 27 cutoff states.
    out=v[:,10:,ALL].sum(1)
    true=v[:,10:,CLEAN].sum(1)
    coverage=v[:,:,OVER].sum(1)
    worst=np.min(v[:,10:,ALL],1)
    false=(v[:,:,CALL]-v[:,:,HIT]).sum(1)
    changed=(v[:,:,HIT]-expect[:,HIT])
    novel=changed.sum(1)
    lost=np.minimum(changed,0).sum(1)
    return (out+.36*true+.08*coverage-.04*false+.30*lost+.006*novel+.25*worst-
            v[:,6,BASS]*2+v[:,6,WEAK]*.32)
def trim(v,expect,k,limit):
    if len(v)<=limit:return np.arange(len(v))
    score=basic(v,expect)
    index=[score, v[:,10:,ALL].sum(1)+.0001*score,
           v[:,10:,CLEAN].sum(1)+.0001*score,
           v[:,:,OVER].sum(1)+.01*score,
           (v[:,:,HIT]-expect[:,HIT]).min(1)+.00001*score,
           (v[:,3,HIT]*2/(v[:,3,Y]+v[:,3,CALL]))+.000001*score,
           ((v[:,:,HIT]-v[:,:,CALL]).sum(1))+.012*score]
    if k==0:index.append(-v[:,6,BASS]+.0001*score)
    if k==1:index.append(v[:,6,WEAK]+.0001*score)
    take=limit//len(index)
    picked={0}
    for metric in index:picked.update(np.argsort(-metric,kind='stable')[:take])
    for j in np.argsort(-score,kind='stable'):
        if len(picked)>=limit:break
        picked.add(j)
    return np.array(sorted(picked))

def evaluate(sets,z,k,ops,limit=110):
    order=[0,1,2,7,3,6,8,9,10,11,5,4]
    trace=[]
    expect=np.stack([t.expected for t in sets])
    alive=np.arange(len(ops))
    mats={}
    for i in order:
        e=sets[i]
        tab=e.score(z[i],ops[alive])
        ok=admissible(tab,e.expected,k,i)
        trace.append([e.b.name,len(alive),int(ok.sum())])
        assert ok[0] and np.array_equal(e.expected,tab[0])
        alive=alive[ok]
        mats[i]=tab
        for key in mats:mats[key]=mats[key][ok]
    values=np.stack([mats[i] for i in range(len(sets))],1)
    # Choose the least invasive among exactly tied nominal count tables.
    # A stronger calibration can reduce robustness despite nominal parity.
    rank=ops[alive,1]+ops[alive,3]+.125*abs(ops[alive,5])
    choices=np.argsort(rank,kind='stable')
    _,uid=np.unique(values[choices].reshape(len(choices),-1),axis=0,return_index=True)
    ids=np.sort(choices[uid])
    assert ids[0]==0
    q=ids[trim(values[ids],expect,k,limit)]
    active=alive[q]
    saved=ops[active]
    matrix=[values[q]]
    for sign in [0,2]:
        alt=np.stack([s.score(u,saved,cuts3(k)[sign]) for s,u in zip(sets,z)],axis=1)
        matrix.append(alt)
    all3=np.stack(matrix,axis=1)
    if k==1:passed=(all3[:,:,6,WEAK]>=69).all(1)
    else:passed=np.ones(len(active),bool)
    # Ensure a training-only fit does not depend on operating point search.
    assert passed[0]
    return dict(passCounts=trace,distinct=len(ids),fitted=len(ops),eligible=int(passed.sum()),
                indices=active[passed].tolist(),operations=saved[passed].tolist(),points=all3[passed].tolist())

def frozen(model,banks,allsets,fp):
    ans={}
    z=[network(model,b,fp) for b in banks]
    for j,k in enumerate(model['config']['outputs']):
        # One predeclared common action across all variants for attribution.
        # The second and third configurations isolate upward vs downward.
        ops=np.array([[1.,1.,-1.,1.,.5,0.,0.],[1.,1.,0.,0.,.5,0.,0.],
                      [0.,0.,-1.,1.,0.,0.,0.],[0.,1.,0.,1.,0.,0.,0.]])
        score=np.stack([s.score(v[:,j],ops) for s,v in zip(allsets[k],z)],axis=1)
        ans[str(k)]=dict(actions=ops.tolist(),measure=score.tolist())
    return ans

def record(root,cache,folder,mode,names):
    begin=time.monotonic()
    banks,allsets=develop(root,cache)
    print('Base parity verified',round(time.monotonic()-begin,2),flush=True)
    ops=grid(mode)
    print(mode,len(ops),flush=True)
    sources={k:sha((home/k).read_bytes()) for k in ['collection6.py','measure6.py','scan6.py','learn6.py']}
    proof=sha((root/'prior-dev-results.json').read_bytes())
    for name in names:
        modelpath=root/(name+'-head.json')
        net=read(modelpath)
        q=[network(net,b) for b in banks]
        candidates={}
        for j,k in enumerate(net['config']['outputs']):
            t=evaluate(allsets[k],[u[:,j] for u in q],k,ops)
            v=np.array(t['points'])[:,0]
            print(name,k,t['passCounts'][-1][-1],t['distinct'],t['eligible'],'triples',v[:,10:,ALL].sum(1).max(),
                  'true',v[:,10:,CLEAN].sum(1).max(),'low',v[:,6,BASS].min(),'weak',v[:,6,WEAK].max(),
                  round(time.monotonic()-begin,2),flush=True)
            candidates[str(k)]=t
        doc=dict(name=name,verify=proof,lock=locked,grid=mode,model=sha(modelpath.read_bytes()),code=sources,
                 fixed=frozen(net,banks,allsets,False),float=frozen(net,banks,allsets,True),candidates=candidates)
        output=folder/(name+'-'+mode+'.json')
        store(output,doc)

if __name__=='__main__':record(*map(Path,sys.argv[1:4]),sys.argv[4],sys.argv[5:])
