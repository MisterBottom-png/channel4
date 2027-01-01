"""Train one arm. usage: fit.py ROOT NAME '{"c":[8,14,16],...}' """
import sys,os,json,time,glob,math
import numpy as np,torch,torch.nn.functional as F
torch.set_flush_denormal(True)
sys.path.insert(0,os.path.dirname(__file__))
from net import Net,step as grid
from export import layers
root,name=sys.argv[1:3];A=dict(c=[8,14,16],h=20,g=14,outs=3,steps=3000,batch=24,frames=800,lr=4e-3,bits=0,seed=1,threads=2,mix=.5,neuro=.09,empty=.08,probe=.33,pos=1.,focal=0.,init=None,zero=None,drop=.0,wd=0.,pack='pack',planes=2,rate=0.,eq=0.,skip=None,files='',calm=0.,teach='',cross=1.,slakh=0.,star=0.,perc=0.,aux=0.,both=1.,kneg=1.)
A.update(json.loads(sys.argv[3]) if len(sys.argv)>3 else {});torch.set_num_threads(A['threads']);torch.manual_seed(A['seed']);rng=np.random.default_rng(A['seed'])
os.makedirs(root+'/runs',exist_ok=True)
groups={'mix':[],'empty':[],'neuro':[],'probe':[],'calm':[],'slakh':[],'star':[],'perc':[]};X=[];Y=[];O=[]
for f in sorted(glob.glob(root+'/'+A['pack']+'/*train*.x')):
    if A['files'] and os.path.basename(f).startswith('mix') and not any(f'train-{p}-' in f for p in A['files']):continue
    b=f[:-2];i=len(X);X.append(np.memmap(f,'i1','r').reshape(-1,A['planes'],40));Y.append(np.memmap(b+'.y','i1','r').reshape(-1,3));O.append(np.memmap(b+'.o','i1','r') if os.path.exists(b+'.o') else None)
    for m in json.load(open(f'{root}/feat/{os.path.basename(b)}.json')):
        if A['skip']==m['mode']:continue
        g=m['set'] if m['set'] in('slakh','star','perc') else 'empty' if m['set']=='drumless' or m['mode']=='bed' else 'neuro' if m['set'].startswith('neuro') else ('calm' if A['calm'] and not m['truth'] else 'probe') if m['set'].startswith('probe') else 'mix';groups[g].append((i,m['at'],m['n']))
W={g:np.array([r[2] for r in v],'f8')/sum(r[2] for r in v) for g,v in groups.items() if v};names=list(W);names=[g for g in names if A[g]>0];share=np.array([A[g] for g in names]);share/=share.sum();L=A['frames']
print(name,A,{g:round(sum(r[2] for r in v)/360000,2) for g,v in groups.items()},flush=True)
def batch():
    x=np.zeros((A['batch'],L,A['planes'],40),'f4');y=np.full((A['batch'],L,4),-1,'i1')
    for j,g in enumerate(rng.choice(len(names),A['batch'],p=share)):
        g=names[g];i,at,n=groups[g][rng.choice(len(W[g]),p=W[g])];m=min(n,L);a=at+int(rng.integers(0,n-m+1));x[j,:m]=X[i][a:a+m];y[j,:m,:3]=Y[i][a:a+m]
        if O[i] is not None:y[j,:m,3]=O[i][a:a+m]
    x/=20
    # Small spectral tilt and band dropout. Cheap robustness to unseen production.
    x[:,:,0]+=rng.normal(0,.06,(A['batch'],1,40))
    for j in range(A['batch']):
        if rng.random()<.25:b=int(rng.integers(0,38));x[j,:,:,b:b+int(rng.integers(1,5))]=0
    if A['eq']:
        # Random smooth equalizer in dB on the level plane, centred like 'whole'.
        for j in range(A['batch']):q=np.interp(np.arange(40),np.linspace(0,39,7),rng.normal(0,A['eq']/6.02,7));x[j,:,0]+=(q-q.mean())*.5*rng.random()*1.5
    if A['zero'] is not None:x[:,:,A['zero']]=0
    return torch.from_numpy(x),torch.from_numpy(y.astype('f4'))
