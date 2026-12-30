"""Adapt continuous, string-aware models using only training contrasts.
Paired ranking makes detecting the extra class more useful to the loss than
indiscriminately reporting a second class at every strong event.
"""
import platform, shlex, sys,time
from pathlib import Path
import numpy as np
from scipy.special import expit
import torch
from torch.nn import functional as fn
from contrasts import Contrast
from local import Lab, read, sha, here, store, matrices, infer, base
import grade,fit

def sources(root,cache):
    # Old training-only mining, plus independently generated contrasts.
    a=fit.args([str(root),str(cache),'unused'])
    banks=[]
    for key,b,y,w,p,facts in fit.parts(a):
        banks.append((b,w))
    c=Contrast(root/'features',cache,True)
    banks.append((c,np.ones_like(c.y)))
    return banks

def prepare(root,banks,key):
    path=root/(key+'-net.json')
    net=read(path)
    assert 'skip' not in net and net['hidden']==[28] and net['activation']=='tanh'
    assert all(sha((here/n).read_bytes())==d for n,d in net['code'].items())
    rng=np.random.default_rng(763188)
    slots=[];start=0;pairs=None
    for b,w in banks:
        y=b.y
        prob=expit(infer(b.x,net,'f32')).astype('f4')
        protect=(b.d.min(1)<=.05)|(prob.max(1)>.05)
        if b.name=='contrast-train':
            pairs=b.pairs.copy()
            protect[pairs[:,:2].ravel()]=True
        # The easy background receives unbiased sample weights. Retain the
        # full neighborhood of every hit and every teacher value above 5%.
        keep=protect|(rng.random(len(y))<.20)
        ix=np.flatnonzero(keep)
        if b.name=='contrast-train':
            pairs[:,:2]=start+np.searchsorted(ix,pairs[:,:2])
        start+=len(ix)
        x=b.x[np.ix_(ix,net['inputs'])]
        weight=w[ix]*np.where(protect[ix],1.,5.).astype('f4')[:,None]
        slots.append((b,x,ix,weight,prob[ix]))
    joined=np.concatenate([t[1] for t in slots])
    center=joined.mean(0,dtype='f8')
    scale=joined.std(0,dtype='f8').clip(.14)
    z=torch.from_numpy(np.ascontiguousarray(((joined-center)/scale).astype('f4')))
    y=torch.from_numpy(np.concatenate([t[0].y[t[2]] for t in slots]))
    teacher=torch.from_numpy(np.concatenate([t[4] for t in slots]))
    assert pairs is not None
    pair=torch.from_numpy(pairs)
    i,j,k=pair.T
    assert (y[i,k]==0).all() and (y[j,k]==1).all()
    (p,b),(q,c)=list(matrices(net['weights'],len(net['inputs']),[28]))
    origin=[torch.tensor(v,dtype=torch.float32) for v in [p*scale[:,None],b+center@p,q,c]]
    return net,sha(path.read_bytes()),slots,center,scale,z,y,teacher,pair,origin

