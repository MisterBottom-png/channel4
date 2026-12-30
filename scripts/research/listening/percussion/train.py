"""One CPU, no IO beyond sealed training folds and fixed earlier models.
Run e.g. python train.py WORK mine --loss balanced --mining 2.
No validation criterion in the optimizer. Compare quantized heads later.
"""
from pathlib import Path
import argparse, sys, json, time, platform
from collections import Counter
import numpy as np
from scipy.special import expit
import torch
from torch import nn
from torch.nn import functional as F
from study import Bank,classes,oldlogits,prior,lab,subset,sha,read,store

def controls(root):
    lock=read(Path(__file__).parent.parent/'NOISE-CHOICE.json')
    nets={'old':None}
    assert sha(Path('engine/hits.json').read_bytes())==lock['source']['head']
    for path,key,member,id in [('broad-net','first','both28','initial'),('noise-net','network','twice28','twice28i8')]:
        raw=(root.parent/(path+'.json')).read_bytes()
        assert sha(raw)==lock['source'][key]
        s=json.loads(raw)['models'][member]
        scale=s['scale8']
        nets[id]=np.floor(np.array(s['weights'])/scale+.5)*scale
    return nets

def hard(bank,models):
    # Independent class errors. Mine at most one per 50 ms, never the
    # ambiguous ring within +/-50 ms of a real attack of this class.
    est=np.maximum.reduce([expit(oldlogits(bank.x,w)) for w in models.values()])
    selected=np.zeros_like(bank.y)
    groups=Counter()
    for (a,b),tag in zip(bank.bounds,bank.rows):
        responsible=tag.get('actors',[])
        for k in range(3):
            is_wrong=est[a:b,k]>.20
            for kind,t in tag['truth']:
                if kind==k:is_wrong&=np.abs(bank.times[a:b]-t)>.05
            picks=np.where(is_wrong)[0]+a
            marked=[]
            for j in picks[np.argsort(-est[picks,k],kind='stable')]:
                if any(abs(q-bank.times[j])<.05 for q in marked):continue
                marked.append(bank.times[j])
                selected[j,k]=est[j,k]
                near=min(responsible,key=lambda v:abs(v['time']-bank.times[j]),default=None)
                label='tail'
                if near and abs(near['time']-bank.times[j])<=.08:label=classes[near['kind']]
                if not responsible:label='procedural'
                groups[label]+=1
    assert not np.any(bank.y*selected)
    return selected,dict(sorted(groups.items()))

