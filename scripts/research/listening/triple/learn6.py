"""Paired effects on one mixed signal. Train only. No proposal time, name,
partition, intervention status or other rendition enters the classifier.
"""
from pathlib import Path
import numpy as np
import sys,time,base64,platform
from collection6 import Panel,fit,read,sha,store,home,locked
import torch
from torch import nn
from torch.nn import functional as fn

def data(root,cache):
    out=[]
    for key in fit:
        b=Panel(root,cache,key,True)
        hard=np.zeros_like(b.d,'f4')
        for k in range(3):
            errors=(b.d[:,k]>.0500001)&(b.p[:,k]>.105)
            ids=np.flatnonzero(errors)
            clips=b.bounds[:,1].searchsorted(ids,side='right')
            # Keep only the highest posterior in any +/-50 ms region
            # with no same-family reference, within this training fold.
            chosen={}
            for j in np.argsort(-b.p[ids,k],kind='stable'):
                loc=chosen.setdefault(clips[j],[])
                i=ids[j]
                if all(abs(b.frames[i]-f)>=10 for f in loc):
                    hard[i,k]=b.p[i,k]
                    loc.append(b.frames[i])
        b.hard=hard
        # The large raw spectra are no longer needed in memory.
        del b.meta,b.x,b.rows
        out.append(b)
        print('training',key,b.n,len(b.pairs),flush=True)
    return out

def inputs(data,c):
    ids=c['outputs']
    cols=c['columns']
    arrays=[]
    base=0
    pairs=[]
    summary={}
    for b in data:
        kind=b.name.split('-')[0]
        gain=dict(first=1.,broad=1.6,tough=1.,wide=1.,room=1.,silent=.7,density=.95,stress=.45,
                  strings=.75,contrast=.75,wire=.58,exchange=.37,repeat=.34,add=c['extra'])[kind]
        if kind!='add':gain*=c['kit']
        if not gain:continue
        y=b.y[:,ids].astype('f4')
        w=(gain*b.levels.copy())[:,None]*np.ones_like(y)
        w*=1+c['mine']*b.hard[:,ids]
        w[b.nodrum]*=c['negative']
        w[b.ring[:,ids]]*=c['tail']
        w[b.weak[:,ids]]*=c['ghost']
        w[y>0]*=c['positive']
        w[b.one[:,ids]]*=c['near']
        w[(b.d[:,ids]>.05)&(b.d.min(1)<.025)[:,None]]*=c['other']
        w[(y>0)&((b.d<.033).sum(1)>1)[:,None]]*=c['overlap']
        near=b.d[:,ids]
        w[(near>=.023)&(near<=.041)]*=.34
        if c['soft']:y+=c['soft']*(np.clip((.036-near)/.024,0,1)-y)
        r=b.ring[:,ids].astype('f4')
        central=b.one[:,ids].astype('f4')
        # Additional onset targets label selected fresh proposals and the
        # previous hit's ringing without requiring any stem at inference.
        aux=np.column_stack([central,r])
        z=b.z[:,cols].copy()
        p=b.p[:,ids]
        l=np.log((p+1e-8)/(1-p+1e-8)).clip(-14,14).astype('f4')
        # Retain contacts, their neighbors, hard negatives and a fixed
        # representative background sample. The subset is fit-only.
        keep=(b.d.min(1)<.042)|(b.p.max(1)>.075)
        keep|=np.random.default_rng(7631+len(arrays)).random(len(y))<.17
        if 'add'==kind:
            keep[b.pairs[:,:2].ravel()]=True
            im=np.cumsum(keep)-1+base
            for a,q,k,m in b.pairs:
                if k not in ids:continue
                pairs.append([im[a],im[q],ids.index(k),int(m+(1<<k)==7)])
        summary[b.name]=dict(source=b.digest,used=int(keep.sum()),mined=(b.hard[:,ids]>0).sum(0).tolist(),
            ring=r[keep].sum(0).astype(int).tolist(),fresh=central[keep].sum(0).astype(int).tolist())
        arrays.append([t[keep] for t in (z,l,y,w,aux)])
        base+=keep.sum()
    a=[torch.from_numpy(np.concatenate(z)) for z in zip(*arrays)]
    a[3]/=a[3].mean()
    pair=torch.tensor(pairs,dtype=torch.long).reshape(-1,4)
    return (*a,pair,summary)

def simulated(weight,apply):
    if not apply:return weight
    with torch.no_grad():
        gain=(weight.abs().amax(1,keepdim=True)/127.).clamp(min=1e-10)
        value=torch.round(weight/gain).clamp(-127,127)*gain
    return weight+(value-weight).detach()

def quantized(layers):
    out=[]
    for weight,bias in layers:
        # Match the FP32 training operation and store exactly those scales.
        s=np.maximum(abs(weight).max(axis=0)/np.float32(127.),np.float32(1e-10)).astype('<f4')
        q=np.rint(weight/s).clip(-127,127).astype('i1')
        out.extend([q.tobytes(),s.tobytes(),bias.astype('<f4').tobytes()])
    return b''.join(out)

def layers(c,raw):
    u=[]
    at=0
    m=len(c['columns'])
    for n in (c['width'],len(c['outputs'])):
        q=np.frombuffer(raw,'i1',count=n*m,offset=at).reshape(m,n)
        at+=m*n
        v=np.frombuffer(raw,'<f4',count=2*n,offset=at).astype('f8')
        at+=8*n
        u.append((q*v[:n],v[n:]))
        m=n
    assert at==len(raw)
    return u

