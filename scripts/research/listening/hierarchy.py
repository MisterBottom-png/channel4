"""Second, separate form trial. Keep short acoustic transitions and
coarse long-range context on the same physical time axis. Never open
the test, jazz, ride labels or any audio. No pretrained downloads."""
import os, json, sys, math, random, copy, hashlib, platform, time
from pathlib import Path
import numpy as np
import torch
from torch import nn
from torch.nn import functional as F
from dataclasses import dataclass

def digest(b):return hashlib.sha256(b).hexdigest()
def verified(p):
    data=p.read_bytes()
    if digest(data)!=Path(str(p)+'.seal').read_text().strip():raise ValueError('Untrusted input')
    return json.loads(data)
def save(p,doc):
    data=(json.dumps(doc,sort_keys=True,separators=(',',':'),allow_nan=False)+'\n').encode()
    with p.open('xb') as f:f.write(data)
    with Path(str(p)+'.seal').open('x') as f:f.write(digest(data)+'\n')
def setup(seed):
    torch.set_num_threads(1)
    torch.manual_seed(seed);np.random.seed(seed);random.seed(seed)
    torch.use_deterministic_algorithms(True)

names=['intro','verse','pre-chorus','chorus','bridge','instrumental','outro']
@dataclass
class Example:
    digest:str
    group:str
    x:torch.Tensor
    change:torch.Tensor
    role:torch.Tensor
    times:list

def dataset(root,base,split,detail=None):
    if split not in ('train','dev'):raise ValueError('Training and validation only')
    rows=verified(base/(split+'-ref.json'))
    features=[];counts=np.zeros(len(names))
    extra=verified(detail/(split+'.json')) if detail is not None else None
    for row in rows:
        key=row['hash']
        p=key+'.f32'
        f=np.fromfile(root/'eval/signals'/p,'<f4').reshape(-1,41)
        d=np.fromfile(base/'direction'/p,'<f4').reshape(len(f),28)
        a=np.concatenate((f,d),1)
        if detail is not None:
            saved=(detail/p).read_bytes()
            if extra['hashes'][key]!=digest(saved):raise ValueError('Corrupt feature input')
            z=np.frombuffer(saved,'<f4').reshape(len(f),extra['width'])
            a=np.concatenate((a,z),1)
        assert np.isfinite(a).all()
        t=np.arange(len(a))*.25
        roles=np.full(len(a),-100,dtype='i8')
        for s in row['pieces']:
            if s['role'] in names:
                mask=(t>=s['start'])&(t<(s['end'] or len(a)/4))
                roles[mask]=names.index(s['role'])
                counts[names.index(s['role'])]+=mask.sum()
        delta=t[:,None]-np.array(row['starts'])[None,:]
        d=np.abs(delta).min(1,initial=60)
        y=.88*np.exp(-.5*(d/.295)**2)+.12*np.exp(-.5*(d/.93)**2)
        left=np.where(delta>=0,delta,60).min(1,initial=60)
        right=np.where(delta<0,-delta,60).min(1,initial=60)
        outputs=np.stack([y,np.exp(-left/3),np.exp(-right/3),np.exp(-d/1.5)])
        features.append(Example(key,row['group'],torch.from_numpy(a.T.copy()),torch.from_numpy(outputs.astype('f')),torch.from_numpy(roles),row['starts']))
    return features,torch.tensor(counts,dtype=torch.float32)
