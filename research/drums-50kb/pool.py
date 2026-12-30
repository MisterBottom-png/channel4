"""Training batches made from the feature shards. Drums and music without drums are mixed on the fly in the band domain."""
import json
from pathlib import Path
import numpy as np,torch
import front
TOP=float(front.TOP);LV=front.LEVEL
class Shard:
    def __init__(s,D,name,keep=lambda r:True):
        p=Path(D)/'shards'/name;R=[r for r in json.loads(Path(str(p)+'.json').read_text()) if keep(r)];s.name=name
        s.x=np.memmap(str(p)+'.u8',dtype='u1',mode='r').reshape(-1,2,72);s.a=np.array([r['a'] for r in R]);s.n=np.array([r['n'] for r in R]);s.meta=[{k:v for k,v in r.items() if k!='ev'} for r in R]
        s.ev=[np.array(r['ev'],'f4').reshape(-1,3) for r in R];s.ev=[e[np.argsort(e[:,0],kind='stable')] for e in s.ev];s.p=np.cumsum(s.n/s.n.sum()) if len(R) else None
    def pick(s,r):return min(len(s.n)-1,int(np.searchsorted(s.p,r.random())))
def paint(y,w,ev,a,at,n):
    """Targets for the events of frames a..a+n of an item, written at position `at`."""
    lo,hi=np.searchsorted(ev[:,0],[(a-3)/100,(a+n+3)/100])
    for t,k,g in ev[lo:hi]:
        c=t*100-a+at;k=int(k);i=int(round(c))
        for j in range(max(at,i-3),min(at+n,i+4)):
            v=1.25-abs(j-c)/1.6
            if g>0:y[j,k]=max(y[j,k],min(1,max(0,v)))
            if g<1:w[j,k]=min(w[j,k],g)
class Mixer:
    """plan: list of (share, kind, shard). kind: 'full' (as is), 'drums' (music may be added), 'short' (many clips in a row), 'none'."""
    def __init__(s,plan,backs,T,seed):s.plan=plan;s.q=np.cumsum([p[0] for p in plan])/sum(p[0] for p in plan);s.backs=backs;s.bq=np.cumsum([b[0] for b in backs])/sum(b[0] for b in backs) if backs else None;s.T=T;s.r=np.random.default_rng(seed)
    def crop(s,h,x,y=None,w=None):
        r=s.r;i=h.pick(r);n=int(h.n[i]);T=s.T
        if n<=T:a=0;at=int(r.integers(0,T-n+1));m=n
        else:a=int(r.integers(0,n-T+1));at=0;m=T
        x[:,at:at+m]=h.x[h.a[i]+a:h.a[i]+a+m].transpose(1,0,2)
        if y is not None:paint(y,w,h.ev[i],a,at,m)
    def batch(s,B):
        T=s.T;r=s.r;x=np.zeros((B,2,T,72),'u1');b=np.zeros_like(x);g=np.zeros(B,'f4');y=np.zeros((B,T,3),'f4');w=np.ones((B,T,3),'f4')
        for j in range(B):
            _,kind,h=s.plan[min(len(s.plan)-1,int(np.searchsorted(s.q,r.random())))]
            if kind=='short':
                at=int(r.integers(0,20))
                while 1:
                    i=int(r.integers(len(h.n)));n=int(h.n[i])
                    if at+n>T:break
                    x[j,:,at:at+n]=h.x[h.a[i]:h.a[i]+n].transpose(1,0,2);paint(y[j],w[j],h.ev[i],0,at,n);at+=n+int(r.integers(3,25))
            else:s.crop(h,x[j],y[j],w[j])
            if kind=='drums' and s.backs and r.random()<.6:
                s.crop(s.backs[min(len(s.backs)-1,int(np.searchsorted(s.bq,r.random())))][1],b[j]);g[j]=10**(r.uniform(-9,8)/20)
        return augment(torch.from_numpy(x),torch.from_numpy(b),torch.from_numpy(g),r),torch.from_numpy(y),torch.from_numpy(w)
C1=np.log(10)*TOP/220
def augment(x,b,g,r):
    B=len(x);L=torch.expm1(x.float()*C1)   # in units of level/LV
    k=torch.nonzero(g>0)[:,0]
    if len(k):
        gg=g[k].view(-1,1,1,1);L[k]=torch.sqrt(L[k]**2+(gg*torch.expm1(b[k].float()*C1))**2)/torch.sqrt(1+gg**2)
    f=torch.linspace(0,1,72);a=torch.tensor(r.normal(0,1,(B,4)),dtype=torch.float32);ph=torch.tensor(r.uniform(0,6.28,(B,4)),dtype=torch.float32)
    c=sum(a[:,i:i+1]*torch.cos(np.pi*(i+.7)*f[None]*1.3+ph[:,i:i+1]) for i in range(4))*2.2+torch.tensor(r.normal(0,2.5,(B,1)),dtype=torch.float32)   # smooth tone change, dB
    L*=torch.exp(c*(np.log(10)/20))[:,None,None,:]
    z=torch.log1p(L)/(np.log(10)*TOP)
    s=r.integers(-2,3,B)*(r.random(B)<.5)
    for i in np.nonzero(s)[0]:
        q=int(s[i]);v=torch.roll(z[i],q,-1)
        if q>0:v[...,:q]=z[i][...,:1]
        else:v[...,q:]=z[i][...,-1:]
        z[i]=v
    return z
