"""One scorer for every test. Hits match one-to-one within 50 ms (largest possible matching).
Classes: 0 kick, 1 snare, 2 cymbal (hi-hat + cymbals)."""
import json,sys
from pathlib import Path
import numpy as np
TOL=.05+1e-7
def match(ref,est,tol=TOL):
    """Greedy two-pointer matching. Optimal in count for equal tolerance on sorted lists."""
    ref=np.asarray(ref,float);est=np.asarray(est,float)
    out=[];i=j=0
    while i<len(ref) and j<len(est):
        d=est[j]-ref[i]
        if d<-tol:j+=1
        elif d>tol:i+=1
        else:out.append((i,j));i+=1;j+=1
    return out
def merge(t,gap=.03):
    """Merge labels closer than 30 ms, keep the first."""
    out=[]
    for x in sorted(t):
        if not out or x-out[-1]>gap+1e-9:out.append(x)
    return out
def counts(ref,est):
    """ref, est: 3 lists of times. Returns 3x3 [reference, detected, matched]."""
    return np.array([[len(ref[k]),len(est[k]),len(match(sorted(ref[k]),sorted(est[k])))] for k in range(3)])
def prf(c):
    r,d,m=c[...,0],c[...,1],c[...,2]
    with np.errstate(all='ignore'):return 100*m/d,100*m/r,200*m/(r+d)
def f1(c):c=np.asarray(c).reshape(-1,3).sum(0);return 200*c[2]/max(1,c[0]+c[1])
def triples(hits):
    out=[[],[],[]]
    for k,t in hits:out[k].append(t)
    return [sorted(x) for x in out]
# ---- MDB Drums ----
def mdb_truth(data,song):
    t=[[],[],[]];m=dict(KD=0,SD=1,HH=2,CY=2)
    f=Path(data)/'MDBDrums/MDB Drums/annotations/class'/f'MusicDelta_{song}_class.txt'
    for line in f.read_text().split('\n'):
        a=line.split()
        if len(a)==2 and a[1] in m:t[m[a[1]]].append(float(a[0]))
    return [merge(x) if k==2 else sorted(x) for k,x in enumerate(t)]
def songs(data):return sorted(p.name[11:-10] for p in (Path(data)/'MDBDrums/MDB Drums/annotations/class').glob('*_class.txt'))
def adtof_hits(row):
    h={int(k):v for k,v in row['hits'].items()}
    return [sorted(h.get(35,[])),sorted(h.get(38,[])),merge(h.get(42,[])+h.get(49,[]))]
# ---- overlap clips ----
def overlap(rows,hits=None):
    """rows from t6.mjs clips. Returns summary dict and the per-clip counts (n,3,3)."""
    C=[];full=[];parts=[]
    for i,r in enumerate(rows):
        est=triples(r['hits']) if hits is None else hits[i]
        ref=triples(r['tag']['truth'])
        c=np.zeros((3,3),int);got=[]
        for k in range(3):
            m=match(ref[k],est[k]);c[k]=len(ref[k]),len(est[k]),len(m)
            if r['tag']['mask']==7:
                x=r['tag']['added'][k]['time']
                got.append(any(abs(ref[k][a]-x)<1e-9 for a,_ in m))
        C.append(c)
        if r['tag']['mask']==7:full.append(all(got));parts.append((r['tag']['carry'],r['tag']['kit'],*got))
    C=np.array(C);s=C.sum((0,1));full=np.array(full);carry=np.array([p[0] for p in parts])
    g=lambda names:(int(full[np.isin(carry,names)].sum()),int(np.isin(carry,names).sum()))
    return dict(f1=float(200*s[2]/(s[0]+s[1])),hits=int(s[2]),labels=int(s[0]),false=int(s[1]-s[2]),
        triples=(int(full.sum()),len(full)),dry=g(['dry']),cymbal_ringing=g(['cymbal','wash','both']),snare_ringing=g(['snare']),
        per_class=[float(x) for x in prf(C.sum(0))[2]]),C
if __name__=='__main__':
    r,_=overlap(json.loads(Path(sys.argv[1]).read_text()));print(json.dumps(r))