def train(args):
    torch.set_num_threads(1)
    torch.manual_seed(args.seed)
    torch.use_deterministic_algorithms(True)
    begin=time.monotonic()
    sources={}
    models=controls(args.work)
    tasks=[(prior[0],1),(prior[1],args.broad)]
    if not args.clean:tasks.extend([(key,1) for key in prior[2:]])
    if args.bank!='none':tasks.append((args.bank+'-train',args.room))
    if args.silent:tasks.append(('silent-train',args.silent))
    columns=subset(args.columns)
    xx=[];yy=[];ww=[];tt=[]
    for key,mult in tasks:
        assert key in prior+lab and mult>0
        b=Bank(args.work,key)
        errors,counts=hard(b,models)
        w=np.full_like(b.y,float(mult))
        if args.mining>0:w*=1+args.mining*errors
        # The target for a single physical hit may span several nearby
        # candidates. Optionally balance the weight per resulting event.
        if args.normalize:
            for (p,q),tag in zip(b.bounds,b.rows):
                for k,t in tag['truth']:
                    chosen=np.flatnonzero(np.abs(b.times[p:q]-t)<.023)+p
                    if len(chosen)>0:w[chosen,k]*=2/len(chosen)
        sources[key]={'features':b.digest,'truth':b.target,'n':len(b.y),
            'positive':b.y.sum(axis=0).astype(int).tolist(),'mined':counts,'byClass':(errors>0).sum(axis=0).tolist()}
        xx.append(b.x[:,columns])
        yy.append(b.y)
        ww.append(w)
        tt.append(expit(oldlogits(b.x,models['twice28i8'])))
        print(key,len(b.x),sources[key]['positive'],counts,flush=True)
    x=np.concatenate(xx,axis=0)
    y=torch.from_numpy(np.concatenate(yy))
    weights=torch.from_numpy(np.concatenate(ww))
    soft=torch.from_numpy(np.concatenate(tt))
    center=x.mean(0,dtype='f8').astype('f4')
    scale=np.maximum(args.floor,x.std(0,dtype='f8')).astype('f4')
    x=torch.from_numpy(np.ascontiguousarray((x-center)/scale))
    hidden=args.width
    layers=nn.Sequential(nn.Linear(len(columns),hidden),nn.Tanh(),
                            nn.Dropout(args.dropout),nn.Linear(hidden,3))
    opt=torch.optim.AdamW(layers.parameters(),lr=args.lr,weight_decay=.025)
    pos=y.sum(0);neg=len(x)-pos
    if args.loss=='balanced':
        # Effective-number weighting, capped for rare labels.
        beta=.99996
        gain=torch.minimum(torch.full_like(pos,6),(1-beta**neg)/(1-beta**pos))
    elif args.loss=='sqrt':
        gain=torch.minimum(torch.full_like(pos,4),torch.sqrt(neg/pos))
    else:gain=torch.ones_like(pos)
    weighted=weights*(1+y*(gain-1))
    # A true independent focal baseline (no effective-number factor).
    print(len(y),len(columns),hidden,args.loss,gain.tolist(),flush=True)
    traces=[]
    count=0
    for epoch in range(args.epochs):
        rate=args.lr*(.13+.87*.5*(1+np.cos(np.pi*epoch/args.epochs)))
        for g in opt.param_groups:g['lr']=rate
        total=0.
        for batch in torch.randperm(len(x)).split(args.batch):
            raw=layers(x[batch])
            target=y[batch]
            elem=F.binary_cross_entropy_with_logits(raw,target,reduction='none')
            if args.loss=='focal':elem=elem*(-torch.expm1(-elem)).pow(1.5)
            if args.distill:
                aux=F.binary_cross_entropy_with_logits(raw,soft[batch],reduction='none')
                elem=elem+args.distill*aux
            loss=(elem*weighted[batch]).mean()
            total+=float(loss.detach())*len(raw)
            opt.zero_grad(set_to_none=True)
            loss.backward()
            opt.step()
            count+=1
        if epoch==0 or epoch%5==4 or epoch==args.epochs-1:
            traces.append([epoch+1,round(total/len(x),7)])
            print(*traces[-1],round(time.monotonic()-begin,3),flush=True)
    p,b,q,c=[t.detach().numpy().astype('f8') for t in layers.parameters()]
    p=p.T/scale[:,None]
    b=b-center@p
    theta=np.concatenate((p.ravel(),b,q.T.ravel(),c))
    assert np.isfinite(theta).all()
    # Export affine parameters on raw inputs, including training-only
    # centering and scale. The browser need not gather population stats.
    cfg={k:v for k,v in vars(args).items() if k not in ('work','label')}
    code={n:sha(Path(__file__).with_name(n).read_bytes()) for n in ('study.py','train.py')}
    result={'config':cfg,'sources':sources,'code':code,'python':platform.python_version(),
        'torch':torch.__version__,'numpy':np.__version__,'updates':count,'loss':traces,
        'gain':gain.tolist(),'inputs':columns.tolist(),'weights':theta.tolist()}
    path=args.work/(args.label+'-trainmodel.json')
    store(path,result)
    print(args.label,sha(path.read_bytes()))

def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('work',type=Path)
    parser.add_argument('label')
    parser.add_argument('--columns',default='all')
    parser.add_argument('--bank',choices=['room','dry','solo','none'],default='room')
    parser.add_argument('--clean',action='store_true',help='Omit the two prior nuisance banks')
    parser.add_argument('--normalize',action='store_true')
    parser.add_argument('--loss',choices=['plain','balanced','sqrt','focal'],default='balanced')
    for k,v in dict(width=28,seed=610338,epochs=32,batch=896,room=3.,silent=1.,broad=2.,lr=.006,
                    mining=2.,floor=.14,dropout=.06,distill=0.).items():
        parser.add_argument('--'+k,type=type(v),default=v)
    train(parser.parse_args())
if __name__=='__main__':main()
