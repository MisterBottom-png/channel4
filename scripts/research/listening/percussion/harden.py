"""Second-stage rehearsal with asynchronous nuisance mixtures.
No held examples or recording information are ever passed to the optimizer.
Only the research candidate file changes, no extra runtime branches.
"""
import numpy as np
from pathlib import Path
import argparse
from scipy.special import expit
from types import SimpleNamespace
import torch
from torch import nn
from torch.nn import functional as F
from study import inputs,read,sha,store,Bank,prior,lab
from decision import logits,encode

def mixed(work,fold):
    key,seed,n=('density-train',81501,240) if fold=='train' else ('density-check',83501,112)
    meta,digest,table=inputs(work,key)
    path=work/(key+'-truth.json')
    ref=read(path)
    assert meta['fold']==ref['fold']==fold
    assert ref['prior']==digest and not ref['proof']
    assert meta['source']['density.mjs']==sha(Path(__file__).with_name('density.mjs').read_bytes())
    assert len(meta['rows'])==len(ref['labels'])==n
    assert np.isfinite(table).all()
    y=np.zeros((len(table),3),dtype='f4')
    times=table[:,0].astype('f8')/200
    bounds=[]
    for i,(tag,r) in enumerate(zip(ref['labels'],meta['rows'])):
        assert tag['seed']==r['seed']==i+seed
        a=r['offset'];b=a+r['n']
        assert 0<=a<b<=len(times)
        bounds.append((a,b))
        for k,t in tag['truth']:
            assert 0<=t<r['duration']
            y[a:b,k]=np.maximum(y[a:b,k],np.abs(times[a:b]-t)<.023)
    return SimpleNamespace(name=key,rows=ref['labels'],meta=meta,digest=digest,target=sha(path.read_bytes()),
                         x=table[:,1:],y=y,times=times,bounds=bounds)

def refine(work,initial,id,amount,epochs,rate,mode):
    base=work/(initial+'-trainmodel.json')
    start=read(base)
    cfg=start['config']
    torch.set_num_threads(1)
    torch.manual_seed(68135)
    torch.use_deterministic_algorithms(True)
    sizes=start['inputs']
    inputs,targets,cost=[],[],[]
    record={}
    sources=list(start['sources'])
    assert set(sources).issubset(set(prior+lab))
    seed=encode(start,'f32')
    errorCounts={}
    for key in sources+['density-train']:
        if key=='density-train':
            b=mixed(work,'train')
            w=amount
        else:
            b=Bank(work,key)
            assert b.digest==start['sources'][key]['features'] and b.target==start['sources'][key]['truth']
            w=cfg['broad'] if key=='broad-train' else cfg['room'] if key=='room-train' else 1.
        prob=expit(logits(b.x,seed))
        # Mine a new set of candidates scored with the provisional model.
        # Exempt the timing margin around the correct attack.
        miss=np.zeros_like(b.y)
        if key=='density-train':
            for (p,q),row in zip(b.bounds,b.rows):
                for k in range(3):
                    other=prob[p:q,k]>.15
                    for c,t in row['truth']:
                        if c==k:other&=np.abs(b.times[p:q]-t)>.05
                    focus=np.where(other)[0]+p
                    marked=[]
                    for j in focus[np.argsort(-prob[focus,k])]:
                        if all(abs(a-b.times[j])>=.05 for a in marked):
                            marked.append(b.times[j])
                            miss[j,k]=prob[j,k]
            errorCounts[key]=(miss>0).sum(axis=0).tolist()
        assert not np.any(miss*b.y)
        importance=np.full_like(b.y,float(w))
        if mode=='negative' and key=='density-train':
            for (p,q),row in zip(b.bounds,b.rows):
                if row['truth']:importance[p:q]=0
        if mode!='uniform':importance*=1+2*miss
        inputs.append(b.x[:,sizes]);targets.append(b.y);cost.append(importance)
        record[key]={'features':b.digest,'truth':b.target}
    x=np.ascontiguousarray(np.concatenate(inputs))
    y=torch.from_numpy(np.concatenate(targets))
    w=torch.from_numpy(np.concatenate(cost))
    # Reuse the pre-existing objective's class gains.
    w*=1+y*(torch.tensor(start['gain'])-1)
    m=len(sizes);h=cfg['width']
    p=np.asarray(start['weights'])
    a=p[:m*h].reshape(m,h)
    b=p[m*h:(m+1)*h]
    q=p[(m+1)*h:-3].reshape(h,3)
    c=p[-3:]
    center=x.mean(0,dtype='f8')
    scale=x.std(0,dtype='f8').clip(cfg['floor'])
    initial_values=[a*scale[:,None],b+center@a,q,c]
    x=torch.from_numpy(((x-center)/scale).astype('f4'))
    values=[nn.Parameter(torch.tensor(v,dtype=torch.float32)) for v in initial_values]
    ref=[v.detach().clone() for v in values]
    opt=torch.optim.AdamW(values,lr=rate,weight_decay=.025)
    trace=[]
    for epoch in range(epochs):
        loss0=0.
        for ix in torch.randperm(len(x)).split(896):
            a,b,q,c=values
            z=torch.tanh(x[ix]@a+b)@q+c
            reg=sum((t-p).square().mean() for t,p in zip(values,ref))
            loss=(F.binary_cross_entropy_with_logits(z,y[ix],reduction='none')*w[ix]).mean()+.65*reg
            loss0+=float(loss.detach())*len(ix)
            opt.zero_grad(set_to_none=True)
            loss.backward()
            opt.step()
        trace.append(round(loss0/len(x),7))
        print(id,epoch+1,trace[-1],flush=True)
    a,b,q,c=[t.detach().numpy().astype('f8') for t in values]
    a=a/scale[:,None]
    p=np.concatenate([a.ravel(),b-center@a,q.ravel(),c])
    record={'config':cfg,'sources':record,'code':{**start['code'],'harden.py':sha(Path(__file__).read_bytes())},
            'rehearsal':{'parent':sha(base.read_bytes()),'source':initial,'amount':amount,'epochs':epochs,
                          'rate':rate,'mode':mode,'errors':errorCounts},
            'loss':trace,'gain':start['gain'],'inputs':sizes,'weights':p.tolist()}
    store(work/(id+'-trainmodel.json'),record)
if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('work',type=Path)
    parser.add_argument('base')
    parser.add_argument('label')
    parser.add_argument('weight',type=float)
    parser.add_argument('--epochs',type=int,default=5)
    parser.add_argument('--rate',type=float,default=.00085)
    parser.add_argument('--mode',choices=['hard','uniform','negative'],default='hard')
    args=parser.parse_args()
    refine(args.work,args.base,args.label,args.weight,args.epochs,args.rate,args.mode)
