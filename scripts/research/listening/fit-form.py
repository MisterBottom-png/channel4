"""Small CPU change and function model. Inputs are only CC0 numeric
descriptors, structural timing and role tags. See FORM.md. No raw music,
recording identifiers as features, online service or evaluation partition."""
import json, os, sys, hashlib, random, time, math, platform, copy
from pathlib import Path
import numpy as np
import torch
from torch import nn
from torch.nn import functional as F
root,folds,dest,variant=sys.argv[1:5]
root,folds,dest=Path(root),Path(folds),Path(dest)
dest.mkdir(exist_ok=False)
extra=Path(sys.argv[5]) if len(sys.argv)>5 else None
seed=312397
torch.set_num_threads(1)
torch.set_num_interop_threads(1)
torch.manual_seed(seed)
random.seed(seed)
np.random.seed(seed)
def sha(x):return hashlib.sha256(x).hexdigest()
labels=['intro','verse','pre-chorus','chorus','bridge','instrumental','outro']
joint='role' in variant
hidden=24
dilations=[1,2,4,8,16,32,64,96,5,1]
stamp=(root/'eval/signals/stamp.txt').read_text().strip()
assert stamp=='43493287871b0a4d0b3789ded63840d796730ac26c6caea11b25c69a1d8cd080'
width=41
if extra:
    front=json.loads((extra/'layout.json').read_text())
    width+=front['width']
    stamp+='+'+front['hash']
def read(k):
    assert k in ('dev','train')
    path=folds/(k+'-ref.json')
    assert sha(path.read_bytes())==Path(str(path)+'.seal').read_text().strip()
    examples=[];counts=np.zeros(len(labels));groups=set()
    for r in json.loads(path.read_bytes()):
        h=r['hash']
        groups.add(r['group'])
        a=np.fromfile(root/'eval/signals'/(h+'.f32'),'<f4').reshape(-1,41)
        if extra:a=np.concatenate([a,np.fromfile(extra/(h+'.f32'),'<f4').reshape(len(a),-1)],1)
        assert np.isfinite(a).all() and a.shape[1]==width
        n=len(a)
        q=np.arange(n)*.25
        roles=np.full(n,-100,dtype='i8')
        for s in r['pieces']:
            if s['role'] in labels:
                m=(q>=s['start'])&(q<(s['end'] or n/4))
                roles[m]=labels.index(s['role'])
                counts[labels.index(s['role'])]+=m.sum()
        delta=q[:,None]-np.array(r['starts'])[None,:]
        d=np.abs(delta).min(1,initial=60)
        # Primary narrow attack response. Broader auxiliary cues teach
        # context without rewarding a long flat run at the peak.
        y=.88*np.exp(-.5*(d/.295)**2)+.12*np.exp(-.5*(d/.93)**2)
        left=np.where(delta>=0,delta,60).min(1,initial=60)
        right=np.where(delta<0,-delta,60).min(1,initial=60)
        t=np.stack([y,np.exp(-left/3),np.exp(-right/3),np.exp(-d/1.5)])
        examples.append((torch.from_numpy(a.T.copy()),torch.from_numpy(t.astype('f')),torch.from_numpy(roles),r['starts']))
    return examples,torch.tensor(counts,dtype=torch.float32),groups
