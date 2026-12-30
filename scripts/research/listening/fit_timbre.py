"""Train only on the numerical controls and optional CC0 instrument
calibration bank. Never load a real benchmark or any user recording.
Input, targets, thresholds and statistics are sealed independently.
"""
from pathlib import Path
import math, json, os, sys, hashlib, platform, copy, time
import numpy as np
import torch
from torch import nn
from torch.nn import functional as F

CLASSES=['bass','guitar','piano','synth','strings','singing','speech','other']
SIZE=112
def digest(b):return hashlib.sha256(b).hexdigest()
def verified(p):
    raw=p.read_bytes()
    if digest(raw)!=Path(str(p)+'.seal').read_text().strip():raise ValueError('Integrity error')
    return json.loads(raw)
def store(p,o):
    raw=(json.dumps(o,separators=(',',':'),allow_nan=False)+'\n').encode()
    p.open('xb').write(raw)
    Path(str(p)+'.seal').open('x').write(digest(raw)+'\n')
def block(root,key):
    raw=(root/(key['name']+'.bin')).read_bytes()
    if len(raw)!=key['bytes'] or digest(raw)!=key['sha']:raise ValueError('Mismatched data')
    return raw

def prepare(data,mode):
    # x: packed symmetric bytes, frames x (56 global and four local 32s).
    g=data[...,0:56]
    loc=data[...,56:].reshape(*g.shape[:2],4,32)
    count=(loc[...,16]>0).sum(-1,keepdim=True).clamp(min=1)
    pool=(loc.sum(-2)/count+.5).floor()
    if mode=='mel':
        g=torch.cat([g[...,:40],torch.zeros_like(g[...,40:])],-1)
        loc=torch.zeros_like(loc);pool=torch.zeros_like(pool)
    if mode=='global':loc=torch.zeros_like(loc);pool=torch.zeros_like(pool)
    if mode=='harmonic':g=torch.zeros_like(g)
    if mode=='static':
        pool[...,8:16]=0;pool[...,22:]=0
        loc[...,8:16]=0;loc[...,22:]=0
    return torch.cat((g,pool),-1)/127.,loc.permute(0,2,1,3).contiguous()/127.

def load(root,split,bank,mode,limit=0):
    if split not in ('train','validation','development'):raise ValueError('Refuse held-out inputs')
    directory=root/f'timbre-{bank}-{split}'
    info=verified(directory/'input.json')
    lab=verified(directory/'labels.json')
    if lab['source']!=digest((directory/'input.json').read_bytes()) or lab['split']!=split:raise ValueError('Manifest mismatch')
    if bank=='B' and not lab['bank']:raise ValueError('Missing CC0 calibration')
    n=info['count']
    read=lambda rec,width,dtype=np.int8:torch.from_numpy(np.frombuffer(block(directory,rec),dtype).copy().reshape(n,SIZE,width)).float()[:limit or n]
    x=read(info['data'],184)
    y=read(lab['labels'],44)
    power=read(lab['power'],8,np.uint8)/255.
    activity=y[...,:8]
    previous=F.pad(activity[:,:-1],(0,0,1,0))
    edges=((activity>0)&(previous<.5)).float()
    # Target a small vicinity of a true entrance. A repeated attack inside
    # an unbroken sustain is a different target from a new entrance.
    edges=torch.maximum(edges,.53*F.max_pool1d(edges.transpose(1,2),3,1,1).transpose(1,2))
    aux=torch.cat([activity,edges,power],-1)
    local=y[...,8:].reshape(len(x),SIZE,4,9).permute(0,2,1,3).contiguous()
    if bank=='B':
        # No vocal/speech or pitch-reliability supervision on sample data.
        for start in (0,8,16):aux[...,start+5:start+7]=-1
        local.fill_(-1)
    if mode=='single':
        aux[...,6:]=-1;aux[...,:5]=-1;local.fill_(-1)
    src={'version':lab['source'],'target':digest((directory/'labels.json').read_bytes()),'n':len(x)}
    return (*prepare(x,mode),aux,local),src