net=Net(A['c'],A['h'],A['g'],A['outs'],planes=A['planes'],bits=0)
if A['init']:net.load_state_dict(torch.load(f"{root}/runs/{A['init']}.pt")['state'],strict=False)
print(net.count(),flush=True)
# A fourth answer, 'another drum', shapes the shared layers. It is never exported.
other=torch.nn.Linear(A['h']+2*A['g'],1);torch.nn.init.constant_(other.bias,-3.)
opt=torch.optim.AdamW([*net.parameters(),*other.parameters()],lr=A['lr'],weight_decay=A['wd'],betas=(.9,.98))
warm=max(50,A['steps']//20);sched=torch.optim.lr_scheduler.LambdaLR(opt,lambda s:min(1,(s+1)/warm)*(.02+.98*.5*(1+math.cos(math.pi*min(1,s/A['steps'])))))
# Own earlier arms as teachers. Their averaged posterior replaces half of each
# label and all of the ignored frames next to a hit.
teachers=[]
for n in filter(None,A['teach'].split(',')):
    d=torch.load(f'{root}/runs/{n}.pt');q=Net(**d['cfg']);q.load_state_dict(d['state']);q.bits(d['args']['bits']);q.eval();teachers.append(q)
off=3-A['outs'];t0=time.time();run=0;net.train()
qat=A['bits'];start=0 if A['init'] else int(A['steps']*.55)
for step in range(A['steps']):
    if qat and step==start:net.bits(qat)
    x,y=batch();o=y[...,3:];y=y[...,off:3];b=net.body(x);z=net.out(b);w=(y>=0).float();t=y.clamp_min(0)
    if teachers:
        with torch.no_grad():p=torch.stack([torch.sigmoid(q(x)) for q in teachers]).mean(0)
        full=(x[:,:,0].abs().sum(-1)>0).float()[...,None].expand_as(w);t=torch.where(w>0,.5*t+.5*p,p);w=full
    l=F.binary_cross_entropy_with_logits(z,t,reduction='none')*(1+(A['pos']-1)*t)
    if A['cross']!=1:
        # Moments where some other drum is hit and this one is not.
        hit=F.max_pool1d((torch.cat([y,o],-1)>0).float().transpose(1,2),7,1,3).transpose(1,2);l=l*torch.where((y==0)&(hit[...,:y.shape[-1]]<.5)&(hit.sum(-1,keepdim=True)>0),A['cross'],1.)
    if A['both']!=1 or A['kneg']!=1:
        # A snare together with another drum, and "no kick" where another drum is hit.
        near=F.max_pool1d((torch.cat([y,o],-1)>0).float().transpose(1,2),7,1,3).transpose(1,2);m=torch.ones_like(l)
        m[...,1]=torch.where((y[...,1]>0)&(near[...,[0,2,3]].amax(-1)>0),A['both'],1.);m[...,0]=torch.where((y[...,0]==0)&(near[...,0]<.5)&(near[...,1:].amax(-1)>0),A['kneg'],1.);l=l*m
    if A['focal']:l=l*(t+(1-2*t)*torch.sigmoid(z)).abs()**A['focal']*2**A['focal']
    loss=(l*w).sum()/w.sum();shown=loss.item()
    if A['aux']:
        v=(o>=0).float();loss=loss+A['aux']*(F.binary_cross_entropy_with_logits(other(b),o.clamp_min(0),reduction='none')*v).sum()/v.sum().clamp_min(1)
    if A['rate'] and step>=start:
        # Expected code length. Log growth favours few large and many zero symbols.
        parts,_=layers(net);loss=loss+A['rate']*sum(torch.log2(1+(q/grid(q,b,list(range(q.dim())) if one else list(range(1,q.dim())))).abs()).sum() for q,b,one in parts)/sum(q.numel() for q,_,_ in parts)
    opt.zero_grad();loss.backward();torch.nn.utils.clip_grad_norm_(net.parameters(),2.);opt.step();sched.step();run+=(shown-run)*(.02 if step else 1)
    if step%250==249:print(step+1,round(run,5),round(time.time()-t0),'s',flush=True)
    if step%1000==999 or step+1==A['steps']:torch.save(dict(state=net.state_dict(),args=A,cfg=net.cfg),f'{root}/runs/{name}.pt')