train,counts,groups=read('train')
dev,_,test_groups=read('dev')
assert len(train)==510 and len(dev)==119 and not groups.intersection(test_groups)
weight=(counts.mean()/counts).sqrt().clamp(.5,2.4)
class Branch(nn.Module):
    def __init__(self,n,m,d,w):
        super().__init__()
        self.conv=nn.Conv1d(n,m,w,padding=(w//2)*d,dilation=d,bias=False)
        self.bn=nn.BatchNorm1d(m)
    def forward(self,x):
        return self.bn(self.conv(x))
    def export(self):
        return torch.nn.utils.fusion.fuse_conv_bn_eval(self.conv,self.bn)
class Form(nn.Module):
    def __init__(self):
        super().__init__()
        self.start=Branch(width,hidden,1,3)
        self.trunk=nn.ModuleList(Branch(hidden,hidden,d,3) for d in dilations)
        self.output=nn.Conv1d(hidden,4+(len(labels) if joint else 0),1)
    def forward(self,x):
        x=F.relu(self.start(x))
        for layer in self.trunk:x=F.relu(.83*x+layer(F.dropout(x,p=.17,training=self.training)))
        return self.output(x)
    def save(self,report):
        info={'source':stamp,'variant':variant,'seed':seed,'stride':.25,'skip':.83,'width':width,
              'labels':labels if joint else [],'selection':report,'layers':[]}
        for z in [self.start.export(),*[l.export() for l in self.trunk],self.output]:
            info['layers'].append(dict(n=z.in_channels,m=z.out_channels,w=z.kernel_size[0],d=z.dilation[0],
                 weights=z.weight.detach().flatten().tolist(),bias=z.bias.detach().tolist()))
        return info
def batch(group):
    # Train on real song openings and endings and on partial contexts.
    n=832
    a=torch.zeros(len(group),width,n)
    t=torch.zeros(len(group),4,n)
    lab=torch.full((len(group),n),-100,dtype=torch.long)
    mask=torch.zeros(len(group),n,dtype=torch.bool)
    for i,(x,y,r,_) in enumerate(group):
        if not (joint or extra) and random.random()<.5:
            x=x.flip(1);y=y[[0,2,1,3]].flip(1)
        if random.random()<.46:
            size=max(1,int(len(r)*random.uniform(.91,1.10)))
            z=F.interpolate(torch.cat((x,y))[None],size,mode='linear',align_corners=True)[0]
            x,y=z[:width],z[width:]
            r=F.interpolate(r[None,None].float(),size,mode='nearest')[0,0].long()
        start=random.randint(0,max(0,len(r)-n))
        length=min(n,len(r))
        a[i,:,:length]=x[:,start:start+length]
        t[i,:,:length]=y[:,start:start+length]
        lab[i,:length]=r[start:start+length]
        mask[i,:length]=True
    a*=1+.075*torch.randn(len(group),width,1)
    a+=torch.randn_like(a)*.045
    return a,t,lab,mask
def peaks(prob):
    ii=np.nonzero((prob[1:-1]>=prob[:-2]) & (prob[1:-1]>prob[2:]) & (prob[1:-1]>=.12))[0]+1
    mask=np.full(len(prob),True)
    p=[]
    for i in ii[np.argsort(-prob[ii],kind='stable')]:
        if i<10 or i>len(prob)-10 or not mask[i]:continue
        p.append((i/4,float(prob[i])))
        mask[max(0,i-31):i+32]=False
    return sorted(p)
def hits(ref,pred,tol):
    j=h=0
    for v in pred:
        while j<len(ref) and ref[j]<v-tol:j+=1
        if j<len(ref) and ref[j]<=v+tol:h+=1;j+=1
    return h
@torch.inference_mode()
def validate(net):
    net.eval()
    curves=[]
    cm=torch.zeros(len(labels),len(labels))
    for x,_,r,t in dev:
        if joint or extra:
            z=net(x[None])[0]
            response=z[0]
        if joint:
            role=z[4:].argmax(0)
            valid=r>=0
            idx=r[valid]*len(labels)+role[valid]
            cm+=idx.bincount(minlength=len(labels)**2).view(cm.shape)
        elif not extra:
            p,q=net(torch.stack((x,x.flip(1))))
            response=.5*(p[0]+q[0].flip(0))
        curves.append((peaks(response.sigmoid().numpy()),t))
    best=None
    for threshold in np.arange(.15,.901,.025):
        fast=broad=pred=actual=0
        for picks,times in curves:
            pts=[t for t,v in picks if v>=threshold]
            pred+=len(pts);actual+=len(times)
            fast+=hits(times,pts,.5);broad+=hits(times,pts,3)
        score=2*(.66*fast+.34*broad)/(pred+actual)
        candidate=(score,threshold,2*fast/(pred+actual),2*broad/(pred+actual),pred,actual)
        if best is None or candidate>best:best=candidate
    return best,float((2*cm.diag()/(cm.sum(0)+cm.sum(1)).clamp_min(1)).mean())
net=Form()
print('Variant',variant,'Features',width,'Parameters',sum(p.numel() for p in net.parameters()),flush=True)
opt=torch.optim.AdamW(net.parameters(),lr=.0022,weight_decay=.012)
epochs=40
schedule=torch.optim.lr_scheduler.CosineAnnealingLR(opt,epochs,eta_min=.00012)
best=-1
runs=[]
t0=time.monotonic()
for epoch in range(1,epochs+1):
    net.train();random.shuffle(train)
    cost=0.;steps=0
    for i in range(0,len(train),16):
        a,y,r,mask=batch(train[i:i+16])
        z=net(a)
        main=F.binary_cross_entropy_with_logits(z[:,0][mask],y[:,0][mask],pos_weight=torch.tensor(11.))
        aux=F.binary_cross_entropy_with_logits(z[:,1:4].transpose(1,2)[mask],y[:,1:].transpose(1,2)[mask])
        loss=main+.25*aux
        if joint:loss=loss+.115*F.cross_entropy(z[:,4:],r,weight=weight,label_smoothing=.04)
        opt.zero_grad(set_to_none=True)
        loss.backward()
        nn.utils.clip_grad_norm_(net.parameters(),1.)
        opt.step()
        steps+=1;cost+=float(loss.detach())
    schedule.step()
    (score,threshold,f,b,n,m),role=validate(net)
    record=dict(epoch=epoch,loss=cost/steps,metric=score,threshold=round(float(threshold),4),strict=f,broad=b,predicted=n,reference=m,role=role)
    runs.append(record)
    print(epoch,'elapsed',round(time.monotonic()-t0),'dev',round(score,4),round(threshold,3),round(f,4),round(b,4),'n',n,m,'role',round(role,4),flush=True)
    if score>best:
        best=score
        model=net.save(record)
    (dest/'validation.json').write_text(json.dumps(runs,indent=2)+'\n')
frozen=json.dumps(model,separators=(',',':'),sort_keys=True).encode()+b'\n'
(dest/'model.json').write_bytes(frozen)
manifest={'model':sha(frozen),'code':sha(Path(__file__).read_bytes()),'inputs':stamp,'seed':seed,'validation':model['selection'],
          'folds':[sha((folds/(k+'-ref.json')).read_bytes())for k in ['train','dev']],
          'python':platform.python_version(),'torch':torch.__version__,'numpy':np.__version__}
(dest/'training.json').write_text(json.dumps(manifest,indent=2)+'\n')
print('Frozen',manifest,flush=True)
