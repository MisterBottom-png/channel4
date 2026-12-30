"""Train only on registered training folds. No early stopping on test recordings.
The input standardization is folded into the first affine map at export.
"""
import argparse, time, platform
from pathlib import Path
import numpy as np
import torch
from torch import nn
from torch.nn import functional as nnf
from local import Lab, rows, priorprob, here, store, sha
import train as original

def parts(a):
    original.classes=original.classes[:9]+['strings']
    models=original.controls(a.root.parent/'percussion')
    cfg=[('first',a.first),('broad',a.broad),('tough',a.tough),('wide',a.wide),
         ('room',a.room),('silent',a.silent),('density',a.density),('stress',a.stress),('strings',a.strings)]
    for name,g in cfg:
        if not g:continue
        assert g>0
        key=name+'-train'
        b=Lab(a.root/'features',a.cache,key,True)
        hard,tallies=original.hard(b,models)
        prob=priorprob(b).astype('f4') if a.focus or a.teacher else np.zeros_like(b.y)
        err=(b.d>.05)*(prob>.20)*prob
        weight=np.full_like(b.y,g)
        weight*=1+a.mining*hard+a.focus*err
        weight[b.none]*=a.negative
        weight[b.low]*=a.low
        weight[b.ghost,1]*=a.ghost
        weight[b.combo]*=1+(a.combo-1)*b.y[b.combo]
        weight[:,1]*=1+(a.snare-1)*b.y[:,1]
        if a.normalize:
            # Compensate for clustered proposals, not the number of sources.
            for (p,q),tag in zip(b.bounds,b.rows):
                for k,t in tag['truth']:
                    chosen=np.flatnonzero(np.abs(b.times[p:q]-t)<.023)+p
                    if len(chosen)>0:weight[chosen,k]*=2/len(chosen)
        y=b.y
        if a.soft:
            # Share the loss across nearby candidate locations. Exact event
            # matching always uses the untouched seconds in the reference.
            y=np.clip((.036-b.d)/.026,0.,1.).astype('f4')
        facts=dict(features=b.source,targets=b.target,proposals=len(b.x),
                   contacts=b.hit_count.tolist(),mined=tallies,
                   support=(hard>0).sum(axis=0).tolist(),extra=(err>0).sum(axis=0).tolist())
        yield key,b,y,weight,prob,facts

def load(a,inputs):
    features=[];labels=[];mass=[];teachers=[];catalog={}
    for name,b,y,w,p,facts in parts(a):
        catalog[name]=facts
        print(name,len(y),facts['contacts'],flush=True)
        features.append(b.x[:,inputs])
        labels.append(y)
        mass.append(w)
        teachers.append(p)
    x=np.concatenate(features)
    y=torch.from_numpy(np.concatenate(labels))
    w=torch.from_numpy(np.concatenate(mass))
    p=torch.from_numpy(np.concatenate(teachers))
    center=x.mean(0,dtype='f8').astype('f4')
    scale=np.maximum(a.floor,x.std(0,dtype='f8')).astype('f4')
    x=torch.from_numpy(np.ascontiguousarray((x-center)/scale))
    return x,y,w,p,center,scale,catalog