def data(root,split,augment,mode,limit=0):
    a,one=load(root,split,'A',mode,limit)
    if augment:
        b,two=load(root,split,'B',mode,limit)
        return tuple(torch.cat([l,r]) for l,r in zip(a,b)),[one,two]
    return a,[one]

class Temporal(nn.Module):
    def __init__(self,width,gap):
        super().__init__()
        self.gap=gap
        self.unit=nn.Conv1d(width,width,3,padding=gap,dilation=gap)
    def forward(self,x):
        return (x+self.unit(x)).clamp(0,127/32)

class Body(nn.Module):
    def __init__(self,features,width,gaps,outputs):
        super().__init__()
        self.enter=nn.Linear(features,width)
        self.stack=nn.Sequential(*(Temporal(width,d) for d in gaps))
        self.emit=nn.Linear(width,outputs)
    def forward(self,x):
        hidden=self.enter(x).clamp(0,127/32)
        state=self.stack(hidden.transpose(1,2)).transpose(1,2)
        return state,self.emit(state)

class Network(nn.Module):
    def __init__(self,teacher=False,mode='joint'):
        super().__init__()
        self.mode=mode
        self.mix=48 if teacher else 24
        self.line=32 if teacher else 16
        self.gaps=[] if mode=='instant' else [1,2,4,8,4,2] if teacher else [1,3,8]
        self.delays=[] if mode=='instant' else [1,3,5] if teacher else [2]
        self.group=Body(88,self.mix,self.gaps,24)
        self.channel=Body(32+self.mix,self.line,self.delays,9)
    def forward(self,x,v):
        b,t,_=x.shape
        z,mix=self.group(x)
        if self.mode in ('single','mel','global'):return mix,v.new_zeros((b,4,t,9))
        # One shared, permutation-equivariant head for every measured pitch.
        ctx=z[:,None].expand(-1,4,-1,-1)
        m=torch.cat([v,ctx],-1).reshape(b*4,t,-1)
        _,line=self.channel(m)
        return mix,line.reshape(b,4,t,-1)

def infer(net,d,step=32):
    with torch.inference_mode():
        out=[net(d[0][i:i+step],d[1][i:i+step]) for i in range(0,len(d[0]),step)]
        return [torch.cat(a).clone() for a in zip(*out)]

def prf(logits,labels,level=.5):
    good=labels>=0
    pred=((logits.sigmoid()>=level)&good)
    actual=((labels>.5)&good)
    axes=tuple(range(len(logits.shape)-1))
    hits=(pred&actual).sum(axes)
    proposed=pred.sum(axes);ref=actual.sum(axes)
    return 2*hits/(proposed+ref).clamp(min=1)

def metadata(net):
    return {'mix':net.mix,'line':net.line,'gaps':net.gaps,'delays':net.delays,'mode':net.mode,
            'parameters':sum(p.numel() for p in net.parameters())}
def arrays(net):
    return {k:v.detach().numpy().reshape(-1).tolist() for k,v in net.state_dict().items()}

def restore(o):
    spec=o['model']
    net=Network(spec['mix']==48,spec['mode'])
    weights={k:torch.tensor(o['state'][k],dtype=torch.float32).reshape(x.shape) for k,x in net.state_dict().items()}
    net.load_state_dict(weights);net.eval()
    return net

def loss(pred,ref,weight,soft=None):
    v=ref.clamp(0,1)
    ok=(ref>=0)
    # Normalize per known sample. Do not equate unlabeled with absence.
    hard=F.binary_cross_entropy_with_logits(pred,v,reduction='none',pos_weight=weight)
    if soft is not None:
        kd=F.binary_cross_entropy_with_logits(pred/1.6,soft,reduction='none')
        hard=hard*.68+kd*(.32*1.6**2)
    return (hard*ok).sum()/ok.sum().clamp(min=1)

