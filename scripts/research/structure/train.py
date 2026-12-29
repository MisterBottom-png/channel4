"""Train only on transposition-invariant change descriptors and CC0 times.
The test partition and all raw audio are absent from this script."""
from pathlib import Path
import hashlib,json,random,sys,time
import torch
from torch import nn
import numpy as np
root=Path(sys.argv[1])/'eval'
dest=Path(sys.argv[2])
dest.mkdir(exist_ok=True,parents=True)
seed=983551
torch.set_num_threads(1)
torch.set_num_interop_threads(1)
torch.manual_seed(seed)
random.seed(seed)
np.random.seed(seed)
def sha(x):return hashlib.sha256(x).hexdigest()
stamp=(root/'signals/stamp.txt').read_text().strip()
assert stamp=='43493287871b0a4d0b3789ded63840d796730ac26c6caea11b25c69a1d8cd080'
width=41
def read(part,expected):
    raw=(root/(part+'.json')).read_bytes()
    assert sha(raw)==expected
    songs=[]
    for row in json.loads(raw):
        x=np.fromfile(root/'signals'/(row['hash']+'.f32'),'<f4').reshape(-1,width)
        assert np.isfinite(x).all()
        # Peak labels are uncertain around an attack and not all audible
        # changes are standalone structural boundaries. Use a soft target.
        y=np.zeros(len(x),dtype=np.float32)
        for t in row['starts']:
            off=np.arange(len(x))-t*4
            y=np.maximum(y,.80*np.exp(-.5*(off/1.53)**2)+.2*np.exp(-.5*(off/4.5)**2))
        songs.append((torch.from_numpy(x.T.copy()),torch.from_numpy(y.astype('f')),row['starts']))
    return songs
train=read('train','d1ef449ad8babe6ad38ba1eb74f645490349b974d6b10279aeb719d7657ce45a')
dev=read('dev','ff5e415eb6ad0f49684776cf801080cc834a6cd37497b519fcba14976298d645')
print('Train',len(train),'Validation',len(dev),flush=True)
class Detector(nn.Module):
    def __init__(self):
        super().__init__()
        hidden=16
        self.proj=nn.Conv1d(width,hidden,5,padding=2)
        self.dilation=[1,3,7,17]
        self.parts=nn.ModuleList(nn.Conv1d(hidden,hidden,5,padding=2*d,dilation=d) for d in self.dilation)
        self.drop=nn.Dropout(.18)
        self.out=nn.Conv1d(hidden,1,1)
    def forward(self,x):
        x=torch.relu(self.proj(x))
        for layer in self.parts:x=torch.relu(.72*x+layer(self.drop(x)))
        return self.out(x).squeeze(1)
    def export(self,threshold):
        out={'source':stamp,'seed':seed,'threshold':round(float(threshold),4),'stride':.25,'layers':[]}
        for layer in [self.proj,*self.parts,self.out]:
            out['layers'].append(dict(n=layer.in_channels,m=layer.out_channels,w=layer.kernel_size[0],
              d=layer.dilation[0],coefficients=[round(float(t),7) for t in layer.weight.detach().flatten().numpy()],
              bias=[round(float(b),7) for b in layer.bias.detach().numpy()]))
        return out
def batch(group,span=608):
    # Crop one excerpt per recording each epoch. Ignore padding in the loss.
    draws=torch.zeros(len(group),width,span)
    target=torch.full((len(group),span),-1.)
    for j,(x,y,_) in enumerate(group):
        if random.random()<.5:
            x=x.flip(1);y=y.flip(0)
        n=len(y)
        lo=random.randint(0,max(n-span,0))
        length=min(n,span)
        draws[j,:,:length]=x[:,lo:lo+length]
        target[j,:length]=y[lo:lo+length]
    # Slight input perturbations discourage reliance on one chromagram type.
    draws*=1+torch.randn(len(group),width,1)*.07
    draws+=torch.randn_like(draws)*.05
    return draws,target
def matches(ref,pred,tol):
    # Counts of ordered maximum-cardinality matches. The final JavaScript
    # evaluator additionally minimizes timestamp errors when cardinality ties.
    at=hits=0
    for v in pred:
        while at<len(ref) and ref[at]<v-tol:at+=1
        if at<len(ref) and ref[at]<=v+tol:
            at+=1;hits+=1
    return hits
def peaks(prob):
    ii=np.nonzero((prob[1:-1]>=prob[:-2]) & (prob[1:-1]>prob[2:]) & (prob[1:-1]>=.13))[0]+1
    mask=np.full(len(prob),True)
    p=[]
    for i in ii[np.argsort(-prob[ii],kind='stable')]:
        if i<10 or i>len(prob)-10 or not mask[i]:continue
        p.append((i/4,float(prob[i])))
        mask[max(0,i-31):i+32]=False
    return sorted(p)
@torch.no_grad()
def validate(net):
    # Use both time directions at test time. Inputs are change descriptors
    # and are invariant under reversal by construction.
    net.eval()
    curves=[]
    for x,y,t in dev:
        a,b=net(torch.stack((x,x.flip(1))))
        v=torch.sigmoid(.5*(a+b.flip(0))).numpy()
        curves.append((peaks(v),t))
    best=None
    for threshold in np.arange(.15,.901,.025):
        fast=broad=pred=actual=0
        for picks,times in curves:
            pts=[t for t,v in picks if v>=threshold]
            pred+=len(pts);actual+=len(times)
            fast+=matches(times,pts,.5);broad+=matches(times,pts,3)
        score=2*(.66*fast+.34*broad)/(pred+actual)
        candidate=(score,threshold,2*fast/(pred+actual),2*broad/(pred+actual),pred,actual)
        if best is None or candidate>best:best=candidate
    return best
net=Detector()
print('Parameters',sum(p.numel() for p in net.parameters()),flush=True)
opt=torch.optim.AdamW(net.parameters(),lr=.0022,weight_decay=.012)
epochs=26
schedule=torch.optim.lr_scheduler.CosineAnnealingLR(opt,epochs,eta_min=.00016)
weight=torch.tensor(11.)
best=-1
log=[]
t0=time.monotonic()
for epoch in range(1,epochs+1):
    net.train()
    random.shuffle(train)
    cost=0.;steps=0
    for i in range(0,len(train),16):
        x,y=batch(train[i:i+16])
        z=net(x)
        use=y>=0
        loss=nn.functional.binary_cross_entropy_with_logits(z[use],y[use],pos_weight=weight)
        opt.zero_grad(set_to_none=True)
        loss.backward()
        nn.utils.clip_grad_norm_(net.parameters(),1.)
        opt.step()
        steps+=1;cost+=float(loss.detach())
    schedule.step()
    score,threshold,f,b,n,m=validate(net)
    record=dict(epoch=epoch,loss=cost/steps,metric=score,threshold=threshold,strict=f,broad=b,predicted=n,reference=m)
    log.append(record)
    print(epoch,'elapsed',round(time.monotonic()-t0),'loss',round(cost/steps,4),'dev',
          round(score,4),round(threshold,3),round(f,4),round(b,4),n,m,flush=True)
    if score>best:
        best=score
        model=net.export(threshold)
        model['epoch']=epoch
    (dest/'validation.json').write_text(json.dumps(log,indent=2)+'\n')
frozen=json.dumps(model,separators=(',',':'),sort_keys=True).encode()+b'\n'
(dest/'detector.json').write_bytes(frozen)
print('Frozen',sha(frozen),'epoch',model['epoch'],'threshold',model['threshold'],flush=True)
