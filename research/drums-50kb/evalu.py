"""Run a saved detector and score it on development data (or, in the final step, on the locked data)."""
import json,time
from pathlib import Path
import numpy as np,torch,numba as nb
from net import load
from pool import Shard
PAD=40;GAP=(5,4,4)
@nb.njit(cache=True)
def _peaks(p,lo,g):
    out=[];n=len(p)
    for t in range(n):
        v=p[t]
        if v<lo:continue
        ok=True
        for j in range(max(0,t-g),min(n,t+g+1)):
            if p[j]>v or (p[j]==v and j<t):ok=False;break
        if ok:
            a=p[t-1] if t>0 else 0.;b=p[t+1] if t+1<n else 0.;d=a-2*v+b;o=.5*(a-b)/d if d<-1e-6 else 0.
            out.append((t+o,v))
    return out
def peaks(P,lo=.02):
    """P (T,3) -> per class array (time in s, height). A peak is the largest value within a few frames."""
    return [np.array(_peaks(P[:,k].astype('f8'),lo,GAP[k]-1),'f8').reshape(-1,2)*[.01,1] for k in range(3)]
@nb.njit(cache=True)
def _match(r,e,tol):
    i=j=m=0
    while i<len(r) and j<len(e):
        d=e[j]-r[i]
        if d<-tol:j+=1
        elif d>tol:i+=1
        else:m+=1;i+=1;j+=1
    return m
@torch.no_grad()
def run(net,xs):
    """xs: list of u8 feature arrays (n,2,72). Same-length items go together."""
    out=[None]*len(xs);by={}
    for i,x in enumerate(xs):by.setdefault(len(x),[]).append(i)
    for n,I in by.items():
        for a in range(0,len(I),64):
            J=I[a:a+64];z=torch.zeros(len(J),2,n+2*PAD,72);z[:,:,PAD:-PAD]=torch.from_numpy(np.stack([np.asarray(xs[i]) for i in J])).permute(0,2,1,3).float()/220
            p=torch.sigmoid(net(z))[:,PAD:-PAD].numpy()
            for i,q in zip(J,p):out[i]=q
    return out
class Dev:
    def __init__(s,D,twice=False):
        """twice: run every file a second time, read 5 ms later, and average (see half.py)"""
        s.D=D;s.half=np.load(Path(D)/'shards/half.npz') if twice else None
        def base(r):return r['mix'] in('Drum','MIX') or r['mix']=='none'
        s.m=Shard(D,'mdb',base);seen=set();s.rows=[]
        for i,q in enumerate(s.m.meta):
            k=(q['song'],q['mix'])
            if k not in seen:seen.add(k);s.rows.append((i,*k))
        s.clips={n:Shard(D,n) for n in('add-dev','kit-dev')}
    def mdb(s,net,songs):
        R=[r for r in s.rows if r[1] in songs];P=run(net,[s.m.x[s.m.a[i]:s.m.a[i]+s.m.n[i]] for i,_,_ in R])
        if s.half is not None:
            from half import join
            P=[join(p,q) for p,q in zip(P,run(net,[s.half[f'{q}|{m}'] for _,q,m in R]))]
        return {(q,m):(peaks(p),s.m.ev[i],s.m.n[i]/6000) for (i,q,m),p in zip(R,P)}
    def neuro(s,nets,cut):
        """The two neurofunk checking songs. Extra information only, not part of the development score."""
        try:h=Shard(s.D,'neuro-dev')
        except FileNotFoundError:return None
        c=np.zeros((3,3));w=[0,0]
        for net in nets:
            for i,p in enumerate(run(net,[h.x[a:a+k] for a,k in zip(h.a,h.n)])):
                pk=peaks(p);ev=h.ev[i]
                for k in range(3):
                    r=ev[ev[:,1]==k];e=pk[k][pk[k][:,1]>=cut[k],0];c[k]+=len(r),len(e),_match(r[:,0].astype('f8'),e,.05+1e-7)
        return dict(f1=round(float(200*c[:,2].sum()/c[:,:2].sum()),1),classes=[round(float(200*q[2]/max(1,q[0]+q[1])),1) for q in c],precision=round(float(100*c[:,2].sum()/max(1,c[:,1].sum())),1))
    def clip(s,net):
        o={}
        for n,h in s.clips.items():
            P=run(net,[h.x[a:a+k] for a,k in zip(h.a,h.n)])
            if s.half is not None:
                from half import join
                z=s.half[n];c=np.concatenate([[0],np.cumsum(h.n)]);P=[join(p,q) for p,q in zip(P,run(net,[z[a:b] for a,b in zip(c,c[1:])]))]
            o[n]=[(peaks(p),e) for p,e in zip(P,h.ev)]
        return o
