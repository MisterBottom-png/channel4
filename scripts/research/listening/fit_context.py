"""Train residual context models. Batch normalization is present only
during training. Its affine transform is folded into each linear map before
export. Angular motion/voice and instrument calibration remain separate.
"""
from pathlib import Path
import math,sys,platform,copy,time
import numpy as np
import torch
from torch import nn
from torch.nn import functional as F
import fit_timbre as base

class Affine(nn.Module):
    def __init__(self,n,m,gap=0):
        super().__init__()
        self.gap=gap
        self.op=nn.Linear(n*(3 if gap else 1),m,bias=False)
        self.norm=nn.BatchNorm1d(m,momentum=.08)
        if gap:self.norm.weight.data.mul_(.54)
    def forward(self,x):
        d=self.gap
        if d:
            h=F.pad(x,(0,0,d,d))
            x=torch.cat([h[:,:-d*2],x,h[:,d*2:]],-1)
        z=self.op(x)
        return self.norm(z.reshape(-1,z.size(-1))).view_as(z)
    def fold(self,linear):
        n=self.norm
        s=n.weight/torch.sqrt(n.running_var+n.eps)
        w=self.op.weight*s[:,None]
        if self.gap:w=w.view(-1,3,len(s)).transpose(1,2)
        linear.weight.copy_(w)
        linear.bias.copy_(n.bias-s*n.running_mean)

class Block(nn.Module):
    def __init__(self,features,width,gaps,outputs):
        super().__init__()
        self.enter=Affine(features,width)
        self.units=nn.ModuleList(Affine(width,width,d) for d in gaps)
        self.emit=nn.Linear(width,outputs)
        self.quantize=False
    def clip(self,z):
        x=z.clamp(0,127/32)
        if self.quantize:return x+((x*32).round()/32-x).detach()
        return x
    def forward(self,x):
        y=self.clip(self.enter(x))
        for layer in self.units:y=self.clip(y+layer(y))
        return y,self.emit(y)
    def fold(self,body):
        self.enter.fold(body.enter)
        for a,b in zip(self.units,body.stack):a.fold(b.unit)
        body.emit.load_state_dict(self.emit.state_dict())

class Fit(base.Network):
    def __init__(self,teacher,mode):
        super().__init__(teacher,mode)
        self.large=teacher
        self.group=Block(88,self.mix,self.gaps,24)
        self.channel=Block(32+self.mix,self.line,self.delays,9)
    @torch.no_grad()
    def converted(self):
        net=base.Network(self.large,self.mode)
        self.group.fold(net.group)
        self.channel.fold(net.channel)
        return net.eval()

def learn(root,dest,mode,epochs,teacherfile,limit):
    seed=401629
    torch.use_deterministic_algorithms(True);torch.set_num_threads(1)
    torch.manual_seed(seed);np.random.seed(seed)
    teacher=mode in ('teacher','bankTeacher')
    augment=mode in ('bank','bankTeacher')
    opts=mode if mode in ('global','mel','harmonic','single','instant','static') else 'joint'
    net=Fit(teacher,opts)
    train,sources=base.data(root,'train',augment,opts,limit)
    dev,validation=base.data(root,'validation',augment,opts,limit)
    soft=None
    if teacherfile and teacherfile!='-':
        candidate=base.verified(Path(teacherfile))
        if sources!=candidate['train']:raise ValueError('Different teacher fold')
        big=base.restore(candidate)
        soft=[(x/1.6).sigmoid().clone() for x in base.infer(big,train)]
    history=[]
    best=-1
    optimizer=torch.optim.AdamW(net.parameters(),lr=.0045,weight_decay=.025)
    schedule=torch.optim.lr_scheduler.CosineAnnealingLR(optimizer,epochs,eta_min=.00027)
    # Negative and positive supports for each masked task differ. Apply
    # a bounded correction before calibrating outputs on validation only.
    def balance(x):
        axes=tuple(range(x.ndim-1))
        y=x.clamp(0,1).sum(axes)
        return (((x>=0).sum(axes)-y)/y.clamp(min=1)).sqrt().clamp(1,3.8)
    mixWeight=balance(train[2]);mixWeight[8:16]=5;mixWeight[16:]=1.
    lineWeight=balance(train[3]);lineWeight[8]=1.
    use_lines=opts not in ('global','mel','single')
    start=time.perf_counter()
    for epoch in range(1,epochs+1):
        net.train()
        order=torch.randperm(len(train[0]))
        cost=0.;steps=0
        net.group.quantize=net.channel.quantize=epoch>epochs*.72
        for ix in order.split(32):
            g,v,y,z=[a.index_select(0,ix) for a in train]
            g=g+torch.randn_like(g)*.006
            p,q=net(g,v)
            err=base.loss(p,y,mixWeight,soft[0][ix] if soft else None)
            if use_lines:err=err+.65*base.loss(q,z,lineWeight,soft[1][ix] if soft else None)
            optimizer.zero_grad(set_to_none=True)
            err.backward()
            torch.nn.utils.clip_grad_norm_(net.parameters(),3.)
            optimizer.step();steps+=1;cost+=float(err.detach())
        schedule.step();net.eval()
        u,w=base.infer(net,dev)
        scores=base.prf(u[...,:8],dev[2][...,:8])
        line=base.prf(w,dev[3])
        grade=float(.50*scores[:7].mean()+.34*scores[5]+.16*line[5])
        if augment:grade=float(.80*scores[:5].mean()+.20*line[:5].mean())
        if mode=='single':grade=float(scores[5])
        status={'epoch':epoch,'seconds':round(time.perf_counter()-start,3),'loss':cost/steps,'objective':grade,'classification':scores.tolist(),'line':line.tolist()}
        history.append(status)
        print(epoch,status['seconds'],round(grade,4),[round(x,3)for x in scores.tolist()],round(float(line[5]),4),flush=True)
        if grade>best:
            best=grade;model=copy.deepcopy(net);chosen=epoch
    model.group.quantize=model.channel.quantize=False
    exported=model.converted()
    with torch.inference_mode():
        sample=[a[:6] for a in dev[:2]]
        err=max(float((a-b).abs().max()) for a,b in zip(model(*sample),exported(*sample)))
    if err>.0004:raise ValueError('Normalization folding error')
    base.store(dest,{'model':base.metadata(exported),'variant':mode,'train':sources,'validation':validation,
      'time':time.perf_counter()-start,'torch':torch.__version__,'platform':platform.platform(),'numpy':np.__version__,
      'teacher':base.digest(Path(teacherfile).read_bytes()) if soft else None,'fold':err,
      'fit':base.digest(Path(__file__).read_bytes()),'source':base.digest(Path(base.__file__).read_bytes()),
      'seed':seed,'best':chosen,'history':history,'state':base.arrays(exported)})
if __name__=='__main__':
    root,dest,mode,epochs,*options=sys.argv[1:]
    learn(Path(root),Path(dest),mode,int(epochs),options[0] if options else None,int(options[1]) if len(options)>1 else 0)
