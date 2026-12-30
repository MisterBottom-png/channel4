"""Decoder and one-to-one scorer. decode() is mirrored by detector.ts."""
import numpy as np
from numba import njit
SEP=np.array([.07,.05,.05]);SLOPE=.12
@njit(cache=True)
def pick(act,cand,thr,sep,slope):
    """Best nearby activation per unchanged T6 candidate, then strongest first."""
    m=len(cand);s=np.empty(m)
    for i in range(m):
        c=cand[i];best=-1e9
        for t in range((c-3)//2,(c+4)//2+1):
            if 0<=t<len(act) and abs(2*t-c)<=3:
                v=act[t]-slope*abs(2*t-c)
                if v>best:best=v
        s[i]=best
    order=np.argsort(-s,kind='mergesort');keep=np.zeros(m,np.uint8)
    for i in order:
        if s[i]<thr:break
        ok=True;j=i-1
        while j>=0 and (cand[i]-cand[j])*.005<sep-1e-9:
            if keep[j]:ok=False;break
            j-=1
        j=i+1
        while ok and j<m and (cand[j]-cand[i])*.005<sep-1e-9:
            if keep[j]:ok=False;break
            j+=1
        if ok:keep[i]=1
    return np.where(keep)[0],s
@njit(cache=True)
def matched(ref,est,tol):
    """Maximum one-to-one pairs for sorted times and equal windows."""
    i=j=n=0
    while i<len(ref) and j<len(est):
        d=est[j]-ref[i]
        if d<-tol-1e-7:j+=1
        elif d>tol+1e-7:i+=1
        else:n+=1;i+=1;j+=1
    return n
def f1(m,d,r):return 200.*m/(d+r) if d+r else float('nan')
