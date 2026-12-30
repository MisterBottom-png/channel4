"""Calibrated onset support and soft exclusion for competing tracks.
The 14 real coefficients per class cover every adjustable operating
term. No reference, tempo, track length, batch ID or onset schedule.
"""
import numpy as np
from numba import njit
from scipy.special import expit
from family import tie
from conditional import clamp

@njit(cache=True)
def surround(p,x,frame,bounds,split):
    n=len(p)
    out=np.zeros((n,7,3),'f8')
    for L,R in bounds:
        # Keep one confidence-weighted spectral profile per family for
        # this file, explicitly subtracting each tested neighborhood.
        fresh=np.zeros((R-L,3),'f8')
        totals=np.zeros((3,7),'f8')
        for k in range(3):
            previous=-1000
            for i in range(L,R):
                other=max(p[i,(k+1)%3],p[i,(k+2)%3])
                w=min(1.,(p[i,k]-.73)/.23,(p[i,k]-other-.15)/.4)
                if w<=0:continue
                if previous>=L and frame[i]-frame[previous]<18:
                    if w<=fresh[previous-L,k]:continue
                    fresh[previous-L,k]=0.
                previous=i
                fresh[i-L,k]=w
            for i in range(L,R):
                a=fresh[i-L,k]
                totals[k,6]+=a
                if a>0.:
                    for m in range(6):totals[k,m]+=a*x[i,6*m+4]
        lo=hi=L
        for i in range(L,R):
            while frame[i]-frame[lo]>144:lo+=1
            while hi<R and frame[hi]-frame[i]<=144:hi+=1
            rival=np.zeros(3,'f8')
            local=np.zeros(3,'f8')
            ring=np.zeros(3,'f8')
            active=0.
            high=0.
            current=totals.copy()
            for j in range(lo,hi):
                delay=frame[i]-frame[j]
                d=abs(delay)
                if d<=50:
                    for k in range(3):
                        w=fresh[j-L,k]
                        if w<=0:continue
                        for m in range(6):current[k,m]-=w*x[j,6*m+4]
                        current[k,6]-=w
                if d==0:continue
                v=min(1.,max(0.,(d-6)/6.),(145.-d)/80.)
                close=max(0.,1.-max(0,d-1)/7.)
                tail=max(0.,min(1.,(delay-4)/4.,(42.-delay)/24.))
                for k in range(3):
                    a=p[j,k]
                    rival[k]=max(rival[k],close*a)
                    local[k]=max(local[k],v*a)
                    ring[k]=max(ring[k],tail*a)
                    active=max(active,v*a)
                    high=max(high,v*a*x[j,40])
            rise=0.;sharp=0.;decay=0.
            for k in range(6):
                rise=max(rise,x[i,6*k])
                if k!=5:
                    sharp+=x[i,313+k]*.2
                    decay+=x[i,325+k]*.2
            refresh=max(0.,min(1.,(sharp-.43)*3.2))
            small=max(0.,min(1.,(.94-rise)*1.6))*max(0.,min(1.,(.69-x[i,40])*3.6))
            contrast=max(0.,min(1.,(high-x[i,40]+.04)*2.8))
            low=max(0.,min(1.,(decay-.26)*2.3))
            for k in range(3):
                a=(k+1)%3;b=(k+2)%3
                other=max(p[i,a],p[i,b])
                neighbor=max(rival[a],rival[b])
                outside=max(0.,1.-max(other,.85*neighbor)*2.8)
                prior=min(1.,1.4*active)
                duty=min(1.,1.43*local[k])
                # Confidence is tempered when the target is weak and
                # only one interpretation finds a convincing impact.
                out[i,0,k]=small*prior*outside
                out[i,1,k]=(.36+.64*refresh)*contrast*outside*prior
                out[i,2,k]=-max(0.,neighbor-other)*max(0.,1.-p[i,k])
                out[i,3,k]=-split[i,k]
                out[i,4,k]=-max(0.,other-.22)*min(1.,max(0.,(other-p[i,k]+.22)*1.5))
                out[i,5,k]=-max(ring[k],max(ring[a],ring[b])*.5)*(1.-refresh)*(.45+.55*low)
                size=current[k,6]
                if size>.10:
                    cosine=0.;denom=1e-8
                    for m in range(6):
                        cosine+=current[k,m]*x[i,6*m+4]
                        denom+=current[k,m]*current[k,m]
                    match=max(-1.,min(1.,(cosine/np.sqrt(denom)-.86)*4.))
                    out[i,6,k]=match*min(1.,size/2.)*(.52+.48*duty)
    return out

def augmented(panel,z,a,b):
    # The first seven terms are unchanged. Extra terms, in order:
    # permissive weak, relative quiet, adjacent competition, two-model
    # disagreement, leader margin, after-ring, kit-specific evidence.
    disp=np.abs(expit(a)-expit(b))
    m=surround(expit(z),panel.x.astype('f8'),panel.frames,panel.bounds,disp)
    return np.concatenate([tie(panel,z),m],axis=1)
