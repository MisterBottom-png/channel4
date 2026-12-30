"""Only training proposals are used to calibrate the four-bit first layer.
Uniform symmetric scales are chosen per output; the final matrix stays
INT8. Evaluate low-bit predictions before considering any export."""
from pathlib import Path
import numpy as np
from scipy.special import expit
from panels import read,store,sha,home,Session,base,validation
from evidence import menu
from learn import stamp
from local import layers,quantized
import sys

def quantize(w,sigma,iterations=14):
    # Penalize preactivation error under the empirical, centred acoustic
    # covariance. Coordinate descent on a bounded integer lattice. The
    # small diagonal term prevents fitting a near-collinear channel.
    cov=sigma.copy()
    cov.flat[::len(cov)+1]+=.008*cov.trace()/len(cov)+1e-10
    size=w.shape[1]
    result=np.zeros_like(w,dtype='i1')
    scales=np.ones(size)
    best=np.full(size,np.inf)
    order=np.argsort(np.diag(cov))[::-1]
    for f in (.64,.81,.94,1.05):
        scale=f*np.abs(w).max(0).clip(1e-9)/7.
        code=np.rint(w/scale).clip(-8,7)
        for turn in range(iterations+1):
            # Optimal next integer minimizes the quadratic with all
            # other coefficients and the current scale held constant.
            grad=cov@(w/scale-code)
            for i in order if turn%2==0 else order[::-1]:
                nxt=np.rint(code[i]+grad[i]/cov[i,i]).clip(-8,7)
                move=nxt-code[i]
                grad-=cov[:,i,None]*move
                code[i]=nxt
            t=cov@code
            scale=(t*w).sum(0)/(t*code).sum(0).clip(1e-10)
            error=code*scale-w
            loss=(error*(cov@error)).sum(0)
            inside=loss<best
            best[inside]=loss[inside]
            result[:,inside]=code[:,inside]
            scales[inside]=scale[inside]
    return result,scales.astype('<f4')

def compress(x,m,quant='aware'):
    (w,b,_),(z,t,_)=layers(m)
    center=x.mean(0)
    a=x-center
    cov=a.T@a/len(x)
    if quant=='aware':q,s=quantize(w,cov)
    else:
        s=(np.abs(w).max(0)/7.).astype('<f4')
        q=np.rint(w/s).clip(-8,7).astype('i1')
    u=q*s.astype('f8')
    bias=(b+center@(w-u)).astype('<f4')
    assert m['activation']=='tanh'
    response=np.tanh(x@u+bias)
    target=np.tanh(x@w+b)@z+t
    if quant=='aware':
        # Refit the readout against the *fixed full-precision network
        # response*. No labels, selection or data from other folds.
        x0,y0=response.mean(0),target.mean(0)
        v=response-x0
        coef=v.T@v
        ridge=.0015*len(x)
        z=np.linalg.solve(coef+ridge*np.eye(len(coef)),v.T@(target-y0)+ridge*z)
        t=y0-x0@z
    z,last=quantized(z,'i8')
    offset=t.astype('<f4')
    error=response@z+offset-target
    # Low nibble first, two signed coefficients per byte, pad final.
    flat=q.ravel().astype('u1')&15
    packed=np.zeros((len(flat)+1)//2,'u1')
    packed[:]=flat[::2]
    packed[:len(flat)//2]|=flat[1::2]<<4
    body=packed.tobytes()+s.tobytes()+bias.tobytes()+last+offset.tobytes()
    return dict(columns=m['inputs'],width=len(b),weights=body.hex(),
       error=np.sqrt(np.mean(error**2,axis=0)).tolist(),relative=np.sqrt(np.mean(error**2,axis=0)/np.var(target,axis=0)).tolist())

def decode(data):
    raw=bytes.fromhex(data['weights'])
    h,m=data['width'],len(data['columns'])
    n=h*m
    pos=(n+1)//2
    state=np.frombuffer(raw,'u1',pos)
    q=np.stack([state&15,state>>4],1).ravel()[:n].astype('i1')
    q[q>7]-=16
    s,t=np.frombuffer(raw,'<f4',h*2,offset=pos).reshape(2,h)
    pos+=8*h
    w1=q.reshape(m,h)*s.astype('f8')
    z=np.frombuffer(raw,'i1',h*3,offset=pos).reshape(h,3)
    pos+=h*3
    a,b=np.frombuffer(raw,'<f4',6,offset=pos).reshape(2,3)
    assert len(raw)==pos+24
    return w1,t.astype('f8'),z*a.astype('f8'),b.astype('f8')

def logits(b,data):
    w,s,z,t=decode(data)
    x=menu(b.x,b.patch,np.asarray(data['columns'])).astype('f8')
    return np.tanh(x@w+s)@z+t

def fit(root,cache,models,quant,dest):
    originals={}
    for id in models:
        m=read(root/(id+'-model.json'))
        assert not any(k in m for k in ('atoms','main','shared'))
        assert len(m['hidden'])==1 and m['activation']=='tanh'
        originals[id]=m
    union=np.unique(np.concatenate([m['inputs'] for m in originals.values()]))
    x=[];sources={}
    for key in base+['density-train','stress-train','strings-train','wire-train','contrast-train']:
        b=Session(root,cache,key,True)
        take=np.linspace(0,len(b.x)-1,min(len(b.x),4750)).round().astype(int)
        x.append(menu(b.x[take],b.patch[take],union))
        sources[key]=b.digest()
    x=np.concatenate(x)
    code=stamp(['nibbles.py','evidence.py','panels.py','../quiet/local.py'])
    for id,m in originals.items():
        data=compress(np.ascontiguousarray(x[:,np.searchsorted(union,m['inputs'])],dtype='f8'),m,quant)
        origin=sha((root/(id+'-model.json')).read_bytes())
        row=dict(**data,main=id,method=quant,origin=origin,sources=sources,code=code)
        path=dest/(id+'-'+quant+'.json')
        store(path,row)
        print(id,len(row['weights'])//2,'relative errors',*np.round(row['relative'],4),flush=True)
if __name__=='__main__':
    root,cache=map(Path,sys.argv[1:3])
    fit(root,cache,sys.argv[4:],sys.argv[3],root)
