"""Detectors that work on T6's candidate moments.
  mlp      one network without T6: 361 inputs, 84, 40, 3 (the earlier quick trial)
  special  T6 plus one small specialist per drum, each reading chosen columns of the 996 shared features
Both are saved as raw INT8 bytes and scored from those bytes. usage: python cand.py DATA mlp|special TRAIN SEED     TRAIN = mdb | clips | all"""
import os
for k in ("OPENBLAS_NUM_THREADS","OMP_NUM_THREADS","MKL_NUM_THREADS"):os.environ[k]="1"
import sys,json,time,math,copy
from pathlib import Path
import numpy as np,torch,torch.nn as nn,torch.nn.functional as TF
from score import mdb_truth
from t6cut import pick,GAP,load as fload
import evalu
from evalu import _match,CUTS,report
from net import quant
D=Path(sys.argv[1]);kind,train,seed=sys.argv[2],sys.argv[3],int(sys.argv[4]);torch.manual_seed(seed);torch.set_num_threads(1);r=np.random.default_rng(seed);t0=time.time()
here=Path(__file__).parent;FOLDS=json.loads((here/'folds.json').read_text())['folds'];T6B=7434 if kind=='special' else 0
COL=slice(7,7+361) if kind=='mlp' else slice(7,7+996)
def label(x,rows):
    """For each candidate and drum: 1 for the closest candidate to a hit (within 25 ms), weight 0 for others near a hit."""
    t=np.array(x[:,0],'f8')/200;y=np.zeros((len(t),3),'f4');w=np.ones((len(t),3),'f4')
    for q in rows:
        a,b=q['offset'],q['offset']+q['n'];u=t[a:b]
        if a==b:continue
        for s,k,g in q['ev']:
            k=int(k);d=np.abs(u-s);w[a:b,k][d<.05]=0
        for s,k,g in q['ev']:
            k=int(k);i=int(np.argmin(np.abs(u-s)))
            if abs(u[i]-s)<.025 and g>0:y[a+i,k]=1;w[a+i,k]=g
    return y,w
def source(name):
    x=np.load(D/f'cand/{name}.npy',mmap_mode='r');rows=json.loads((D/f'cand/{name}.json').read_text());y,w=label(x,rows);return x[:,COL],np.array(x[:,1:4],'f4'),y,w   # x stays on disk
class Rows:
    """Several feature tables one after the other, read from disk only where needed."""
    def __init__(s,L):s.L=L;s.o=np.cumsum([0]+[len(a) for a in L])
    def __len__(s):return int(s.o[-1])
    def take(s,j):
        """j sorted"""
        c=np.searchsorted(j,s.o);return np.concatenate([np.asarray(a[j[c[i]:c[i+1]]-s.o[i]],'f4') for i,a in enumerate(s.L) if c[i+1]>c[i]])
m,X=fload(D/'feat/mdb-dev');mr=[]
for q in m['rows']:s=q['name'].split('_')[1];mr.append(dict(q,song=s,mix=q['name'].split('_')[-1],ev=[[t,k,1] for k,l in enumerate(mdb_truth(D,s)) for t in l]))
my,mw=label(X,mr);mx=np.array(X[:,COL],'f4');mp=np.array(X[:,1:4],'f4')
extra=[] if train=='mdb' else [source(n) for n in(['clips','scenes0','scenes1'] if train=='clips' else ['clips','scenes0','scenes1','egmd','star','slakh'])]
logit=lambda p:np.clip(np.log(np.clip(p,1e-6,1-1e-6)/(1-np.clip(p,1e-6,1-1e-6))),-14,14)
class Head(nn.Module):
    def __init__(s,cols,units,out,skip):
        super().__init__();s.cols=cols;s.skip=skip;L=[];a=len(cols)
        for u in units:L+=[nn.Linear(a,u),nn.Tanh()];a=u
        s.seq=nn.Sequential(*L,nn.Linear(a,out));s.register_buffer('mu',torch.zeros(len(cols)));s.register_buffer('sd',torch.ones(len(cols)))
    def forward(s,x,l):
        z=s.seq((x-s.mu)/s.sd);return z+l if s.skip else z