class Linear(nn.Module):
    def __init__(self,n,m,w,d=1):
        super().__init__()
        self.layer=nn.Conv1d(n,m,w,padding=(w//2)*d,dilation=d,bias=False)
        self.norm=nn.BatchNorm1d(m)
    def forward(self,x):return self.norm(self.layer(x))
    def fold(self):return torch.nn.utils.fusion.fuse_conv_bn_eval(self.layer,self.norm)

class Broad(nn.Module):
    """Two directions of a selective leaky state. Each channel learns a
    local reset, a value and a different time scale. Coarse bins are
    one second. A masked last bin carries its actual count. The first
    and last state start at zero. Device recurrence needs no exponent
    products or long matrix. No normalized song position or meter."""
    def __init__(self,h):
        super().__init__()
        self.project=nn.Conv1d(h,h*2,1)
        self.back=Linear(h*3,h,1)
        with torch.no_grad():self.project.bias[h:]=torch.linspace(-2.2,3.8,h)
    def forward(self,x,valid):
        n=x.shape[2]
        mask=F.avg_pool1d(valid,4,4,ceil_mode=True)
        s=F.avg_pool1d(x,4,4,ceil_mode=True)/mask.clamp_min(.01)
        val,decay=self.project(s).chunk(2,dim=1)
        alpha=(.012+.272*torch.sigmoid(-decay))*(mask>.01)
        # Blocks cap the cumulative-product range. The recurrence
        # continues across blocks. No padding or context reset.
        values=torch.cat((val,val.flip(2)),dim=0)
        step=torch.cat((alpha,alpha.flip(2)),dim=0)
        prev=0
        parts=[]
        for a,b in zip(values.split(128,2),step.split(128,2)):
            w=(1-b).cumprod(2)
            z=w*(prev+(a*b/w).cumsum(2))
            parts.append(z);prev=z[:,:,-1:]
        l,r=torch.cat(parts,2).chunk(2,dim=0)
        u=self.back(torch.cat((s,l,r.flip(2)),dim=1))
        u=torch.where(mask>.0,u,F.pad(u[:,:,:-1],(1,0)))
        return F.interpolate(u,scale_factor=4.,mode='linear',align_corners=False)[:,:,:n]
class ConvPath(nn.Module):
    def __init__(self,h,dilations):
        super().__init__()
        self.blocks=nn.ModuleList(Linear(h,h,3,d)for d in dilations)
    def forward(self,x,valid):
        for layer in self.blocks:
            x=F.relu(.83*x+layer(F.dropout(x,.16,self.training)))*valid
        return x
class Hierarchy(nn.Module):
    def __init__(self,width,hidden,variant):
        super().__init__()
        self.config=dict(width=width,hidden=hidden,variant=variant)
        kind=set(variant.split('-'))
        self.start=Linear(width,hidden,3)
        self.fine=ConvPath(hidden,[1,2,4,8,16])
        self.broad=Broad(hidden) if 'state' in kind else None
        self.long=ConvPath(hidden,[32,64,96,5,1])
        self.merge=Linear(hidden*2,hidden,1) if 'scales' in kind else None
        self.types=ConvPath(hidden,[16,32,64,64,8]) if 'dual' in kind else None
        self.boundary=nn.Conv1d(hidden,4,1)
        self.function=nn.Conv1d(hidden,len(names),1)
    def forward(self,x,valid):
        valid=valid[:,None].float()
        fine=self.fine(F.relu(self.start(x))*valid,valid)
        ctx=fine if not self.broad else F.relu(fine+self.broad(fine,valid))*valid
        wide=self.long(ctx,valid)
        result=F.relu(self.merge(torch.cat((fine,wide),1)))*valid if self.merge else wide
        tags=self.types(ctx,valid) if self.types else wide
        return torch.cat((self.boundary(result),self.function(tags)),dim=1)

def batch(examples,teacher=None,training=True):
    # Keep similarly sized recordings together to minimize padding.
    rows=[]
    for a in examples:
        x=a.x;lab=a.role
        soft=teacher[a.digest] if teacher else None
        data=torch.cat([x,a.change]+([soft] if soft is not None else []))
        if training and random.random()<.54:
            n=max(1,int(len(lab)*random.uniform(.91,1.10)))
            data=F.interpolate(data[None],size=n,mode='linear',align_corners=True)[0]
            lab=F.interpolate(lab[None,None].float(),size=n,mode='nearest')[0,0].long()
        rows.append((data,lab))
    n=max(len(r)for _,r in rows)
    b=torch.zeros(len(examples),data.size(0),n)
    r=torch.full((len(examples),n),-100,dtype=torch.long)
    mask=torch.zeros(len(examples),n,dtype=torch.bool)
    for i,(signal,labels) in enumerate(rows):
        b[i,:,:len(labels)]=signal
        mask[i,:len(labels)]=True
        r[i,:len(labels)]=labels
    width=examples[0].x.size(0)
    x=b[:,:width].contiguous()
    if training:
        x=x*(1+.075*torch.randn(len(examples),width,1))+torch.randn_like(x)*.04*mask[:,None]
    return x,b[:,width:width+4],r,mask,b[:,width+4:]
def soft_model(path):
    doc=verified(path)
    model=Hierarchy(**doc['config'])
    model.load_state_dict({k:torch.tensor(a)for k,a in doc['state'].items()})
    return model.eval(),doc
@torch.inference_mode()
def outputs(net,data):
    net.eval()
    out={}
    rows=sorted(data,key=lambda x:len(x.role))
    for i in range(0,len(rows),12):
        examples=rows[i:i+12]
        x,_,_,valid,_=batch(examples,training=False)
        pred=net(x,valid)
        for k,r in enumerate(examples):out[r.digest]=pred[k,:,:len(r.role)].clone()
    return out
def peaks(p):
    n=len(p)
    ii=np.nonzero((p[1:-1]>=p[:-2])&(p[1:-1]>p[2:])&(p[1:-1]>=.12))[0]+1
    mask=np.full(n,True)
    result=[]
    for i in ii[np.argsort(-p[ii],kind='stable')]:
        if i<10 or i>n-10 or not mask[i]:continue
        result.append((i/4,float(p[i])))
        mask[max(0,i-31):i+32]=False
    return sorted(result)
def hits(ref,pred,win):
    i=h=0
    for v in pred:
        while i<len(ref) and ref[i]<v-win:i+=1
        if i<len(ref) and ref[i]<=v+win:h+=1;i+=1
    return h
def validate(probs,data):
    rows=[]
    cm=torch.zeros(len(names),len(names))
    for record in data:
        z=probs[record.digest]
        r=record.role
        active=r>=0
        v=r[active]*len(names)+z[4:].argmax(0)[active]
        cm+=v.bincount(minlength=len(names)**2).view(cm.shape)
        rows.append((peaks(z[0].sigmoid().numpy()),record.times))
    best=None
    for thresh in range(150,926,25):
        a=b=count=total=0
        for picks,ref in rows:
            est=[t for t,v in picks if v>=thresh/1000]
            total+=len(ref);count+=len(est)
            a+=hits(ref,est,.5);b+=hits(ref,est,3)
        candidate=(2*(.66*a+.34*b)/(count+total),thresh/1000,2*a/(count+total),2*b/(count+total),count,total)
        if best is None or candidate>best:best=candidate
    return best,float((2*cm.diag()/(cm.sum(0)+cm.sum(1)).clamp_min(1)).mean())
def train(root,base,dest,variant,hidden,epochs,seed,detail,teachers):
    setup(seed)
    data,counts=dataset(root,base,'train',detail)
    dev,_=dataset(root,base,'dev',detail)
    assert len(data)==510 and len(dev)==119
    assert {r.group for r in data}.isdisjoint(r.group for r in dev)
    fingerprint=[digest((base/(split+'-ref.json')).read_bytes())for split in ('train','dev')]
    width=data[0].x.size(0)
    net=Hierarchy(width,hidden,variant)
    num=sum(x.numel() for x in net.parameters())
    print(variant,width,hidden,num,flush=True)
    optimizer=torch.optim.AdamW(net.parameters(),lr=.0024,weight_decay=.014)
    schedule=torch.optim.lr_scheduler.CosineAnnealingLR(optimizer,epochs,eta_min=.00012)
    soft={}
    for path in teachers:
        ref,proof=soft_model(path)
        assert proof['folds']==fingerprint
        for key,z in outputs(ref,data).items():
            soft[key]=soft.get(key,0)+z/len(teachers)
    w=(counts.mean()/counts).sqrt().clamp(.5,2.4)
    start=time.monotonic();history=[];best=-1
    for epoch in range(1,epochs+1):
        net.train()
        order=sorted(data,key=lambda x:len(x.role)*random.uniform(.86,1.16))
        groups=[order[i:i+14]for i in range(0,len(order),14)]
        random.shuffle(groups)
        total=0.
        for group in groups:
            x,y,r,m,t=batch(group,soft or None)
            z=net(x,m)
            primary=F.binary_cross_entropy_with_logits(z[:,0][m],y[:,0][m],pos_weight=torch.tensor(11.))
            aux=F.binary_cross_entropy_with_logits(z[:,1:4].transpose(1,2)[m],y[:,1:].transpose(1,2)[m])
            loss=primary+.25*aux+.115*F.cross_entropy(z[:,4:],r,weight=w,label_smoothing=.04)
            if soft:
                # Match uncalibrated logits with temperature. Always keep
                # true hard labels and masks in the student's objective.
                temp=1.65
                a=z.transpose(1,2)[m]/temp;b=t.transpose(1,2)[m]/temp
                kd=F.binary_cross_entropy_with_logits(a[:,0],b[:,0].sigmoid())
                kf=F.kl_div(a[:,4:].log_softmax(1),b[:,4:].softmax(1),reduction='batchmean')
                loss=.72*loss+.28*temp**2*(1.55*kd+.14*kf)
            optimizer.zero_grad(set_to_none=True)
            loss.backward();nn.utils.clip_grad_norm_(net.parameters(),1.)
            optimizer.step();total+=float(loss.detach())
        schedule.step()
        (metric,cut,f1,wide,n,den),role=validate(outputs(net,dev),dev)
        record=dict(epoch=epoch,elapsed=time.monotonic()-start,loss=total/len(groups),threshold=cut,
          strict=f1,broad=wide,objective=metric,role=role,predicted=n,total=den)
        history.append(record)
        print(epoch,round(record['elapsed'],2),*[round(v,5)for v in [metric,cut,f1,wide,role]],n,flush=True)
        if metric>best:
            chosen=record;best=metric
            state={k:v.detach().cpu().tolist() for k,v in net.state_dict().items()}
    save(dest,{'config':net.config,'seed':seed,'parameters':num,'torch':torch.__version__,'python':platform.python_version(),
         'folds':fingerprint,'inputs':digest(''.join(digest(r.x.numpy().tobytes())for r in data+dev).encode()),
         'teachers':[digest(p.read_bytes()) for p in teachers],'selection':chosen,'history':history,
         'code':digest(Path(__file__).read_bytes()),'state':state})
if __name__=='__main__':
    root,base,dest,variant,hidden,epochs,seed,extra,*teachers=sys.argv[1:]
    train(Path(root),Path(base),Path(dest),variant,int(hidden),int(epochs),int(seed),None if extra=='-' else Path(extra),list(map(Path,teachers)))
