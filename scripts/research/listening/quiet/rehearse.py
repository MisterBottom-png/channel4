"""Short supervised adaptation preserving the 137-input classifier at
initialization. All branch comparisons use synchronized training orders."""
import argparse, platform, shlex, time, sys
from pathlib import Path
import numpy as np
import torch
from torch.nn import functional as fn
from local import here,read,sha,store,priorprob,rows,matrices,base
import fit,grade

def state(a):
    previous=a.root.parent/'percussion'/'lean0-trainmodel.json'
    lock=read(here.parent/'percussion'/'DECISION.json')
    assert sha(previous.read_bytes())==lock['validation']['candidate']['train']
    learned=read(previous)
    raw=[]
    sources={}
    for key,b,y,w,p,facts in fit.parts(a):
        if not p.any():p=priorprob(b).astype('f4')
        sources[key]=facts
        raw.append((b,w,p))
    return raw,sources,learned

def adapt(cmd,raw,sources,learned,right,cache):
    begin=time.monotonic()
    name,rho,coeff,weak,*extra=shlex.split(cmd)
    args=fit.args([str(right),str(cache),name,'--epochs','10','--batch','1536','--lr','.0024','--dropout','.035',*extra])
    assert args.loss in ['balanced','plain','focal']
    torch.set_num_threads(1)
    torch.manual_seed(args.seed)
    torch.use_deterministic_algorithms(True)
    columns=rows(args.columns)
    assert np.array_equal(columns[:137],np.arange(137))
    xx=[];yy=[];ww=[];tt=[];dd=[]
    for b,w,p in raw:
        v=w.copy()
        gain={'first-train':1.4,'room-train':1.65,'density-train':args.density,'stress-train':args.stress/.56,
            'strings-train':args.strings}.get(b.name,1.)
        v*=gain
        v[b.ghost,1]*=float(weak)
        v[b.low]*=args.low
        v[b.none]*=args.negative
        v*=1+args.focus*(b.d>.05)*(p>.2)*p
        v[:,1]*=1+(args.snare-1)*b.y[:,1]
        xx.append(b.x[:,columns])
        yy.append(b.y)
        ww.append(v)
        tt.append(p)
        dd.append(np.full((len(b.y),1),float(coeff) if b.name in base else 0,dtype='f4'))
    x=np.concatenate(xx)
    y=torch.from_numpy(np.concatenate(yy))
    w=torch.from_numpy(np.concatenate(ww))
    soft=torch.from_numpy(np.concatenate(tt))
    mask=torch.from_numpy(np.concatenate(dd))
    if args.loss=='balanced':
        w*=1+y*(torch.tensor(learned['gain'])-1)
    mean=x.mean(0,dtype='f8')
    sd=x.std(0,dtype='f8').clip(args.floor)
    z=torch.from_numpy(np.ascontiguousarray(((x-mean)/sd).astype('f4')))
    del xx,x
    (p,b),(q,c)=list(matrices(learned['weights'],137,[28]))
    p=np.pad(p,[(0,len(columns)-137),(0,0)])
    # Equivalent function on day zero, including biases. New features
    # initially have zero weights and can earn a contribution during fitting.
    values=[torch.nn.Parameter(torch.tensor(v,dtype=torch.float32)) for v in [p*sd[:,None],b+mean@p,q,c]]
    origin=[v.detach().clone() for v in values]
    opt=torch.optim.AdamW(values,lr=args.lr,weight_decay=.025)
    trace=[]
    for epoch in range(args.epochs):
        rate=args.lr*(.13+.87*.5*(1+np.cos(np.pi*epoch/args.epochs)))
        for g in opt.param_groups:g['lr']=rate
        total=0.
        for batch in torch.randperm(len(z)).split(args.batch):
            p,b,q,c=values
            act=fn.dropout(torch.tanh(z[batch]@p+b),p=args.dropout)
            out=act@q+c
            loss=fn.binary_cross_entropy_with_logits(out,y[batch],reduction='none')
            if args.loss=='focal':loss=loss*(-torch.expm1(-loss)).pow(args.gamma)
            penalty=sum((t-v).square().mean() for t,v in zip(values,origin))
            loss=loss*w[batch]
            if float(coeff)>0:
                loss+=mask[batch]*fn.binary_cross_entropy_with_logits(out,soft[batch],reduction='none')
            loss=loss.mean()+float(rho)*penalty
            total+=float(loss.detach())*len(out)
            opt.zero_grad(set_to_none=True)
            loss.backward()
            opt.step()
        trace.append(round(total/len(z),7))
        if epoch==0 or epoch%5==4:print(name,epoch+1,trace[-1],round(time.monotonic()-begin,3),flush=True)
    p,b,q,c=[t.detach().numpy().astype('f8') for t in values]
    p/=sd[:,None]
    b-=mean@p
    theta=np.concatenate((p.ravel(),b,q.ravel(),c))
    assert np.isfinite(theta).all()
    code={n:sha((here/n).read_bytes()) for n in ('rehearse.py','fit.py','local.py','../percussion/train.py','../percussion/decision.py')}
    path=right/(name+'-net.json')
    store(path,dict(rehearsal=cmd,code=code,sources=sources,trace=trace,python=platform.python_version(),torch=torch.__version__,
        numpy=np.__version__,inputs=columns.tolist(),weights=theta.tolist(),activation='tanh',hidden=[28]))
    return name

if __name__=='__main__':
    root,cache,group=sys.argv[1:4]
    torch.set_num_threads(1)
    a=fit.args([root,cache,'unused','--teacher','1'])
    raw,sources,prev=state(a)
    ids=[adapt(s,raw,sources,prev,Path(root),Path(cache)) for s in sys.argv[4:]]
    del raw
    sys.argv=['grade.py',root,cache,group+'-dev',*ids]
    grade.main()
