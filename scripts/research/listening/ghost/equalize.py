"""Input equalization on a four-level scale prior to the 4-bit fit.
All additional scale codes are counted in the model. The same training
subset is used for conventional rounding and activation-aware rounding.
"""
from pathlib import Path
import numpy as np
import sys
from panels import read,store,sha,home,Session,base
from evidence import menu
from learn import stamp
from local import layers,quantized
from nibbles import quantize,decode

levels=np.array([.5,.8125,1.25,2.],dtype='f8')
def compress(x,m,amount=1.):
    (w,b,_),(z,t,_)=layers(m)
    center=x.mean(0)
    a=x-center
    cov=a.T@a/len(x)
    rms=np.sqrt((w*w).mean(1))
    std=np.sqrt(np.diag(cov)+.0025)
    # Large coefficient / low-variance inputs share precision with
    # low coefficient / high-variance inputs. Nonzero scale even when
    # every training observation in a channel is identical.
    magnitude=rms**.55/std**.45
    level=(magnitude/np.median(magnitude))**amount
    code=np.argmin(np.abs(np.log(level[:,None].clip(1.e-6)/levels)),1)
    gain=levels[code]
    q,s=quantize(w/gain[:,None],cov*gain[:,None]*gain[None,:])
    u=q*s.astype('f8')*gain[:,None]
    bias=(b+center@(w-u)).astype('<f4')
    assert m['activation']=='tanh'
    response=np.tanh(x@u+bias)
    target=np.tanh(x@w+b)@z+t
    x0,y0=response.mean(0),target.mean(0)
    v=response-x0
    coef=v.T@v
    ridge=.0015*len(x)
    z=np.linalg.solve(coef+ridge*np.eye(len(coef)),v.T@(target-y0)+ridge*z)
    t=y0-x0@z
    z,last=quantized(z,'i8')
    offset=t.astype('<f4')
    error=response@z+offset-target
    flat=q.ravel().astype('u1')&15
    packed=np.zeros((len(flat)+1)//2,'u1')
    packed[:]=flat[::2]
    packed[:len(flat)//2]|=flat[1::2]<<4
    row=np.zeros((len(code)+3)//4,'u1')
    for j in range(len(code)):row[j//4]|=int(code[j])<<(2*(j%4))
    body=packed.tobytes()+s.tobytes()+bias.tobytes()+last+offset.tobytes()
    return dict(columns=m['inputs'],width=len(b),weights=body.hex(),equalize=row.tobytes().hex(),
       error=np.sqrt(np.mean(error**2,axis=0)).tolist(),relative=np.sqrt(np.mean(error**2,axis=0)/np.var(target,axis=0)).tolist())

def logits(b,data):
    w,s,z,t=decode(data)
    if 'equalize' in data:
        raw=bytes.fromhex(data['equalize'])
        scale=levels[[(raw[i//4]>>(2*(i%4)))&3 for i in range(len(w))]]
        w*=scale[:,None]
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
    code=stamp(['nibbles.py','equalize.py','evidence.py','panels.py','../quiet/local.py'])
    for id,m in originals.items():
        data=compress(np.ascontiguousarray(x[:,np.searchsorted(union,m['inputs'])],dtype='f8'),m)
        origin=sha((root/(id+'-model.json')).read_bytes())
        row=dict(**data,main=id,method=quant,origin=origin,sources=sources,code=code)
        path=dest/(id+'-'+quant+'.json')
        store(path,row)
        print(id,(len(row['weights'])+len(row['equalize']))//2,'relative errors',*np.round(row['relative'],4),flush=True)
if __name__=='__main__':
    root,cache=map(Path,sys.argv[1:3])
    fit(root,cache,sys.argv[4:],'smooth',root)
