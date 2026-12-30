"""One small independent safeguard against pitched kick impostors.
Train it on three kinds of negatives from the learning folds, independent
of both teacher weights and the selected operating cutoffs. The input
definition is fixed. It cannot change a snare or cymbal prediction."""
from pathlib import Path
import numpy as np
from scipy.special import expit
from scipy.optimize import minimize
import sys
from panels import read,store,sha,home,Session,train
from learn import stamp

def features(x):
    # Four continuing envelope observations. Each has four low-mid
    # energy shares, two measures of lagged continuity, peak prominence,
    # harmonic support, inharmonic spread and partial dominance.
    bands=np.asarray(x[:,41:131]).reshape(len(x),5,18)
    profile=np.asarray(x[:,137:307]).reshape(len(x),5,34)
    colors=np.concatenate([bands[:,1:,:4],profile[:,1:,[20,21,25,28,31,33]]],axis=2)
    return np.column_stack([x[:,[0,6,2,3]],colors.reshape(len(x),40)]).astype('f8')

def prepare(b):
    true=b.one[:,0]
    missing=b.d[:,0]>.0500001
    other=b.d[:,1:].min(1)<.029
    take=(true|missing)&((np.arange(len(true))%11==0)|true|other|(b.x[:,0]>.53))
    # A reliable pitched attack or a louder initial energy rise is a
    # useful hard negative in all of the continuous mixtures.
    hard=np.maximum(b.x[:,0],b.x[:,6])>.38
    yes=true[take]
    # Subsample high-incidence negatives without using file duration,
    # event pattern, a validation prediction or recording names.
    ix=np.flatnonzero(take)
    use=yes|(np.arange(len(yes))%3==0)
    ix=ix[use]
    return np.column_stack([features(b.x[ix]),true[ix],missing[ix]&other[ix],b.none[ix],
                 hard[ix],b.combo[ix]&true[ix],b.importance[ix]])

presets={
  'body':(False,1.5,1.8,1.1,1.4,.001),
  'pitch':(True,1.5,1.8,1.1,1.4,.001),
  'hard':(True,3.,2.8,1.,1.65,.00045)}
def fit(data,config):
    harmonic,hard,none,other,coupled,reg=config
    x=data[:,:44].copy()
    y,cross,empty,difficult,both,mass=data[:,44:].T
    if not harmonic:
        for i in range(4):x[:,8+10*i:14+10*i]=0
    w=mass*(1.+(none-1.)*empty)*(1.+(other-1.)*cross)
    w*=1.+(hard-1.)*difficult*(1.-y)+(coupled-1.)*both
    w*=1.+y*((w@(1.-y))/(w@y)-1.)
    w/=w.sum()
    center=np.average(x,axis=0,weights=w)
    std=np.sqrt(np.average((x-center)**2,axis=0,weights=w)+.0025)
    X=np.ascontiguousarray(np.column_stack([(x-center)/std,np.ones(len(x))]))
    def cost(t):
        logit=X@t
        loss=(np.logaddexp(0.,logit)-logit*y)@w
        diff=expit(logit)-y
        grad=X.T@(diff*w)
        grad[:-1]+=reg*t[:-1]
        return loss+.5*reg*(t[:-1]@t[:-1]),grad
    opt=minimize(cost,np.zeros(45),method='L-BFGS-B',jac=True,
         options={'ftol':1.e-12,'gtol':1.e-7,'maxiter':160})
    assert opt.success,opt.message
    v=opt.x[:-1]/std
    s=np.float32(np.max(np.abs(v))/127)
    g=np.rint(v/float(s)).clip(-127,127).astype('i1')
    bias=np.float32(opt.x[-1]-center@(g.astype('f8')*float(s)))
    raw=g.tobytes()+np.asarray([s,bias],'<f4').tobytes()
    err=X@opt.x-(x@(g.astype('f8')*float(s))+float(bias))
    assert len(raw)==52
    return dict(raw=raw.hex(),samples=len(x),loss=float(opt.fun),rmse=float(np.sqrt((err**2)@w)))

def guard(b,model):
    raw=bytes.fromhex(model['raw'])
    q=np.frombuffer(raw[:44],'i1').astype('f8')
    step,bias=np.frombuffer(raw[44:],'<f4').astype('f8')
    return features(b.x)@(q*step)+bias

def fit_all(root,cache,models,dest):
    rows=[];records={}
    code=stamp(['pitch5.py','panels.py','../quiet/fields.ts'])
    for key in train:
        panel=Session(root,cache,key,True,False)
        rows.append(prepare(panel))
        records[key]=panel.digest()
        print(key,len(rows[-1]),flush=True)
    data=np.concatenate(rows)
    for name in models:
        m=fit(data,presets[name])
        m.update(code=code,settings=presets[name],sources=records,digest=sha(data.tobytes()))
        assert code==stamp(code)
        store(dest/(name+'-pitch.json'),m)
        print(name,len(data),m['loss'],m['rmse'],flush=True)
if __name__=='__main__':
    root,cache=map(Path,sys.argv[1:3])
    fit_all(root,cache,sys.argv[3:],root)