def fit(x,p,y,w,g,cols,units,ks,steps,lr=.002,l1=0,init=None):
    h=Head(cols,units,len(ks),kind=='special') if init is None else copy.deepcopy(init);c=torch.tensor(cols)
    if init is None:i=r.choice(len(x),min(30000,len(x)),replace=False);v=torch.from_numpy(x.take(np.sort(i))[:,cols]);h.mu.copy_(v.mean(0));h.sd.copy_(v.std(0)+.02)
    o=torch.optim.AdamW(h.parameters(),lr=lr,weight_decay=.02);q=np.cumsum(g/g.sum());n=len(x);ema=copy.deepcopy(h)
    for i in range(steps):
        for a in o.param_groups:a['lr']=lr*min(1,(i+1)/100)*(.02+.98*.5*(1+math.cos(math.pi*i/steps)))
        j=np.sort(np.minimum(n-1,np.searchsorted(q,r.random(1024))));a=torch.from_numpy(x.take(j)[:,cols]);a=a+.05*h.sd*torch.randn_like(a);l=torch.from_numpy(logit(p[j][:,ks]).astype('f4'))
        z=h(a,l);e=(TF.binary_cross_entropy_with_logits(z,torch.from_numpy(y[j][:,ks]),reduction='none')*torch.from_numpy(w[j][:,ks])).mean()
        if l1:e=e+l1*(h.seq[0].weight.pow(2).sum(0)+1e-8).sqrt().sum()
        e.backward();o.step();o.zero_grad()
        d=min(.998,(i+1)/(i+10))
        with torch.no_grad():
            for u,v in zip(ema.state_dict().values(),h.state_dict().values()):u.lerp_(v,1-d)
    return ema
def pack(h):
    """INT8 weights, one scale and one bias per unit, two bytes per column number. The input scaling is folded in."""
    b=np.array(h.cols,'<u2').tobytes();out=[]
    for i,l in enumerate([l for l in h.seq if isinstance(l,nn.Linear)]):
        W=l.weight.detach().clone();c=l.bias.detach().clone()
        if i==0:W=W/h.sd;c=c-W@h.mu
        q,s=quant(W);b+=s.numpy().astype('<f4').tobytes()+c.numpy().astype('<f4').tobytes()+q.numpy().tobytes();out.append((q.float()*s[:,None],c))
    return b,out
def play(layers,cols,x,l):
    z=torch.from_numpy(np.ascontiguousarray(x[:,cols]))
    for i,(W,c) in enumerate(layers):z=z@W.T+c;z=torch.tanh(z) if i<len(layers)-1 else z
    z=z.numpy();return 1/(1+np.exp(-np.clip(z+(l if kind=='special' else 0),-30,30)))
