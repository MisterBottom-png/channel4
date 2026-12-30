"""Falsification tests for the snare evidence; never a source of weights."""
import numpy as np
from pathlib import Path
import sys
from scipy.special import expit
from scipy.stats import rankdata
from scipy.optimize import nnls
from panels import read,store,sha,home,Session
from dictionary import score,load_matrix,features,L
from learn import teacher,stamp
from local import infer

def check():
    rng=np.random.default_rng(591863)
    error=0.
    for i in range(120):
        x=rng.random(L)
        x/=np.linalg.norm(x)
        mat=rng.random((L,3))
        if i%5==1:mat[:,1]=mat[:,0]+.00001
        if i%5==2:mat[:,2]=0
        if i%5==3:x=np.zeros_like(x)
        a=np.vstack([mat,np.sqrt(.026)*np.eye(3)])
        y=np.r_[x,0.,0.,0.]
        out=np.zeros(12)
        score(a.T@y,a.T@a,out)
        z,e=nnls(a,y)
        error=max(error,np.max(np.abs(z-out[3:6])))
        for j in range(3):
            _,r=nnls(np.delete(a,j,axis=1),y)
            diff=max(0.,r*r-e*e)
            error=max(error,abs(diff-out[6+j]**2))
    print('max NNLS error',error,flush=True)
    assert error<1e-10
    return float(error)

def compare(pos,neg):
    n=len(pos)
    assert n==len(neg)
    fraction=lambda x:float(x.mean())
    ranks=rankdata(np.r_[neg,pos])
    roc=(ranks[n:].sum()-n*(n+1)*.5)/(n*n)
    return dict(n=n,auc=float(roc),positive=float(pos.mean()),negative=float(neg.mean()),
        improvement=fraction(pos>neg),tie=fraction(pos==neg),loss=fraction(pos<neg))

def main(root,cache,out):
    error=check()
    b=Session(root,cache,'wire-dev')
    m=load_matrix(root/'atoms.json')
    code=stamp(['dictionary.py','evidence.py','evidence-test.py','panels.py','learn.py'])
    p=expit(infer(b.x,teacher(root,'crispBody2')))
    raw=[p[:,1,None]]
    names=['round4']
    for timed in (False,True):
        fixed=None
        for confidence in (1.,.81,.61):
            f=features(b,m,p,timed,confidence)
            if confidence==1.:
                assert not f[:,12:18].any()
                fixed=f.copy()
                assert np.array_equal(f,features(b,m,None,timed))
            else:
                absent=~f[:,12:15].any(1)
                assert np.allclose(f[absent],fixed[absent])
            rootkey=('temporal' if timed else 'spectral')+str(int(100*confidence))
            names.extend([rootkey+k for k in ('-cos','-amount','-gain','-share','-closest')])
            raw.append(f[:,[1,4,7,10,16]])
    a=np.concatenate(raw,1).astype('<f8')
    path=cache/(out+'.raw')
    path.open('xb').write(a.tobytes())
    manifest=root/(out+'-observed.json')
    store(manifest,dict(code=code,model=sha((root/'atoms.json').read_bytes()),names=names,
        content=sha(path.read_bytes()),session=b.source,patch=b.patchkey,shape=list(a.shape)))
    b.annotate()
    results={}
    for lag in (1,2):
        eyes=[]
        for i in range(lag,len(b.rows),3):
            r=b.rows[i]
            def top(index,at):
                lo,hi=b.bounds[index]
                mask=np.abs(b.times[lo:hi]-at)<.023
                return a[lo:hi][mask].max(0,initial=0)
            for e in r['actors']:
                if not e.get('weak'):continue
                yes=top(i,e['time'])
                no=top(i-lag,e['time'])
                eyes.append((r['condition'],yes,no))
        panel={}
        for condition in ['all',*sorted(set(t[0] for t in eyes))]:
            subset=[(a,b) for k,a,b in eyes if k==condition or condition=='all']
            positive,negative=[np.stack(q) for q in zip(*subset)]
            panel[condition]={n:compare(positive[:,j],negative[:,j]) for j,n in enumerate(names)}
        results[['soft','scaled'][lag-1]]=panel
    for name in names:
        if '61' in name or name.endswith(('-cos','-amount','-closest')):continue
        row=[r['all'][name] for r in results.values()]
        print(name,*[' '.join(f'{v[k]:.3f}' for k in ('auc','improvement','loss')) for v in row],flush=True)
    store(root/(out+'.json'),dict(source=sha(manifest.read_bytes()),maxError=error,targets=b.target,results=results))
if __name__=='__main__':main(*map(Path,sys.argv[1:3]),sys.argv[3])
