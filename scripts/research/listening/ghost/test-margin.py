"""Cross-check cell elimination and neighborhood counting exhaustively
on small finite frontiers. No recording, audio model or benchmark labels."""
from itertools import product
import numpy as np
from margin import pick,under,eliminate

def independent(cell,ghost):
    yt=cell.sum(1)
    for i,limit in enumerate([.93,.90]):
        f=np.mean([2*t/max(1,y+b) for y,b,t,_,_ in cell[i]])
        if f+1e-12<limit:return False
    for i,limit in enumerate([1,0,20,44,3,124,36]):
        if yt[i,4]>limit:return False
    y,b,t,_,_=yt[2]
    if 2*t/(y+b)<.85:return False
    y,b,t,_,_=cell[2,1]
    if t/max(1,b)<.7938 or t/y<.75:return False
    y,b,t,_,_=yt[3]
    if t/y<.40 or 2*t/(y+b)<.6573 or b-t>122:return False
    y,b,t,_,q=yt[6]
    return b-t-q<=173 and ghost>=69

def compare():
    rng=np.random.default_rng(21605512)
    total=good=robust=0
    for rep in range(8):
        n=6
        raw=np.zeros((10,3,n,5),dtype='i4')
        for d,(hits,fp) in enumerate([(193,3),(184,6),(176,14),(196,31),(0,0),(0,24),(255,57)]):
            for k in range(3):
                y=372 if d==3 else 850 if d==6 else 200
                for q in range(n):
                    t=max(0,min(y,int(hits+rng.normal()*6)))
                    excess=max(0,int(fp+rng.normal()*7)) if d not in (4,) else 0
                    negative=excess if d in (4,5) else min(excess,rng.integers(3,14)) if d in (3,6) else 0
                    raw[d,k,q]=[y,t+excess,t,t,negative]
        ghosts=rng.integers(64,93,size=n)
        m=under(raw,ghosts)
        lower=np.minimum.reduce([m,np.roll(m,1,axis=1),np.roll(m,-1,axis=1)])
        choices=eliminate(m,n,[1]*3)
        score=np.zeros((3,n))
        count,rank,found=pick(m,lower,score,*choices)
        actual=[]
        stable=[]
        def legal(key):return independent(raw[:,np.arange(3),key],ghosts[key[1]])
        for key in product(range(1,n-1),repeat=3):
            total+=1
            if legal(key):
                actual.append(key)
                if all(legal(np.array(key)+offset) for offset in product((-1,0,1),repeat=3)):
                    stable.append(key)
        assert count[0]==len(actual) and count[3]==len(stable)
        if actual:
            assert tuple(found[0]) in actual
            assert ghosts[found[1,1]]==max(ghosts[j] for _,j,_ in actual)
        if stable:assert tuple(found[3]) in stable
        good+=len(actual);robust+=len(stable)
    # Deterministic all-pass block plus perturbation-only failures.
    easy=np.zeros((10,3,n,5),dtype="i4")
    for d in (0,1,2,3,6):easy[d,:,:]=[200,200,200,199,0]
    for corner in range(2):
        tags=np.full(n,85)
        if corner:
            tags[0]=50
            easy[0,2,n-1]=[200,80,80,80,0]
        m=under(easy,tags)
        lower=np.minimum.reduce([m,np.roll(m,1,axis=1),np.roll(m,-1,axis=1)])
        choices=eliminate(m,n,[1]*3)
        count,rank,found=pick(m,lower,np.zeros((3,n)),*choices)
        assert count[0]==64 and count[3]==(36 if corner else 64)
        total+=64;good+=64;robust+=count[3]
    assert 0<robust<good<total
    print('margin cross-check',total,good,robust)
if __name__=='__main__':compare()