def model(x,p,y,w,g,steps,start=None):
    """-> bytes and a function that gives probabilities"""
    if kind=='mlp':
        h=fit(x,p,y,w,g,np.arange(361),(84,40),[0,1,2],steps,init=start and start[0],lr=.002 if start is None else .0007);b,L=pack(h);return len(b)+16,lambda x,p:play(L,h.cols,x,0),[h]
    n=8;hs=[];fs=[]
    for k in range(3):
        if start is None:
            a=fit(x,p,y,w,g,np.arange(996),(32,),[k],steps//2,l1=3e-4);i=np.sort(np.argsort(-(a.seq[0].weight.pow(2).sum(0)).detach().numpy())[:200]);h=fit(x,p,y,w,g,i,(60,12),[k],steps)
        else:h=fit(x,p,y,w,g,start[k].cols,None,[k],steps,init=start[k],lr=.0007)
        b,L=pack(h);n+=len(b)+8;hs.append(h);fs.append((L,h.cols))
    return n,lambda x,p:np.concatenate([play(L,c,x,logit(p[:,k:k+1])) for k,(L,c) in enumerate(fs)],1),hs
def tab(rows,x,P,evs):
    T=np.zeros((len(CUTS),3,3));S=np.array(x[:,4:7],'f8');t=np.array(x[:,0],'f8')/200;P=P.astype('f8')
    for q,ev in zip(rows,evs):
        a,b=q['offset'],q['offset']+q['n'];u=t[a:b];ok=u<q['duration'];ev=np.array(ev).reshape(-1,3)
        for k in range(3):
            ref=np.sort(ev[ev[:,1]==k,0])
            for c,v in enumerate(CUTS):e=u[pick(u,P[a:b,k],S[a:b,k],v,GAP[k])&ok];T[c,k]+=len(ref),len(e),_match(ref,e,.05+1e-7)
    return T
devs={k:fload(D/'feat'/f) for k,f in(('add','add-dev'),('kit','kit-dev'),('none','drumless-dev'))};col={k:np.array(x[:,COL],'f4') for k,(_,x) in devs.items()};evs={k:[[[t,c,1] for c,t in q['tag']['truth']] for q in devs[k][0]['rows']] for k in('add','kit')}
def assemble(E,size=1.):   # sources get equal say, except real songs
    x=Rows([e[0] for e in E]);p=np.concatenate([e[1] for e in E]);y=np.concatenate([e[2] for e in E]);w=np.concatenate([e[3] for e in E]);g=np.concatenate([np.full(len(e[0]),e[4]/len(e[0])) for e in E]);return x,p,y,w,g
base=None;steps=6000 if kind=='mlp' else 4000
if extra:
    share=dict(clips=[.4,.3,.3],all=[.25,.15,.15,.15,.2,.1])[train];_,_,base=model(*assemble([(*e,s) for e,s in zip(extra,share)]),steps)
tb={k:0 for k in('drum','mix','none','add','kit')};size=0
for f in (FOLDS if train!='clips' else [[]]):
    out=np.zeros(len(mx),bool)
    for q in mr:
        if q['song'] in f:out[q['offset']:q['offset']+q['n']]=1
    if train=='clips':n,go,_=model(*assemble([(*e,s) for e,s in zip(extra,share)]),1,base);test=mr
    else:
        E=[(mx[~out],mp[~out],my[~out],mw[~out],.5 if extra else 1)]+[(*e,.5*s) for e,s in zip(extra,(share if extra else []))]
        n,go,_=model(*assemble(E),1500 if extra else 3000,base);test=[q for q in mr if q['song'] in f]
    size=n+T6B;nf=5 if train!='clips' else 1
    for key,mix in(('drum','Drum'),('mix','MIX')):
        R=[q for q in test if q['mix']==mix];P=go(mx,mp);tb[key]=tb[key]+tab(R,X,P,[q['ev'] for q in R])
    for k in('add','kit'):tb[k]=tb[k]+tab(devs[k][0]['rows'],devs[k][1],go(col[k],np.array(devs[k][1][:,1:4],'f4')),evs[k])/nf
    R=[q for q in devs['none'][0]['rows'] if train=='clips' or q['name'] in f];tb['none']=tb['none']+tab(R,devs['none'][1],go(col['none'],np.array(devs['none'][1][:,1:4],'f4')),[[] for _ in R])/sum(q['duration']/60 for q in devs['none'][0]['rows'])
c=report(tb);c.update(bytes=size,seconds=round(time.time()-t0));o=D/'runs'/f'cand-{kind}-{train}';o.mkdir(parents=True,exist_ok=True);np.savez(o/f'cv-{seed}.npz',**tb);(o/f'cv-{seed}.json').write_text(json.dumps(c));print(json.dumps(c))
