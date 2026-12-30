"""Training-only architecture ablation with a common clock, inputs and labels.
One process and one CPU thread. Paired omissions never reach the decoder.
"""
from pathlib import Path
import numpy as np
import torch
from torch import nn
from torch.nn import functional as F
import sys,time,resource
from lab50 import panel,fit,features,encode,write,read,sha,LOCK,here
from columns import subset
from joint import schema,joint

# arch, posterior inputs, removal ranking, tail rank, skip
plans={
    'separate':('separate',False,0.,0.,0.),
    'unified':('full',False,0.,0.,0.),
    'private':('private',False,0.,0.,0.),
    'paired':('private',False,.040,0.,0.),
    'hardest':('private',False,.022,.021,0.),
    'neighbours':('private',True,.022,.021,0.),
    'residual':('private',True,.022,.021,.28),
    'windows':('temporal',False,0.,0.,0.),
    'fixed':('fixed',False,0.,0.,0.),
}
def assemble(paths,chosen,temporal):
    columns=list(chosen['columns'])
    extra=[j for j in (*range(361,380),993,994,995) if j not in columns]
    if temporal:
        columns=[v for v in columns if v<681][:122]
        assert len(columns)==122
        extra=list(range(681,993))
    recording=[]
    pairs=[]
    base=0
    logs={}
    for number,key in enumerate(fit):
        b=panel(*paths,key)
        assert b.digest==chosen['sources'][key] and b.training
        # Select actual nearest positive proposals and all plausible false
        # alarms, plus a representative sample of quiet material.
        rng=np.random.default_rng(763183+number)
        use=b.one.any(1)|(b.p.max(1)>.050)|(b.d.min(1)<.021)
        use|=rng.random(b.n)<np.where(b.nodrum,.16,.065)
        if len(b.pairs):
            use[b.pairs[:,:2].ravel()]=True
            to=np.cumsum(use)-1+base
            # Keep all eight central variations at the family and group
            # level. Rank against the hardest omission, masking missing
            # proposals instead of treating them as easy examples.
            groups=np.full((1120,3,4,2),-1,dtype='i8')
            for i,j,k,m in b.pairs:
                clip=b.bounds[:,1].searchsorted(i,side='right')
                assert clip%8==m and m&(1<<k)==0
                rank=(m&((1<<k)-1))|((m>>(k+1))<<k)
                groups[clip//8,k,rank]=to[i],to[j]
            pairs=groups.reshape(-1,4,2)
        ix=np.flatnonzero(use)
        x=features(subset(b,ix),columns+extra)
        y=b.y[ix].astype('f4')
        d=b.d[ix]
        prob=b.p[ix]
        # True attacks near another instrument, quiet positive anchors,
        # sympathetic responses and hard confusers all stay represented.
        w=np.ones_like(y)*b.levels[ix,None]
        w*=1+3.0*prob*(d>.05)
        w[b.nodrum[ix]]*=1.3
        w[b.ring[ix]]*=1.5
        w[b.weak[ix]]*=1.55
        w[b.one[ix]]*=1.9
        w[(d<.023)&((d<.032).sum(1)>1)[:,None]]*=1.35
        w[(d>=.023)&(d<.046)]*=.24
        w[(d<.023)&~b.one[ix]]*=.56
        w*=dict(first=1.,broad=1.6,tough=1.,wide=1.,room=1.,silent=.9,density=.95,stress=.75,
                strings=1.,contrast=.85,wire=.8,exchange=.45,repeat=.42,add=.75)[key.split('-')[0]]
        l=np.log((prob+1e-8)/(1-prob+1e-8)).clip(-14,14).astype('f4')
        logs[key]=dict(total=b.n,retain=len(ix),one=b.one[ix].sum(0).tolist(),
                       quiet=b.weak[ix].sum(0).tolist(),pairs=len(b.pairs),source=b.digest)
        recording.append((x,y,w,l))
        base+=len(y)
        print('training',key,b.n,len(y),flush=True)
    del b,x
    stack=[torch.from_numpy(np.concatenate(z)) for z in zip(*recording)]
    stack[2]/=stack[2].mean(0)
    assert (pairs[...,0]>=0).sum()==logs['add-train']['pairs']
    k=np.broadcast_to(np.arange(3)[None,:],(1120,3)).ravel()
    mask=(pairs[...,0]>=0).any(1)
    return stack,torch.from_numpy(pairs[mask]),torch.tensor(k[mask]),columns+extra,logs

def fake(w,q):
    if not q:return w
    with torch.no_grad():
        scale=(w.abs().amax(-1,keepdim=True)/127.).clamp(min=1e-10)
        rounded=torch.round(w/scale).clamp(-127,127)*scale
    return w+(rounded-w).detach()

class Probe(nn.Module):
    def __init__(self,arch):
        super().__init__()
        self.arch=arch
        self.temporal=arch in ['fixed','temporal']
        if arch=='separate':
            self.shapes=[]
            for h in (36,56,36):self.shapes.extend([(200,h),(h,1)])
        else:
            self.hidden=[88,0] if arch=='private' else [96,56 if self.temporal else 64]
            self.branch=[24,48,24] if arch=='private' else [0]*3
            self.shapes=schema(self.hidden,self.branch)
        self.layers=nn.ModuleList(nn.Linear(m,n) for m,n in self.shapes)
        if self.temporal:
            # Eight irregular attack/decay windows per band. Initialize as
            # short-vs-prior and short-vs-late contrasts with zero DC.
            filters=torch.tensor([[-.30,-.70,.20,.45,.35,0.,0.,0.],
                                  [0.,0.,.20,.45,.35,-.4,-.35,-.25]]).repeat(39,1,1)
            self.time_kernel=nn.Parameter(filters,requires_grad=arch=='temporal')
            self.time_bias=nn.Parameter(torch.zeros(39,2),requires_grad=arch=='temporal')

    def forward(self,v,q=False):
        if self.temporal:
            patches=v[:,122:].reshape(-1,3,8,13).permute(0,1,3,2).reshape(-1,39,8)
            encoded=torch.bmm(patches.transpose(0,1),fake(self.time_kernel,q).transpose(1,2))
            u=torch.tanh(encoded.transpose(0,1)+self.time_bias)
            v=torch.cat([v[:,:122],u.reshape(-1,78)],1)
        def dense(x,num):
            layer=self.layers[num]
            return F.linear(x,fake(layer.weight,q),layer.bias)
        def branch(x,num):
            return dense(F.dropout(torch.tanh(dense(x,num)),p=.10,training=self.training),num+1)
        if self.arch=='separate':return torch.cat([branch(v,2*k) for k in range(3)],1)
        h=torch.tanh(dense(v,0))
        if self.arch=='private':return torch.cat([branch(h,1+2*k) for k in range(3)],1)
        return branch(h,1)

    def save(self,out,name,columns,skip):
        def arrays(x):return x.detach().numpy()
        v=[(arrays(layer.weight).T,arrays(layer.bias)) for layer in self.layers]
        if self.arch=='separate':
            nets=[encode(k,columns,v[2*k:2*k+2],skip) for k in range(3)]
            for k,net in enumerate(nets):write(out/(name+str(k)+'.json'),net)
        else:
            time_view=None
            if self.temporal:
                columns=columns[:122]
                time_view=arrays(self.time_kernel).transpose(0,2,1),arrays(self.time_bias)
            nets=[joint(columns,self.hidden,self.branch,skip,v,time_view)]
            write(out/(name+'.json'),nets[0])
        return dict(total=sum(net['bytes'] for net in nets),payload=[net['digest'] for net in nets],
                    multiply=sum(m*n for m,n in self.shapes)+624*int(self.temporal))

def teach(data,folder,name,seed=723119,epochs=17):
    torch.manual_seed(seed)
    t0=time.monotonic()
    cpu=time.process_time()
    (x,y,w,l),pairs,k,cols,log=data
    arch,context,compare,extreme,skip=plans[name]
    net=Probe(arch)
    if net.temporal:indices=list(range(434))
    elif context:indices=[*range(178),*range(200,222)]
    else:indices=list(range(200))
    assert x.shape[1]==(434 if net.temporal else 222)
    columns=[cols[j] for j in indices]
    order=torch.tensor(indices)
    opt=torch.optim.AdamW(net.parameters(),lr=.004,weight_decay=.012,foreach=False)
    batch=1536
    logs=[]
    steps=(len(x)+batch-1)//batch
    for epoch in range(epochs):
        opt.param_groups[0]['lr']=.0036*(1-.91*(epoch/(epochs-1))**2)
        # Keep training order and dropout random state fixed across
        # ablations that change only auxiliary loss multipliers.
        gen=torch.Generator().manual_seed(seed+epoch+1)
        schedule=torch.randperm(len(x),generator=gen)
        sampled=torch.randint(len(pairs),(steps,36),generator=gen)
        qat=epoch*2>=epochs
        losses=np.zeros(3)
        for loc,idx in enumerate(schedule.split(batch)):
            z=sampled[loc]
            r=pairs[z]
            p=torch.cat([idx,r.reshape(-1).clamp_min(0)])
            f=x.index_select(0,p).index_select(1,order)
            if context:
                f[:,178:]*=(torch.rand(len(f),1)>.12)
            pred=net(f,qat)
            if skip:pred+=skip*l.index_select(0,p)
            primary=pred[:len(idx)]
            cost=(w.index_select(0,idx)*F.binary_cross_entropy_with_logits(
                 primary,y.index_select(0,idx),reduction='none')).mean()
            valid=r[:,:,0]>=0
            values=pred[len(idx):].reshape(-1,4,2,3)[torch.arange(len(z)),:,:,k[z]]
            low=values[:,:,0]
            high=values[:,:,1]
            simple=F.softplus(1.7+low-high)[valid].mean()
            hardest=low.masked_fill(~valid,-1000.).amax(1,keepdim=True)
            tough=F.softplus(1.7+hardest-high)[valid].mean()
            loss=cost+compare*simple+extreme*tough
            opt.zero_grad(set_to_none=True)
            loss.backward()
            opt.step()
            losses+=[cost.item(),simple.item(),tough.item()]
        assert np.isfinite(losses).all()
        logs.append((losses/steps).tolist())
        if epoch in [0,5,10,epochs-1]:
            print(name,epoch+1,[round(v,5) for v in logs[-1]],round(time.monotonic()-t0,1),flush=True)
    info=net.save(folder,name,columns,skip)
    assert info['total']<29900
    run=dict(name=name,seed=seed,epochs=epochs,baseline=LOCK,plan=plans[name],loss=logs,
             n=len(x),groups=len(pairs),columns=columns,**info,inputs=log,torch=str(torch.__version__),
             code={k:sha((here/k).read_bytes()) for k in ('columns.py','train.py','lab50.py','joint.py')},
             wall=time.monotonic()-t0,cpu=time.process_time()-cpu,rss=resource.getrusage(resource.RUSAGE_SELF).ru_maxrss)
    write(folder/(name+'-fit.json'),run)
    print(name,info,flush=True)

if __name__=='__main__':
    torch.set_num_threads(1)
    torch.use_deterministic_algorithms(True)
    paths=sys.argv[1:4]
    folder=Path(sys.argv[4])
    source=read(folder/'columns.json')
    assert source['baseline']==LOCK and source['code']==sha((here/'columns.py').read_bytes())
    for temp in (False,True):
        group=[name for name in sys.argv[5:] if (plans[name][0] in ['fixed','temporal'])==temp]
        if group:
            data=assemble(paths,source,temp)
            for name in group:teach(data,folder,name)
            del data
