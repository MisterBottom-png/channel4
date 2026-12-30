"""Training-only feature discovery. Rank columns by residual linear
predictive value in several views, then train a fresh small nonlinear
head. No fitting against the calibration, history or reserve corpus.
"""
import numpy as np
from pathlib import Path
import sys
from collection6 import Panel,fit,home,locked,sha,store,read
from variants6 import standard,kick
from learn6 import run,data
N=192

def gram(x,y,w,center):
    # Normalize each source before pooling. Equalize class mass in
    # classification views. Paired views regress signed differences.
    if center:
        for active in (True,False):
            if not np.any(y==active):return None
        w=np.array(w,dtype='f8')
        for active in (True,False):w[y==active]/=2*w[y==active].sum()
    else:w=w.astype('f8')/w.sum()
    z=np.column_stack([x,np.where(y,1.,-1.)])
    if center:z-=w@z
    z*=np.sqrt(w)[:,None]
    return z.T@z

def components(x):
    p=x.p
    for k in range(3):
        others=[j for j in range(3) if j!=k]
        y=x.y[:,k]
        # Include confusions on the old classifier's shoulder, not
        # only outright label disagreements. Downweight time ambiguity.
        risk=np.where(y,1-p[:,k],p[:,k])
        scene=np.maximum(x.one[:,k]*1.,np.where(y,.5,1.))
        rival=p[:,others].max(1)
        overlapped=x.y[:,others].any(1)
        far=x.d[:,k]>.0500001
        g=(y|far)&(y|(p[:,k]>.04)|overlapped|(np.arange(len(p))%19==0))
        w=scene*(.10+risk**.73)
        for key,mask,weight in [
             ('base',g,scene),('difficult',g,w),
             ('blend',g&(overlapped|(rival>.38)),w),
             ('border',g&(p[:,k]>.025)&(p[:,k]<.98),scene),
             ('ring',g&(x.ring[:,k]|x.one[:,k]),w)]:
            if mask.sum()<20:continue
            yield k,key,gram(x.z[mask],y[mask],weight[mask],True)
        if not len(x.pairs):continue
        matched=x.pairs[x.pairs[:,2]==k]
        a,b,_,condition=matched.T
        delta=x.z[b]-x.z[a]
        for view,wt in [('pairs',np.ones(len(a))),('full',np.where(condition+(1<<k)==7,1.,.04))]:
            yield k,view,gram(delta,np.ones(len(a))>0,wt,False)

def sample(root,cache,folder):
    observations=[{} for _ in range(3)]
    sources={}
    for name in fit:
        x=Panel(root,cache,name,True)
        sources[name]=x.digest
        for k,key,g in components(x):
            if g is not None:observations[k].setdefault(key,[]).append(g)
        print(name,x.n,flush=True)
        del x
    # Ridge scales by the observed variance with a small floor. The
    # conditional covariance is a training-only measure of information
    # left unexplained by all currently selected features.
    def select(tasks,n,known):
        banks=[]
        for k,m,wt in tasks:
            a=np.mean(observations[k][m],axis=0)
            a+=np.diag(np.maximum(.001,a.diagonal())*.045)
            banks.append((a,wt))
        chosen=[]
        stats=[]
        while len(chosen)<n:
            total=sum(w*a[-1,:-1]**2/np.maximum(a.diagonal()[:-1],1e-10) for a,w in banks)
            total[chosen]=-np.inf
            if len(chosen)<len(known):j=known[len(chosen)]
            else:j=int(np.argmax(total))
            assert j not in chosen and np.isfinite(total[j])
            chosen.append(j)
            stats.append(round(float(total[j]),9))
            for a,_ in banks:
                l=a[:,j].copy()
                a-=np.outer(l,l)/a[j,j]
        return dict(columns=chosen,gain=stats)
    out={}
    for k1,weights in {
      'normal':{'base':1.,'difficult':1.,'blend':1.,'border':1.},
      'diff':{'pairs':1.,'full':1.,'difficult':.5,'blend':1.},
      'edge':{'border':3.,'blend':1.,'ring':1.,'difficult':1.},
      'tail':{'pairs':1.,'full':.5,'blend':1.5,'ring':1.25,'border':1.,'difficult':1.},
      'body':{'base':.1,'difficult':1.,'border':1.5},
      }.items():
        for k2,classes in {'low':[(0,1.)],'high':[(1,1.),(2,1.)],'top':[(1,.5),(2,2.)]}.items():
            low=k2=='low'
            given=[0,1,2,6,7,8] if k1 not in ('tail','body') else [0,1,2]
            k=k1+'_'+k2
            tasks=[(kind,s,w*coef) for kind,coef in classes for s,w in weights.items()]
            out[k]={**select(tasks,19 if low else 24,given),'tasks':tasks}
            print(k,out[k]['columns'],flush=True)
    store(folder/'selected-features.json',dict(lock=locked,inputs=sources,info=out,
        sources={q:sha((home/q).read_bytes()) for q in ['screen6.py','collection6.py','learn6.py']}))

def variants(root):
    a=read(root/'selected-features.json')
    assert all(sha((home/q).read_bytes())==d for q,d in a['sources'].items())
    assert a['lock']==locked and list(a['inputs'])==fit
    suites={}
    for name,rec in a['info'].items():
        low=name.endswith('_low')
        model=kick if low else standard
        q=dict(model,columns=rec['columns'])
        suites['look_'+name]=q
        suites['veil_'+name]=dict(q,sparse=.18,dropbase=.2,noise=.06,dropout=.08)
        suites['free_'+name]=dict(q,skip=.43,noise=.025,sparse=.05,dropbase=.28)
    return suites

if __name__=='__main__':
    root,cache,folder=map(Path,sys.argv[1:4])
    if sys.argv[4]=='--discover':sample(root,cache,folder)
    else:
        configs=variants(root)
        train=data(root,cache)
        for name in sys.argv[4:]:run(train,configs[name],folder,name)
