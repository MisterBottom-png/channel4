"""Paired simultaneous-hit training against proposal regions. Only
training inputs enter the fit. There is no region search in inference.
"""
from pathlib import Path
import base64,platform,sys
import numpy as np
import torch
from torch.nn import functional as fn
from collection6 import fit,home,locked,read,sha,store,cuts
from learn6 import data,inputs,quantized,simulated
from dye6 import add_colour
from variants6 import standard

names=['ex6_contact','ex6_peak','ex6_pool','ex6_full']

def regions(b,cols):
    assert b.training and b.name=='add-train'
    aid=read(b.targets)['labels']
    indices=[];labels=[];joint=[]
    for a,d,k,m in b.pairs:
        if not k:continue
        region=[]
        for present,i in enumerate((a,d)):
            j=np.searchsorted(b.bounds[:,1],i,side='right')
            row=aid[j]
            mask=m|(int(present)<<int(k))
            assert row['mask']==mask
            if present:assert row['seed']==seed
            else:seed=row['seed']
            start,end=b.bounds[j]
            delta=np.abs(b.times[start:end]-row['added'][k]['time'])
            if present:ok=delta<.023
            else:ok=(delta<=.0500001)&(b.d[start:end,k]>.0500001)
            use=np.flatnonzero(ok)+start
            ids=[i,*[z for z in use if z!=i]]
            assert all(b.y[h,k]==present for h in ids)
            region.append(ids)
        indices.append(region)
        labels.append(k-1)
        joint.append(mask==7)
    assert len(indices)==8259
    q=max(len(v) for row in indices for v in row)
    n=len(labels)
    points=np.zeros((n,2,q),dtype='i8')
    valid=np.zeros(points.shape,dtype=bool)
    for i,row in enumerate(indices):
        for j,slots in enumerate(row):
            points[i,j,:len(slots)]=slots
            valid[i,j,:len(slots)]=True
    k=np.array(labels,dtype='i8')
    px=b.p[points,k[:,None,None]+1]
    prior=np.log((px+1e-8)/(1-px+1e-8)).clip(-14,14)
    cutoff=cuts[k+1]
    prior-=np.log(cutoff/(1.-cutoff))[:,None,None]
    ix=np.where(valid,prior,-np.inf).argmax(2)
    high=np.max(valid & (prior>=0),axis=2)
    moves={}
    for j,key in enumerate(('snare','cymbal')):
        m=k==j
        moves[key]=dict(pairs=int(m.sum()),full=int(np.array(joint)[m].sum()),
            nearestMiss=((prior[m,:,0]<0)&high[m]).sum(0).tolist(),
            stronger=(ix[m]>0).sum(0).tolist(),multiple=(valid[m].sum(2)>1).sum(0).tolist())
    print('training slots',q,moves,flush=True)
    bank=(b.z[points][:,:,:,cols],k,np.asarray(joint,'f4'),prior.astype('f4'),valid,ix)
    return [torch.from_numpy(np.ascontiguousarray(t)) for t in bank],moves

def layer(weights):
    a,b=weights
    z=torch.nn.Linear(len(a),len(b))
    with torch.no_grad():
        z.weight.copy_(torch.tensor(a,dtype=torch.float32).T)
        z.bias.copy_(torch.tensor(b,dtype=torch.float32))
    return z