def compute(model,x,fp=False):
    c=model['config']
    raw=base64.b64decode(model['int8'])
    assert len(raw)==model['bytes'] and sha(raw)==model['payload']
    (a,b),(z,t)=[(np.array(w),np.array(b)) for w,b in model['float']] if fp else layers(c,raw)
    return np.tanh(x[:,c['columns']].astype('f8')@a+b)@z+t

def run(dataset,c,out,name):
    torch.manual_seed(c['seed'])
    torch.set_num_threads(1)
    torch.use_deterministic_algorithms(True)
    begin=time.monotonic()
    x,prior,y,weight,aux,pairs,summary=inputs(dataset,c)
    n,m=x.shape
    width=c['width'];d=y.shape[1]
    assert len(set(c['columns']))==m
    first=nn.Linear(m,width);outcome=nn.Linear(width,d);extra=nn.Linear(width,d*2)
    optimizer=torch.optim.AdamW([*first.parameters(),*outcome.parameters(),*extra.parameters()],
            lr=c['lr'],weight_decay=c['decay'],foreach=False)
    batch=c['batch']
    steps=(n+batch-1)//batch
    # Pair loss uses the closest actual proposal in each rendition.
    # No extra proposal may be inserted at the label.
    need=c['rank'] or c['stable']
    if need:assert len(pairs)
    indices=torch.arange(96)
    k0=torch.arange(d)[None,:]
    total=0.
    for epoch in range(c['epochs']):
        optimizer.param_groups[0]['lr']=c['lr']*(1-.89*(epoch/c['epochs'])**2)
        sequence=torch.randperm(n)
        sample=torch.randint(len(pairs),(steps,len(indices))) if need else None
        use=c['qat'] and epoch*2>=c['epochs']
        for j,i in enumerate(sequence.split(batch)):
            if need:
                a,b,k,full=pairs[sample[j]].T
                inputs_ix=torch.cat([i,a,b])
            else:inputs_ix=i
            f=x.index_select(0,inputs_ix)
            if c['dropbase']:
                f[:,:3]*=(torch.rand(len(f),1)>c['dropbase'])
            if c['noise']:f+=torch.randn_like(f)*c['noise']
            h=torch.tanh(fn.linear(f,simulated(first.weight,use),first.bias))
            logits=fn.linear(fn.dropout(h,c['dropout']),simulated(outcome.weight,use),outcome.bias)
            if c['skip']:logits=logits+c['skip']*prior.index_select(0,inputs_ix)
            yy=y.index_select(0,i)
            pr=logits[:len(i)]
            w=weight.index_select(0,i)
            cost=fn.binary_cross_entropy_with_logits(pr,yy,reduction='none')
            if c['focal']:cost*=torch.abs(torch.sigmoid(pr)-yy).pow(c['focal'])
            loss=(w*cost).mean()
            if need:
                before,after=logits[len(i):].chunk(2)
                diff=after-before
                impact=fn.softplus(1.3-diff[indices,k])
                if c['rank']:loss+=c['rank']*((1+(c['joint']-1)*full)*impact).mean()
                if c['stable']:
                    # Penalize a high score with the source absent. Do not
                    # charge the other label for an actual overlapping hit.
                    z=fn.softplus(before[indices,k]).mean()
                    absent=(y.index_select(0,b)==0)&(y.index_select(0,a)==0)&(k0!=k[:,None])
                    move=(fn.relu(torch.sigmoid(after)-torch.sigmoid(before)-.03)*absent).mean()
                    loss+=c['stable']*(z+1.6*move)
            if c['aux']:
                a0=aux.index_select(0,i)
                fresh=fn.binary_cross_entropy_with_logits(extra(h[:len(i)]),a0,reduction='none')
                loss+=c['aux']*((1+2*a0)*fresh).mean()
            if c['sparse']:loss+=c['sparse']*first.weight.abs().mean()
            optimizer.zero_grad(set_to_none=True)
            loss.backward()
            optimizer.step()
            total+=float(loss.detach())
    full=[(w.weight.detach().numpy().T.copy(),w.bias.detach().numpy().copy()) for w in (first,outcome)]
    raw=quantized(full)
    record=dict(name=name,config=c,lock=locked,
         inputs=summary,paired=len(pairs),rows=n,loss=total/(steps*c['epochs']),
         env=dict(numpy=np.__version__,torch=str(torch.__version__),python=platform.python_version(),threads=torch.get_num_threads()),
         code={k:sha((home/k).read_bytes()) for k in ['collection6.py','learn6.py']},
         float=[(x.tolist(),b.tolist()) for x,b in full],int8=base64.b64encode(raw).decode(),payload=sha(raw),bytes=len(raw))
    store(out/(name+'-head.json'),record)
    print(name,n,len(pairs),len(raw),round(record['loss'],6),round(time.monotonic()-begin,2),record['payload'][:10],flush=True)

if __name__=='__main__':
    from variants6 import options
    root,cache,out=map(Path,sys.argv[1:4])
    configs=options()
    dataset=data(root,cache)
    for name in sys.argv[4:]:run(dataset,configs[name],out,name)