def train(root,dest,mode,epochs,teacherfile,limit):
    seed=401629
    torch.use_deterministic_algorithms(True);torch.set_num_threads(1)
    torch.manual_seed(seed);np.random.seed(seed)
    teacher=mode=='teacher'
    augment=mode in ('bank','bankTeacher')
    opts=mode if mode in ('global','mel','harmonic','single','instant','static') else 'joint'
    net=Network(teacher or mode=='bankTeacher',opts)
    train_data,train_id=data(root,'train',augment,opts,limit)
    d,dev_id=data(root,'validation',augment,opts,limit)
    ref=soft=None
    if teacherfile and teacherfile!='-':
        candidate=verified(Path(teacherfile))
        if train_id!=candidate['train']:raise ValueError('Different teacher fold')
        ref=restore(candidate)
        soft=[(x/1.6).sigmoid().clone() for x in infer(ref,train_data)]
    spec=metadata(net)
    print(mode,spec,flush=True)
    optimizer=torch.optim.AdamW(net.parameters(),lr=.0041,weight_decay=.010)
    schedule=torch.optim.lr_scheduler.CosineAnnealingLR(optimizer,epochs,eta_min=.00042)
    best,best_model,history=-1,None,[]
    count=len(train_data[0])
    start=time.perf_counter()
    use_lines=opts not in ('global','mel','single')
    rowWeight=torch.tensor([1.7,1.9,1.9,1.8,1.9,1.4,2.1,1.3]+[4.8]*8+[1.]*8)
    slotWeight=torch.tensor([1.7]*5+[1.3,1.8,1.2,1.])
    for epoch in range(1,epochs+1):
        net.train()
        order=torch.randperm(count)
        cost=0.;steps=0
        for ix in order.split(32):
            g,v,y,z=[a.index_select(0,ix) for a in train_data]
            # Gain-independent low noise, channel averaging and time reversal
            # are NOT random model inputs at inference.
            g=g+torch.randn_like(g)*.006
            p,q=net(g,v)
            err=loss(p,y,rowWeight,soft[0][ix] if soft else None)
            if use_lines:err=err+.7*loss(q,z,slotWeight,soft[1][ix] if soft else None)
            optimizer.zero_grad(set_to_none=True)
            err.backward()
            torch.nn.utils.clip_grad_norm_(net.parameters(),3.)
            optimizer.step();steps+=1;cost+=float(err.detach())
        schedule.step();net.eval()
        u,w=infer(net,d)
        scores=prf(u[...,:8],d[2][...,:8])
        line=prf(w,d[3])
        grade=float(.50*scores[:7].mean()+.34*scores[5]+.16*line[5])
        if augment:grade=float(.80*scores[:5].mean()+.20*line[:5].mean())
        if mode=='single':grade=float(scores[5])
        summary={'epoch':epoch,'seconds':round(time.perf_counter()-start,3),'loss':cost/steps,'objective':grade,'classification':scores.tolist(),'line':line.tolist()}
        history.append(summary)
        print(epoch,summary['seconds'],round(grade,4),[round(x,3)for x in scores.tolist()],round(float(line[5]),4),flush=True)
        if grade>best:
            best=grade;best_model=copy.deepcopy(net);chosen=epoch
    store(dest,{'model':spec,'variant':mode,'train':train_id,'validation':dev_id,
      'time':time.perf_counter()-start,'torch':torch.__version__,'platform':platform.platform(),'numpy':np.__version__,
      'teacher':digest(Path(teacherfile).read_bytes()) if ref else None,
      'fit':digest(Path(__file__).read_bytes()),'seed':seed,'best':chosen,'history':history,'state':arrays(best_model)})

if __name__=='__main__':
    root,dest,mode,epochs,*options=sys.argv[1:]
    train(Path(root),Path(dest),mode,int(epochs),options[0] if options else None,int(options[1]) if len(options)>1 else 0)