def fit_one(out,name,source,c,ordinary,bags):
    x,_,y,weights,_,pairs,summary=ordinary
    table,k,full,prior,valid,peak=bags
    assert torch.equal(k,pairs[:,2]) and torch.equal(full,pairs[:,3].float())
    torch.manual_seed(c['event']['seed'])
    low,high=map(layer,source['float'])
    settings=c['event']
    def head(t,drop=False):
        h=torch.tanh(fn.linear(t,simulated(low.weight,True),low.bias))
        return fn.linear(fn.dropout(h,c['dropout'] if drop else 0.),simulated(high.weight,True),high.bias)
    with torch.no_grad():teacher=torch.sigmoid(head(x))
    opt=torch.optim.AdamW([*low.parameters(),*high.parameters()],lr=settings['rate'],
                         weight_decay=c['decay'],foreach=False)
    batch=c['batch']
    steps=(len(x)+batch-1)//batch
    clips=len(k)
    total=0.
    for epoch in range(settings['epochs']):
        opt.param_groups[0]['lr']=settings['rate']*(1-.80*(epoch/settings['epochs'])**2)
        sequence=torch.randperm(len(x))
        draws=torch.randint(clips,(steps,128))
        for rows,which in zip(sequence.split(batch),draws,strict=True):
            scores=head(x[rows],True)
            loss=(weights[rows]*fn.binary_cross_entropy_with_logits(scores,y[rows],reduction='none')).mean()
            loss+=.4*fn.binary_cross_entropy_with_logits(scores,teacher[rows])
            # Compare the same eight-rendering group one changed component
            # at a time. The sign of the class change is known in training.
            preds=head(table[which])
            label=k[which,None,None,None].expand(-1,2,preds.shape[2],1)
            raw=preds.gather(3,label).squeeze(3)
            z=prior[which]+(.75*raw).clamp(-5.5,5.5)
            if name=='ex6_contact':event=z[:,:,0]
            elif name=='ex6_peak':event=z.gather(2,peak[which,:,None]).squeeze(2)
            else:event=z.masked_fill(~valid[which],-100.).max(2).values
            absent,added=event.unbind(1)
            costs=fn.softplus(1.3+absent-added)+fn.softplus(added.neg())+fn.softplus(absent)
            w=(1.+full[which]) if name=='ex6_full' else torch.ones_like(costs)
            loss+=.15*(w*costs).sum()/w.sum()
            opt.zero_grad(set_to_none=True)
            loss.backward()
            opt.step()
            total+=float(loss.detach())
    layers=[(v.weight.detach().numpy().T.copy(),v.bias.detach().numpy().copy()) for v in [low,high]]
    raw=quantized(layers)
    assert len(raw)==832
    record=dict(name=name,config=c,lock=locked,inputs=summary,paired=clips,rows=len(x),
        loss=total/(steps*settings['epochs']),
        env=dict(numpy=np.__version__,torch=str(torch.__version__),python=platform.python_version(),threads=torch.get_num_threads()),
        code={f:sha((home/f).read_bytes()) for f in ['experiment_event6.py','collection6.py','dye6.py','learn6.py','screen6.py','variants6.py']},
        float=[(x.tolist(),b.tolist()) for x,b in layers],int8=base64.b64encode(raw).decode(),payload=sha(raw),bytes=len(raw))
    store(out/(name+'-head.json'),record)
    print(name,record['rows'],clips,record['payload'][:14],record['loss'],flush=True)

def main(root,cache,out,initial,selected):
    torch.set_num_threads(1)
    torch.use_deterministic_algorithms(True)
    assert selected and set(selected)<=set(names)
    ref=initial/'dye_normal_high-head.json'
    source=read(ref)
    assert source['lock']==locked and list(source['inputs'])==fit
    c=source['config']
    assert c['colour'] and not c['skip'] and c['width']==24 and c['outputs']==[1,2]
    assert all(c[k]==v for k,v in standard.items() if k!='columns')
    assert all(sha((home/k).read_bytes())==d for k,d in source['code'].items())
    bank=data(root,cache)
    for b in bank:add_colour(root,cache,b)
    ordinary=inputs(bank,c)
    assert ordinary[-1]==source['inputs']
    pooled,counts=regions(bank[-1],c['columns'])
    for name in selected:
        extra=dict(seed=3154709,epochs=6,rate=.0018,mode=name,initial=sha(ref.read_bytes()),training=counts)
        fit_one(out,name,source,dict(c,event=extra),ordinary,pooled)

if __name__=='__main__':main(*map(Path,sys.argv[1:5]),sys.argv[5:] or names)