def schedule(a):
    code={n:sha((here/n).read_bytes()) for n in ['local.py','fit.py','../percussion/train.py','../percussion/decision.py']}
    torch.set_num_threads(1)
    torch.manual_seed(a.seed)
    torch.use_deterministic_algorithms(True)
    begin=time.monotonic()
    hidden=[int(n) for n in a.hidden.split(',')]
    inputs=rows(a.columns)
    x,y,w,teacher,center,scale,catalog=load(a,inputs)
    positive=y.sum(0)
    neg=len(y)-positive
    if a.loss=='balanced':
        beta=a.beta
        gain=torch.minimum(torch.full_like(positive,6),(1-beta**neg)/(1-beta**positive))
    elif a.loss=='sqrt':
        gain=torch.minimum(torch.full_like(positive,4),torch.sqrt(neg/positive))
    else:gain=torch.ones_like(positive)
    w*=1+y*(gain-1)
    activation={'tanh':nn.Tanh,'relu':nn.ReLU,'silu':nn.SiLU}[a.mode]
    modules=[]
    for i,(m,n) in enumerate(zip([len(inputs)]+hidden,hidden+[3])):
        modules.append(nn.Linear(m,n))
        if i<len(hidden):
            modules.extend([activation(),nn.Dropout(a.dropout)])
    net=nn.Sequential(*modules)
    opt=torch.optim.AdamW(net.parameters(),lr=a.lr,weight_decay=.025)
    print(len(y),len(inputs),hidden,a.loss,gain.tolist(),flush=True)
    traces=[]
    steps=0
    for epoch in range(a.epochs):
        rate=a.lr*(.13+.87*.5*(1+np.cos(np.pi*epoch/a.epochs)))
        for g in opt.param_groups:g['lr']=rate
        total=0.
        for batch in torch.randperm(len(x)).split(a.batch):
            raw=net(x[batch])
            target=y[batch]
            elem=nnf.binary_cross_entropy_with_logits(raw,target,reduction='none')
            if a.loss=='focal':elem=elem*(-torch.expm1(-elem)).pow(a.gamma)
            if a.teacher:
                aux=nnf.binary_cross_entropy_with_logits(raw,teacher[batch],reduction='none')
                elem+=a.teacher*aux
            loss=(elem*w[batch]).mean()
            total+=float(loss.detach())*len(raw)
            opt.zero_grad(set_to_none=True)
            loss.backward()
            opt.step()
            steps+=1
        if epoch==0 or epoch%5==4 or epoch==a.epochs-1:
            traces.append([epoch+1,round(total/len(x),7)])
            print(*traces[-1],round(time.monotonic()-begin,3),flush=True)
    values=[]
    for layer in net:
        if not isinstance(layer,nn.Linear):continue
        weight=layer.weight.detach().numpy().T.astype('f8')
        bias=layer.bias.detach().numpy().astype('f8')
        if not values:
            weight/=scale[:,None]
            bias-=center@weight
        values.extend([weight.ravel(),bias])
    theta=np.concatenate(values)
    assert np.isfinite(theta).all()
    cfg={k:v for k,v in vars(a).items() if k not in ('root','cache','label')}
    assert all(sha((here/n).read_bytes())==d for n,d in code.items())
    result=dict(config=cfg,sources=catalog,code=code,python=platform.python_version(),torch=torch.__version__,
        numpy=np.__version__,steps=steps,loss=traces,gain=gain.tolist(),inputs=inputs.tolist(),hidden=hidden,
        activation=a.mode,weights=theta.tolist())
    path=a.root/(a.label+'-net.json')
    store(path,result)
    print(a.label,sha(path.read_bytes()))

def args(argv=None):
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('root',type=Path)
    p.add_argument('cache',type=Path)
    p.add_argument('label')
    p.add_argument('--columns',default='frozen')
    p.add_argument('--hidden',default='28')
    p.add_argument('--mode',choices=['tanh','relu','silu'],default='tanh')
    p.add_argument('--loss',choices=['plain','balanced','sqrt','focal'],default='balanced')
    p.add_argument('--soft',action='store_true')
    p.add_argument('--normalize',action='store_true')
    for k,v in dict(seed=610338,epochs=48,batch=896,first=1.,broad=3.,room=2.,tough=1.,wide=1.,silent=1.,
                  density=1.,stress=.56,strings=1.,low=1.,ghost=1.,combo=1.,snare=1.,negative=1.,teacher=0.,
                  mining=2.,focus=0.,beta=.99996,gamma=1.5,lr=.006,dropout=.15,floor=.14).items():
        p.add_argument('--'+k,type=type(v),default=v)
    return p.parse_args(argv)
if __name__=='__main__':schedule(args())