CUTS=np.round(np.concatenate([np.arange(.04,.2,.02),np.arange(.2,.9,.025),[.9,.92,.94,.955,.97,.98,.988,.993,.997]]),3)
def table(items):
    """items: list of (peaks, events). -> array (cuts, 3 classes, [labels, detected, matched])"""
    T=np.zeros((len(CUTS),3,3))
    for pk,ev in items:
        for k in range(3):
            r=ev[ev[:,1]==k,0].astype('f8');q=pk[k]
            for c,v in enumerate(CUTS):e=q[q[:,1]>=v,0];T[c,k]+=len(r),len(e),_match(r,e,.05+1e-7)
    return T
F=lambda c:200*c[...,2].sum(-1)/np.maximum(1,(c[...,0]+c[...,1]).sum(-1))
def choose(tb,limit=10,floor=80):
    """tb: drum, mix, none (false hits per minute already), add, kit tables. Cutoff per drum for the best development score within both limits."""
    best=None;n=len(CUTS)
    def sc(i):
        g=lambda t:np.stack([t[i[k],k] for k in range(3)])
        d,m,a,b=F(g(tb['drum'])),F(g(tb['mix'])),F(g(tb['add'])),F(g(tb['kit']));fp=sum(tb['none'][i[k],k,1] for k in range(3));pr=[100*g(tb[q])[:,2].sum()/max(1,g(tb[q])[:,1].sum()) for q in('add','kit')]
        return dict(score=(d+m+(a+b)/2)/3,drum=d,mix=m,clips=(a+b)/2,add=a,kit=b,fpm=fp,prec=min(pr),ok=bool(fp<=limit and min(pr)>=floor))
    key=lambda s:s['score']-10*max(0,s['fpm']-limit)-10*max(0,floor-s['prec'])
    i=[n//2]*3
    for _ in range(4):
        old=list(i)
        for k in range(3):
            i[k]=max(range(n),key=lambda v:key(sc([v if j==k else i[j] for j in range(3)])))
        if i==old:break
    r=sc(i);r['cut']=[float(CUTS[v]) for v in i];g=lambda t:np.stack([t[i[k],k] for k in range(3)])
    r['classes']={q:[round(float(200*c[2]/max(1,c[0]+c[1])),1) for c in g(tb[q])] for q in('drum','mix','add','kit')};r['none']=[round(float(tb['none'][i[k],k,1]),2) for k in range(3)];return r
def report(tb):
    """best within the limits, plus the best score when false hits do not matter"""
    r=choose(tb);f=choose(tb,1e9,0);r['free']={k:f[k] for k in('score','drum','mix','clips','fpm','prec','cut')};return r
def tables(songs_out,clips_out):
    """songs_out: {(song,mix): ...}; clips_out: list over fold models of {set: items}, averaged"""
    t={q:table([v[:2] for (s,m),v in songs_out.items() if m==n]) for q,n in(('drum','Drum'),('mix','MIX'),('none','none'))};t['none']=t['none']/sum(v[2] for (s,m),v in songs_out.items() if m=='none')
    for q,n in(('add','add-dev'),('kit','kit-dev')):t[q]=sum(table(c[n]) for c in clips_out)/len(clips_out)
    return t
