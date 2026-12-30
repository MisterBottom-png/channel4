"""Step 3: re-pick the T6 cymbal cutoff on development data only, and count the extra false hits.
Rebuilds the T6 hit decision (same gaps, same peak rule) from saved probabilities.
usage: python t6cut.py DATA"""
import json,sys
from pathlib import Path
import numpy as np
from numba import njit
from score import *
GAP=(.070,.040,.026);CUT=(.51,.57,.41)
@njit(cache=True)
def pick(t,p,s,cut,gap):
    """The rule in src/music/transients.ts classify(): keep the stronger of two close hits."""
    keep=np.zeros(len(t),np.bool_);last=-1
    for i in range(len(t)):
        if p[i]<cut:continue
        if last<0 or t[i]-t[last]>=gap:keep[i]=True;last=i
        elif p[i]+.2*s[i]>p[last]+.2*s[last]:keep[last]=False;keep[i]=True;last=i
    return keep
def load(path,width=None):
    m=json.loads(Path(str(path)+'.json').read_text())
    return m,np.memmap(str(path)+'.f32',dtype='<f4',mode='r').reshape(-1,m['width'])
def decide(m,x,cuts=CUT,probs=None):
    P=np.array(x[:,1:4],float) if probs is None else probs
    S=np.array(x[:,4:7],float);T=np.array(x[:,0],float)/200
    out=[]
    for r in m['rows']:
        a,b=r['offset'],r['offset']+r['n'];t=T[a:b];ok=t<r['duration']
        out.append([t[pick(t,P[a:b,k],S[a:b,k],cuts[k],GAP[k])&ok] for k in range(3)])
    return out
if __name__=='__main__':
    D=Path(sys.argv[1]);res={}
    sets={k:load(D/'feat'/k) for k in ('mdb-dev','kit-dev','add-dev')}
    for k,(m,x) in sets.items():
        a=decide(m,x);b=[triples(r['hits']) for r in m['rows']]
        print(k,'hits differing from the real T6 output:',sum(set(map(float,u[c]))!=set(v[c]) for u,v in zip(a,b) for c in range(3)))
    grid=[.41,.35,.3,.25,.2,.15,.12,.1,.08,.06,.05,.04,.03,.02]
    for cut in grid:
        line=[]
        for k,(m,x) in sets.items():
            hits=decide(m,x,(CUT[0],CUT[1],cut))
            if k=='mdb-dev':
                for suf in ('Drum','MIX'):
                    c=np.array([counts(mdb_truth(D,r['name'].split('_')[1]),h) for r,h in zip(m['rows'],hits) if r['name'].endswith(suf)])
                    s=c.sum(0);line+=[f1(c),200*s[2,2]/(s[2,0]+s[2,1]),int(s[2,1]-s[2,2])]
            else:
                r,c=overlap(m['rows'],hits);s=c.sum(0);line+=[r['f1'],r['per_class'][2],int(s[2,1]-s[2,2])]
        res[cut]=line
    print('cut   | MDB drum_only F1 cymF1 cymFalse | MDB full_mix | Wilkinson clips | Gogodze clips')
    for c,l in res.items():print(f'{c:.2f}  |',' | '.join(f'{l[i]:5.1f} {l[i+1]:5.1f} {l[i+2]:5d}' for i in range(0,12,3)),f'| mean F1 {np.mean(l[::3]):.2f}')
    (D/'out/t6cut.json').write_text(json.dumps(res))
