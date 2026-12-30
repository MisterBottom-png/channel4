"""One residual network at a time, before the original class decisions.
Quantization is complete before selecting a setting. Do not select any
later point on a reserve or change the prior thresholds by class.
"""
import numpy as np
from pathlib import Path
import sys
from panels import read,store,sha,home,Session,validation
from renewal import family,state,C
from margin import probe
from prefix5 import encode
from learn import stamp

def decoding(raw,n):
    out=[]
    cursor=0
    for i,j in [(C,n),(n,3)]:
        w=np.frombuffer(raw,'i1',i*j,offset=cursor).astype('f8').reshape(i,j)
        cursor+=i*j
        k,t=np.frombuffer(raw,'<f4',j*2,offset=cursor).astype('f8').reshape(2,j)
        assert np.all(k>0) and np.isfinite(t).all()
        cursor+=j*8
        out.extend((w*k,t))
    assert cursor==len(raw)
    return out

# These are the exact masks used by the training procedure. A random
# initial coefficient on a constant zero feature must see a zero at test
# time too. Store the mask index explicitly in the serialized object.
masks=['full','raw','local','without','constant','separate']
def inputs(m,x):
    tag=m['config']['cues']
    if tag=='full':return x
    v=x.copy()
    if tag=='raw':v[:,:52]=0.
    if tag=='local':v[:,61:]=0.
    if tag=='without':v[:,:40]=0.
    if tag=='constant':v[:,73:]=0.
    if tag=='separate':v[:,52:61]=0.
    assert tag in masks
    return v
def delta(m,x,target,precision='int'):
    n=m['config']['width']
    if precision=='int':
        w,b,z,t=decoding(bytes.fromhex(m['raw']),n)
    else:
        wf=np.array(m['theta'],'f8')
        w=wf[:C*n].reshape(C,n)
        b=wf[C*n:C*n+n]
        z=wf[-3*n-3:-3].reshape(n,3)
        t=wf[-3:]
    pred=np.tanh(inputs(m,x).astype('f8')@w+b)@z+t
    return np.clip(pred+(m['config']['skip']-1.)*target,-4.,4.)

def adjust(st,m):
    z,cues,t,x=st
    return z,np.concatenate([cues,delta(m,x,t)[:,None,:]],axis=1)
def addon(m,cols):
    assert cols.shape==(3,19)
    return bytes([masks.index(m['config']['cues'])])+bytes.fromhex(m['raw'])+np.asarray([m['config']['skip'],*cols[:,18]],'<f4').tobytes()

def profiles(basic):
    amounts=[0.,.125,.25,.5,.75,1.,1.25]
    coeff=np.zeros((len(amounts),3,19))
    coeff[:,:,:18]=basic
    coeff[:,:,18]=np.array(amounts)[:,None]
    return coeff,[len(coeff)]*3

def run(root,cache,parents,recipes,tag):
    banks=[Session(root,cache,j) for j in validation]
    for parent in parents:
        models=family(root,parent)
        nets,a,head,rule,origin,src=models
        proof=stamp(['renew_probe.py','prefix5.py','renewal.py','renew-fit.py','joint5.py','special5.py'])
        data=[state(b,models) for b in banks]
        for kind in recipes:
            key=parent+'-'+kind+'-renew'
            path=root/(key+'.json')
            m=read(path)
            assert m['source']==sha((root/(parent+'-residual.json')).read_bytes())
            assert stamp(m['code'])==m['code']
            coeff,width=profiles(rule)
            estimated=6+sum(len(encode(n)) for n in nets)+12+46+36+len(bytes.fromhex(head['raw']))+len(addon(m,coeff[0]))
            cost=88+4*((estimated+2)//3)
            assert cost<=10000
            provenance={**origin,'renew':key,'renewal':sha(path.read_bytes()),'original':src,'residualCode':proof}
            states=[adjust(st,m) for st in data]
            assert stamp(proof)==proof
            probe(root,banks,states,coeff,width,tag,parent.split('-')[1]+'_'+kind,provenance,cost)
if __name__=='__main__':run(*map(Path,sys.argv[1:3]),sys.argv[5:],sys.argv[4].split(','),sys.argv[3])
