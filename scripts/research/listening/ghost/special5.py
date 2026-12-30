"""One conditional snare readout reusing both hidden networks.
Test whether a quiet-contact expert can recover genuine weak notes
without learning to call resonant kicks. No additional inference frames.
"""
from pathlib import Path
import numpy as np
from scipy.special import expit
from scipy.optimize import minimize
import sys
from panels import read,store,sha,home,Session,train,validation,F
from balance5 import catalog,weights
from duet import combine
from equalize import levels
from nibbles import decode
from evidence import menu
from horizon import augmented
from learn import stamp

# Quiet versus hard only, broaden the articulation definition, penalize
# simultaneous impostors, and contrast with a more regularized fit.
registry={
    'direct':(0.,1.,1.,1.,.0016),
    'mixed':(.11,1.3,1.6,1.1,.001),
    'rival':(.06,3.8,2.1,1.8,.00135),
    'stable':(.15,2.2,2.4,1.3,.0045)}
def hidden(b,data):
    w,s,z,t=decode(data)
    raw=bytes.fromhex(data['equalize'])
    gain=levels[[(raw[j//4]>>(2*(j%4)))&3 for j in range(len(w))]]
    w*=gain[:,None]
    x=menu(b.x,b.patch,np.asarray(data['columns'])).astype('f8')
    h=np.tanh(x@w+s)
    return h,h@z+t
def design(b,nets,alpha):
    l,a=hidden(b,nets[0]);r,z=hidden(b,nets[1])
    y=alpha*a+(1.-alpha)*z
    cues=augmented(b,y,a,z)
    return y,cues,np.column_stack([l,r,cues[:,:,1]])
def training(b,model,alpha):
    z,cues,x=design(b,model,alpha)
    yes=b.one[:,1]
    soft=b.weak[:,1]
    negative=b.d[:,1]>.0500001
    other=(b.d.min(1)<.032)&negative
    # Keep every real contact. Keep a deterministic subsample of hard
    # and ordinary negatives. Keep no provably ambiguous near misses.
    pos=np.arange(len(x))
    hard=(z[:,1]>-3.)|(other&(z[:,1]>-5.))
    h=hard&(pos%2==0)
    take=yes|(negative&(h|(pos%19==0)))
    mass=np.where(negative,np.where(hard,1.9,5.),1.)
    # Do not let the artificial repeated sensor positions dominate.
    mass*=b.importance
    col=[yes,soft,other,b.none,b.combo,mass]
    return np.column_stack([x[take]]+[a[take] for a in col])

def fit(raw,options):
    ratio,rival,empty,duo,l2=options
    y,soft,other,none,combo,m=raw[:,-6:].T
    # Strong snares are neither wrong hits nor quiet labels. Use
    # their likelihood only as a reduced-weight auxiliary objective.
    weights=m*(1.+(rival-1.)*other)*(1.+(empty-1.)*none)*(1.+(duo-1.)*combo)
    weights*=1.-(y-soft)*(1.-ratio)
    positive=weights@y
    weights*=1.+y*(.3*(weights.sum()-positive)/positive-1.)
    weights/=weights.sum()
    features=raw[:,:-6]
    center=np.average(features,axis=0,weights=weights)
    scale=np.sqrt(np.average((features-center)**2,axis=0,weights=weights)+.025)
    x=np.ascontiguousarray(np.column_stack([(features-center)/scale,np.ones(len(y))]))
    def cost(u):
        z=x@u
        value=weights@(np.logaddexp(0.,z)-y*z)
        grad=x.T@(weights*(expit(z)-y))
        grad[:-1]+=l2*u[:-1]
        return value+.5*l2*(u[:-1]@u[:-1]),grad
    res=minimize(cost,np.zeros(x.shape[1]),method='L-BFGS-B',jac=True,
         options={'maxiter':210,'gtol':1.e-7,'ftol':1.e-12})
    assert res.success,res.message
    w=res.x[:-1]/scale
    t=res.x[-1]-center@w
    step=np.float32(np.max(np.abs(w))/127.)
    q=np.round(w/float(step)).clip(-127,127).astype('i1')
    # Correct the encoded bias against the *training* feature population.
    bias=np.float32(t+center@(w-q.astype('f8')*float(step)))
    delta=x@res.x-(features@(q.astype('f8')*float(step))+float(bias))
    blob=q.tobytes()+np.asarray([step,bias],dtype='<f4').tobytes()
    return dict(raw=blob.hex(),loss=float(res.fun),count=len(y),positive=int((y==1).sum()),
            soft=int(soft.sum()),rmse=float(np.sqrt(weights@(delta*delta))))
def unpack(data):
    raw=bytes.fromhex(data['raw'])
    q=np.frombuffer(raw[:-8],'i1').astype('f8')
    step,bias=np.frombuffer(raw[-8:],'<f4').astype('f8')
    return q*step,bias

def train_all(root,cache,parents,recipes,dest):
    knowledge={}
    code=stamp(['horizon.py','conditional.py','special5.py','family.py','balance5.py','equalize.py','duet.py'])
    for name in parents:
        nets,alpha,origin,total=combine(root,catalog[name],weights[name],'smooth')
        assert total<=10000
        knowledge[name]=nets,alpha,origin,[]
    meta={}
    for key in train:
        panel=Session(root,cache,key,True)
        for nets,alpha,origin,runs in knowledge.values():
            runs.append(training(panel,nets,alpha))
        meta[key]=panel.digest()
        print(key,flush=True)
    for name,(nets,alpha,origin,runs) in knowledge.items():
        data=np.concatenate(runs)
        for tag in recipes:
            body=fit(data,registry[tag])
            assert len(bytes.fromhex(body['raw']))==sum(n['width'] for n in nets)+22
            row={**body,'config':registry[tag],'origin':origin,'code':code,'sources':meta,'data':sha(data.tobytes())}
            assert stamp(code)==code
            store(dest/(name+'-'+tag+'-special.json'),row)
            print(name,tag,'count',row['count'],'fit',row['loss'],'rmse',row['rmse'],flush=True)
if __name__=='__main__':
    root,cache=map(Path,sys.argv[1:3])
    train_all(root,cache,sys.argv[4:],sys.argv[3].split(','),root)
