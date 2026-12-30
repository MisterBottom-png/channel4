"""Private validation experiment. A local tolerance objective and an
independent position objective atop exactly the same 510-example fit."""
import sys, time, random
from pathlib import Path
import torch
from torch.nn import functional as F
import hierarchy as h

def neighborhoods(z,y,m,pooled,center):
    q=z[:,0]
    target=y[:,0]
    # Keep one local center when a warped label spans two samples.
    ok=m & (target>.56) & (target>=F.pad(target[:,:-1],(1,0))) & (target>F.pad(target[:,1:],(0,1)))
    score=q.masked_fill(~m,-18.)
    def maximum(a,w):
        return F.max_pool1d(a.unsqueeze(1),2*w+1,1,w).squeeze(1)
    loss=0.
    if pooled:
        for span,weight in [(1,.14),(8,.066)]:
            # The positive gradient can land on any good frame nearby.
            # Penalize competing peaks without calling its flanks negative.
            at=maximum(score,span)
            far=m & (maximum(target,span+1)<.115)
            pos=F.softplus(-at[ok]).mean() if ok.any() else 0.
            neg=F.softplus(at[far]).mean() if far.any() else 0.
            loss+=weight*(.57*pos+neg)
    if center and ok.any():
        w=6
        candidates=F.pad(score,(w,w),value=-18).unfold(1,2*w+1,1)[ok]
        local=F.pad(target,(w,w)).unfold(1,2*w+1,1)[ok]
        # Fit a distribution rather than a hard nearest-frame index.
        s=local.square()
        shape=s/s.sum(1,keepdim=True).clamp_min(.01)
        loss+=.105*F.kl_div(candidates.log_softmax(1),shape,reduction='batchmean')
    return loss

def run(root,base,src,out,study,seed=502019,epochs=10):
    assert study in ['base','pool','center','joint']
    h.setup(seed)
    net,prior=h.soft_model(src)
    data,counts=h.dataset(root,base,'train',base/'detail')
    dev,_=h.dataset(root,base,'dev',base/'detail')
    fingerprint=[h.digest((base/(s+'-ref.json')).read_bytes())for s in ('train','dev')]
    inputs=h.digest(''.join(h.digest(r.x.numpy().tobytes())for r in data+dev).encode())
    assert len(data)==510 and len(dev)==119 and prior['folds']==fingerprint and prior['inputs']==inputs
    assert {d.group for d in data}.isdisjoint(d.group for d in dev)
    w=(counts.mean()/counts).sqrt().clamp(.5,2.4)
    optimizer=torch.optim.AdamW(net.parameters(),lr=.00067,weight_decay=.014)
    schedule=torch.optim.lr_scheduler.CosineAnnealingLR(optimizer,epochs,eta_min=.00008)
    history=[];best=-1;begin=time.monotonic()
    for epoch in range(1,epochs+1):
        net.train()
        order=sorted(data,key=lambda x:len(x.role)*random.uniform(.86,1.16))
        groups=[order[i:i+14]for i in range(0,len(order),14)]
        random.shuffle(groups)
        total=0.
        for group in groups:
            x,y,r,m,_=h.batch(group)
            z=net(x,m)
            primary=F.binary_cross_entropy_with_logits(z[:,0][m],y[:,0][m],pos_weight=torch.tensor(11.))
            aux=F.binary_cross_entropy_with_logits(z[:,1:4].transpose(1,2)[m],y[:,1:].transpose(1,2)[m])
            loss=primary+.25*aux+.115*F.cross_entropy(z[:,4:],r,weight=w,label_smoothing=.04)
            loss=loss+neighborhoods(z,y,m,study in ['pool','joint'],study in ['center','joint'])
            optimizer.zero_grad(set_to_none=True)
            loss.backward()
            torch.nn.utils.clip_grad_norm_(net.parameters(),1.)
            optimizer.step()
            total+=float(loss.detach())
        schedule.step()
        (metric,cut,f1,wide,n,den),role=h.validate(h.outputs(net,dev),dev)
        record=dict(epoch=epoch,elapsed=time.monotonic()-begin,loss=total/len(groups),threshold=cut,
                    strict=f1,broad=wide,objective=metric,role=role,predicted=n,total=den)
        history.append(record)
        print(study,epoch,round(record['elapsed'],2),*[round(v,5)for v in [metric,cut,f1,wide,role]],n,flush=True)
        if metric>best:
            chosen=record;best=metric
            state={k:v.detach().cpu().tolist() for k,v in net.state_dict().items()}
    h.save(out,{**prior,'state':state,'selection':chosen,'history':history,'seed':seed,'objective':study,
                'parent':h.digest(src.read_bytes()),'refinement':h.digest(Path(__file__).read_bytes())})
if __name__=='__main__':
    root,base,seed_model,dest,*studies=sys.argv[1:]
    for study in studies:
        run(Path(root),Path(base),Path(seed_model),Path(dest+study+'.json'),study)
