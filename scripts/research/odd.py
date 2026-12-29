"""Reproducible adaptation of Tracking the Odd (Holzapfel et al., ISMIR 2014).
This is a method comparison, NOT their trained corpus or their original weights.
Uses the BayesBeat 82-band table, 50 fps, 1600 ticks/whole, 64th-note GMMs,
fixed meter, variable tempo, pattern changes only at bar boundaries. The priors
below are explicit because the experiment's culturally specific fold models
are unavailable. No ground truth, filenames or Sundrift predictions as inputs.
"""
from pathlib import Path
from os import getenv
import numpy as np, soxr, json, time, sys
from scipy import fft, io, ndimage
from scipy.special import logsumexp
from numba import njit
# number of pulses, tick length, expected low-band accent groups
METERS = {
    '2/4': (2,400,[(2,)]), '3/4': (3,400,[(3,)]),
    '4/4': (4,400,[(2,2),(4,)]), '5/4': (5,400,[(3,2),(2,3)]),
    '6/8': (2,600,[(2,)]), '5/8': (5,200,[(3,2),(2,3)]),
    '7/8': (7,200,[(2,2,3),(3,2,2),(2,3,2)]), '9/8':(3,600,[(3,)]),
}
FB=io.loadmat('odd/filterbank82_sb.mat')['fb'].astype('f')
def flux(x):
    x=soxr.resample(x,48000,44100)
    w=np.hanning(2047).astype('f')
    frames=np.lib.stride_tricks.sliding_window_view(np.pad(x,(803,803)),2047)[::441]
    spec=np.abs(fft.rfft(frames*w*(2/w.sum()),2048)[:,:1024])
    delta=np.maximum(0,np.diff(np.log10(1+10221*(spec@FB)),axis=0))
    k=np.argmax(FB,axis=0)*44100/2048<250
    y=np.stack([delta[:,k].sum(1),delta[:,~k].sum(1)],axis=1)
    y-=ndimage.uniform_filter1d(y,101,axis=0)
    y=y[:len(y)//2*2].reshape(-1,2,2).mean(axis=1)
    return y/np.maximum(np.std(y,axis=0),1e-6)

def density(y):
    # Per-band robust two-Gaussian fit (background / onsets), independent
    # of meter and bar position. The mixture weights vary with phase.
    mu=np.array([[-.32,-.32],[1.3,1.3]])
    sig=np.array([[.50,.50],[1.05,1.05]])
    prior=np.array([[.78,.78],[.22,.22]])
    for _ in range(12):
        e=-np.log(sig)-.5*((y[:,None,:]-mu)/sig)**2
        l=e+np.log(prior)
        r=np.exp(l-logsumexp(l,axis=1,keepdims=True))
        w=r.sum(axis=0).clip(1e-6)
        mu=(y[:,None,:]*r).sum(axis=0)/w
        sig=np.sqrt((((y[:,None,:]-mu)**2)*r).sum(axis=0)/w).clip(.28,2.4)
        prior=(w/len(y)).clip(.02,.98)
    return e,prior[1]
def likelihood(e,prior,n,ticks,pat):
    # Accent shape is circular, normalized to equal mean onset frequency.
    grid=np.arange(n*ticks//25)+.5
    def bell(offset):
        d=(grid-offset+len(grid)/2)%len(grid)-len(grid)/2
        return np.exp(-.5*(d/.87)**2)[:,None]
    p=np.zeros((len(grid),2))
    groups=np.r_[0,np.cumsum(pat)]
    for j in range(n):
        pos=j*ticks//25
        accent=1 if j==0 else .60 if j in groups else .24
        p+=bell(pos)*[accent,.45+accent*.48]
        div=3 if ticks==600 else 2
        for i in range(1,div):p+=bell(pos+ticks*i/div/25)*[.08,.32]
    p=(prior+(p-p.mean(0))*[.49,.51]).clip(.035,.92)
    result=np.zeros((len(e),len(grid)),dtype='f')
    for b in range(2):
        ll=(e[:,1,b]-e[:,0,b]).clip(-18,18)[:,None]
        result+=np.log1p(np.expm1(ll)*p[:,b])-np.log1p(np.expm1(ll)*prior[b])
    return result

@njit(cache=True)
def viterbi(obs,lo,hi):
    P,T,B=obs.shape
    M=B*25
    N=hi-lo+1
    prev=np.zeros((P,N+2,M),np.float32)
    curr=np.zeros_like(prev)
    prev[:,0,:]=prev[:,-1,:]=-1e8
    curr[:,0,:]=curr[:,-1,:]=-1e8
    back=np.empty((T,P,N,M),np.int8)
    penalty=np.float32(np.log(.01/.98))
    switch=np.float32(np.log(.12/max(1,P-1)))
    stay=np.float32(np.log(.88 if P>1 else 1.))
    for f in range(T):
        for p in range(P):
            for i in range(1,N+1):
                speed=i-1+lo
                # Three sparse tempo transitions. Step using previous n.
                for m in range(M):
                    a=m-speed
                    score=prev[p,i,a];ptr=0
                    left=prev[p,i-1,a+1]+penalty
                    right=prev[p,i+1,a-1]+penalty
                    if left>score:score=left;ptr=-1
                    if right>score:score=right;ptr=1
                    if a<0 and P>1:
                        score+=stay
                        for q in range(P):
                            if p==q:continue
                            for diff in range(-1,2):
                                value=prev[q,i+diff,a-diff]+switch+(penalty if diff else np.float32(0))
                                if value>score:score=value;ptr=diff+3*(q-p)
                    curr[p,i,m]=score+obs[p,f,m//25]
                    back[f,p,i-1,m]=ptr
        prev,curr=curr,prev
    k=prev.argmax()
    p=(k//M)//(N+2);i=(k//M)%(N+2);m=k%M
    best=prev[p,i,m]-np.log(M*N*P)
    path=np.empty((T,3),np.int32)
    for f in range(T-1,-1,-1):
        path[f]=m,i+lo-1,p
        ptr=int(back[f,p,i-1,m])
        p+=(ptr+1)//3
        i+=(ptr+1)%3-1
        m=(m-(i+lo-1))%M
    return best,path

def decode(x):
    e,q=density(flux(x))
    scores={};paths={}
    for name,(n,unit,patterns) in METERS.items():
        obs=np.stack([likelihood(e,q,n,unit,p) for p in patterns])
        lo,hi={400:(7,29),200:(6,19),600:(10,29)}[unit]
        score,path=viterbi(obs,lo,hi)
        scores[name]=score
        paths[name]=path
    name=max(scores,key=scores.get)
    n,unit,_=METERS[name]
    a=paths[name]
    beats=[];downbeats=[]
    for f,(m,v,p) in enumerate(a):
        if m%unit<(a[f-1,1] if f else v):
            t=round(float((f+.5-(m%unit)/(a[f-1,1] if f else v))/50),5)
            if t<0:continue
            beats.append(t)
            if m<unit:downbeats.append(t)
    return dict(model='Bar-pointer adaptation',duration=len(x)/48000,beats=beats,downbeats=downbeats,
        scores=scores,meter=name)
if __name__=='__main__':
    viterbi(np.zeros((1,2,16),np.float32),7,8)
    for f in sorted(Path(getenv('PCM','pcm')).glob('*.f32')):
        if sys.argv[1:] and f.stem not in sys.argv[1:]: continue
        dest=Path(getenv('PREDICTIONS','predictions'))/(f.stem+'-barpointer.json')
        if dest.exists():continue
        samples=np.fromfile(f,'<f4').reshape(-1,2)
        start=time.perf_counter()
        data=decode(samples.mean(axis=1))
        data['ms']=round(1000*(time.perf_counter()-start))
        print(f.stem,data['meter'],len(data['beats']),len(data['downbeats']),data['ms'],flush=True)
        dest.write_text(json.dumps(data,indent=2)+'\n')
