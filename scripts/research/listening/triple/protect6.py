"""Candidate mask from one immutable nominal prediction, within each clip.
No activation or matching information from other clips or other classes.
"""
import numpy as np
from numba import njit
from collection6 import cuts

@njit(cache=True)
def spacing(values,times,bounds,cut,gap):
    active=values>=cut
    if gap:
        for start,end in bounds:
            last=-np.inf
            for i in range(start,end):
                if values[i]>=cut:last=times[i]
                elif times[i]-last<gap:active[i]=True
            last=np.inf
            for i in range(end-1,start-1,-1):
                if values[i]>=cut:last=times[i]
                elif last-times[i]<gap:active[i]=True
    return active

def covered(b,k,timing,upper_only=False):
    assert timing in (0,1,2)
    if not timing or (upper_only and k==0):return np.zeros(b.n,dtype=bool)
    gap=(.070,.040,.026)[k] if timing==2 else 0.
    return spacing(b.p[:,k],b.times,b.bounds,cuts[k],gap)
