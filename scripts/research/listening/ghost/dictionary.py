"""Nonnegative event fit. All learned templates are training-only.
No audio is reconstructed and no waveform identity is an input.
"""
from pathlib import Path
import numpy as np
from numba import njit
import sys
from evidence import batch,atoms,unit
from panels import B,read,sha,store,Session,home
L=5*B
WIDTH=24
def build(root,cache,keys,dest):
    totals=np.zeros((3,L),'f8')
    counts=np.zeros(3,'i8')
    records={}
    for key in keys:
        b=Session(root,cache,key,True)
        v=batch(b.patch,atoms)
        per=[]
        for k in range(3):
            unique=(b.one[:,k])&((b.d<.065).sum(1)==1)
            slots=v[unique]
            if len(slots):
                totals[k]+=unit(slots.mean(axis=0,dtype='f8'))
                counts[k]+=1
            per.append(len(slots))
        records[key]=dict(reference=b.digest(),usable=per)
        print(key,per,flush=True)
    assert (counts>0).all()
    # Positive normalized templates. Uniform unit-vector scale 1/255.
    w=np.rint(unit(totals)*255).astype('u1')
    code={n:sha((home/n).read_bytes()) for n in ('dictionary.py','panels.py','evidence.py')}
    value=dict(code=code,matrix=w.tolist(),input=records)
    store(dest,value)
    print('dictionary',sha(dest.read_bytes()),'nonzero',np.count_nonzero(w),flush=True)

def load_matrix(src):
    z=read(src)
    return unit(np.asarray(z['matrix'],dtype='f8')/255)

@njit(cache=True)
def score(p,G,out):
    """Solve 3-way ridge-stabilized NNLS by enumerating the eight faces.
    G is the regularized Gram matrix, p is the nonnegative data product.
    The gain for each class is measured relative to a fit without it.
    """
    best=0.
    alt=np.zeros(3,np.float64)
    x=np.zeros(3,np.float64)
    coeff=np.zeros(3,np.float64)
    for mask in range(1,8):
        x.fill(0.)
        # Principal minors for all one- and two-atom faces. For the
        # interior use the third diagonal Schur complement.
        a=0 if mask&1 else (1 if mask&2 else 2)
        b=2 if mask&4 else (1 if mask&2 else 0)
        if a==b:x[a]=p[a]/G[a,a]
        else:
            d=G[a,a]*G[b,b]-G[a,b]*G[a,b]
            x[a]=(p[a]*G[b,b]-p[b]*G[a,b])/d
            x[b]=(p[b]*G[a,a]-p[a]*G[a,b])/d
            if mask==7:
                t=(G[0,1]*G[2,2]-G[1,2]*G[0,2])/d
                u=(G[1,2]*G[0,0]-G[0,1]*G[0,2])/d
                x[1]=(p[1]-G[0,1]*x[0]-G[1,2]*x[2])/(G[1,1]-G[0,1]*t-G[1,2]*u)
                x[0]-=t*x[1]
                x[2]-=u*x[1]
        if x[0]<0 or x[1]<0 or x[2]<0:continue
        explained=p[0]*x[0]+p[1]*x[1]+p[2]*x[2]
        if explained>best:
            best=explained
            coeff[:]=x
        for k in range(3):
            if mask&(1<<k)==0:alt[k]=max(alt[k],explained)
    for k in range(3):
        out[k]=p[k]
        out[k+3]=coeff[k]
        out[k+6]=np.sqrt(max(0.,best-alt[k]))
        out[k+9]=np.sqrt(max(0.,best-alt[k])/max(.04,1.-alt[k]))

@njit(cache=True)
def shape(x,y,timed):
    if timed:y[:]=x
    else:
        y.fill(0)
        for j in range(len(x)):y[j%B]+=x[j]
    q=1.e-14
    for j in range(len(x)):q+=y[j]*y[j]
    y*=1./np.sqrt(q)

@njit(cache=True)
def measures(x,mat,frame,bounds,prob,timed,confidence,prior,guard=60):
    # No carrying information across files. The support selection is
    # confidence-only and bounded. Omit every event within 300 ms of
    # the current candidate before constructing a query-specific atom.
    n=len(x)
    out=np.zeros((n,WIDTH),np.float32)
    proto=np.zeros((3,L),np.float64)
    test=np.zeros(L,np.float64)
    temp=np.zeros(L,np.float64)
    p=np.zeros(3,np.float64)
    g=np.zeros((3,3),np.float64)
    anchors=np.zeros((3,12),np.int64)
    size=np.zeros(3,np.int64)
    for lo,hi in bounds:
        size.fill(0)
        if confidence<1.:
            for k in range(3):
                # Greedy NMS on pseudo-labelled supports. Distinct from
                # candidate generation and the unchanged event decoder.
                for m in range(12):
                    top=confidence
                    pick=-1
                    for i in range(lo,hi):
                        s=prob[i,k]
                        if s<=top or s-max(prob[i,(k+1)%3],prob[i,(k+2)%3])<.24:continue
                        usable=True
                        for z in range(m):
                            if abs(frame[i]-frame[anchors[k,z]])<18:
                                usable=False;break
                        if usable:top=s;pick=i
                    if pick<0:break
                    anchors[k,m]=pick
                    size[k]+=1
        for i in range(lo,hi):
            shape(x[i],test,timed)
            for k in range(3):
                inertia=prior
                shape(mat[k],temp,timed)
                pos=0.
                for j in range(L):
                    proto[k,j]=inertia*temp[j]
                    pos+=temp[j]*test[j]
                out[i,18+k]=pos
                amount=0
                closest=0.
                for u in range(size[k]):
                    z=anchors[k,u]
                    if abs(frame[z]-frame[i])<=guard:continue
                    shape(x[z],temp,timed)
                    weight=prob[z,k]
                    near=0.
                    for j in range(L):
                        proto[k,j]+=weight*temp[j]
                        near+=temp[j]*test[j]
                    amount+=1
                    closest=max(closest,near)
                shape(proto[k],temp,True)
                proto[k,:]=temp
                out[i,k+12]=amount/(amount+2.)
                out[i,k+15]=closest
                p[k]=0.
                for j in range(L):p[k]+=temp[j]*test[j]
                out[i,k+21]=p[k]-pos
                for a in range(k+1):
                    dot=.026 if a==k else 0.
                    for j in range(L):dot+=temp[j]*proto[a,j]
                    g[k,a]=dot;g[a,k]=dot
            score(p,g,out[i])
    return out

def features(b,matrix,probs=None,timed=True,confidence=.81,prior=1.35):
    if probs is None:
        probs=np.zeros((len(b.x),3),dtype='f8')
        confidence=1.
    z=batch(b.patch,atoms)
    f=measures(z,np.ascontiguousarray(matrix),b.frames,b.bounds,np.ascontiguousarray(probs,dtype='f8'),
               timed,float(confidence),float(prior))
    assert np.isfinite(f).all()
    return f
if __name__=='__main__':
    root,cache=map(Path,sys.argv[1:3])
    build(root,cache,sys.argv[4:],root/(sys.argv[3]+'.json'))