def optimize(command,data,root):
    name,parent,ranking,counter,weak,conflict,*options=shlex.split(command)
    opts=fit.args([str(root),'unused',name,'--epochs','7','--lr','.0018','--batch','1152','--dropout','.015',
         '--stress','.16','--strings','.6','--teacher','.45','--first','1.4','--room','3.2',*options])
    ranking=float(ranking)
    start=time.monotonic()
    torch.manual_seed(opts.seed)
    net,digest,slots,center,scale,z,y,teacher,pair,origin=data
    coeff=[];trust=[]
    for b,_,ix,w,p in slots:
        gain={'contrast-train':float(counter),'stress-train':opts.stress/.56,'strings-train':opts.strings,
              'first-train':opts.first,'room-train':opts.room/2,'density-train':opts.density}.get(b.name,1.)
        v=w*gain
        v[b.ghost[ix],1]*=float(weak)
        v[b.low[ix]]*=opts.low
        v[b.none[ix]]*=opts.negative
        v[:,1]*=1+(opts.snare-1)*b.y[ix,1]
        d=b.d[ix]
        another=(d.min(1)<.028)[:,None]&(d>.05)
        v[another]*=float(conflict)
        if opts.normalize:
            # Reduce repeated responses to one class within its decaying body.
            v[(d>=.016)&(d<.023)]*=.34
        if opts.focus:v*=1+opts.focus*((d>.05)&(p>.20))*p
        coeff.append(v)
        trust.append(np.full((len(ix),1),opts.teacher if b.name in base else 0,dtype='f4'))
    weight=torch.from_numpy(np.concatenate(coeff))
    penalty=torch.from_numpy(np.concatenate(trust))
    gain=torch.tensor(net.get('gain',[4.2,4.2,3.5]))
    weight*=1+y*(gain-1)
    params=[torch.nn.Parameter(x.clone()) for x in origin]
    opt=torch.optim.AdamW(params,lr=opts.lr,weight_decay=.025)
    trace=[]
    for epoch in range(opts.epochs):
        rate=opts.lr*(.13+.87*.5*(1+np.cos(np.pi*epoch/opts.epochs)))
        for g in opt.param_groups:g['lr']=rate
        total=0.
        batches=torch.randperm(len(z)).split(opts.batch)
        blocks=torch.tensor_split(pair[torch.randperm(len(pair))],len(batches))
        for batch,group in zip(batches,blocks,strict=True):
            p,b,q,c=params
            raw=fn.dropout(torch.tanh(z[batch]@p+b),p=opts.dropout)@q+c
            loss=fn.binary_cross_entropy_with_logits(raw,y[batch],reduction='none')*weight[batch]
            loss+=fn.binary_cross_entropy_with_logits(raw,teacher[batch],reduction='none')*penalty[batch]
            cost=loss.mean()+.35*sum((t-v).square().mean() for t,v in zip(params,origin))
            if ranking and len(group):
                # Compare the introduced contact at a real proposal with the
                # nearest proposal in its counterfactual. No test leakage.
                i,j,k=group.T
                before=(torch.tanh(z[i]@p+b)@q+c).gather(1,k[:,None])
                after=(torch.tanh(z[j]@p+b)@q+c).gather(1,k[:,None])
                cost+=ranking*fn.softplus(1.5+before-after).mean()
            total+=float(cost.detach())*len(raw)
            opt.zero_grad(set_to_none=True)
            cost.backward()
            opt.step()
        trace.append(round(total/len(z),7))
        if epoch==0 or epoch==opts.epochs-1:print(name,len(z),epoch+1,trace[-1],round(time.monotonic()-start,3),flush=True)
    p,b,q,c=[t.detach().numpy().astype('f8') for t in params]
    p/=scale[:,None]
    b-=center@p
    theta=np.concatenate((p.ravel(),b,q.ravel(),c))
    assert np.isfinite(theta).all()
    code={n:sha((here/n).read_bytes()) for n in ('distinguish.py','fit.py','contrasts.py','local.py','../percussion/train.py')}
    inputs={t[0].name:[t[0].source,t[0].target] for t in slots}
    store(root/(name+'-net.json'),dict(contrast=command,parent=parent,initial=digest,sources=inputs,trace=trace,code=code,
         python=platform.python_version(),torch=torch.__version__,numpy=np.__version__,inputs=net['inputs'],
         activation='tanh',hidden=[28],weights=theta.tolist()))
    return name

if __name__=='__main__':
    torch.set_num_threads(1)
    torch.use_deterministic_algorithms(True)
    root,cache=map(Path,sys.argv[1:3])
    group=sys.argv[3]
    banks=sources(root,cache)
    current=None
    ids=[]
    for cmd in sys.argv[4:]:
        key=shlex.split(cmd)[1]
        if current!=key:
            current=key
            sample=prepare(root,banks,key)
            print('materials',key,len(sample[-2]),flush=True)
        ids.append(optimize(cmd,sample,root))
    del banks,sample
    sys.argv=['grade.py',str(root),str(cache),group+'-dev',*ids]
    grade.main()
