"""Development-only hypothesis test for low-bit pairs.
The uncompressed arithmetic mean is a research ceiling, not an export.
Only physical encodings below the size cap may enter a final comparison.
"""
from pathlib import Path
import numpy as np
from scipy.special import expit
import sys
from panels import read,store,sha,home,Session,validation,mapped
from grid import setup,at,ghosts,cube
from decision import cells
from learn import stamp
from family import tie,params,general,strike
from study5 import show

# Contrasting error sources: temporal vs spectral, diverse vs narrow
# training, and contact-weighted vs rate-constrained. No evaluation split.
pairs={
 'blendA':('singleSource','widerAir'),
 'blendB':('singleSource','renewed'),
 'blendC':('renewed','widerAir'),
 'blendD':('widerAir','fullNoise'),
 'blendE':('singleSource','fullNoise'),
 'blendF':('fullNoise','highBands'),
 'blendG':('widerNoise','widerAir'),
 'blendH':('widerFocal','singleSource'),
 'blendI':('highBands','multiple'),
 'blendJ':('pairedRate','singleSource'),
 'blendK':('widerMix','highBands'),
 'blendL':('genuine','singleSource'),
 'blendM':('column','renewed'),
 'blendN':('bottle','singleSource'),
 'blendO':('energyTilt','widerAir')
}

def get(root,cache,banks,key):
    src=root/(key+'-i8-observed.json')
    s=read(src)
    raw=mapped(cache/(key+'-i8.raw'),s['digest'],(-1,3),'<f8')
    data=[]
    for b in banks:
        r=s['raw'][b.name]
        assert r['source']==b.source and r['patch']==b.patchkey
        z=raw[r['offset']:r['offset']+r['length']]
        assert sha(z.tobytes())==r['digest']
        data.append(z)
    return data,sha(src.read_bytes())

def search(banks,choices,table,gh,wh,cuts,progress):
    data=np.concatenate(table,axis=2).astype('i4')
    hits=np.concatenate(gh);hp=np.concatenate(wh)
    p=np.repeat(choices,len(cuts),axis=0)
    t=np.tile(cuts,(len(choices),1))
    # A safe one-coordinate elimination. No eliminated threshold can
    # satisfy the preregistered classical, timbral and noise floors.
    f=2*data[:2,:,:,2]/np.maximum(1,data[:2,:,:,0]+data[:2,:,:,1])
    select=[]
    for k in range(3):
        others=[j for j in range(3) if j!=k]
        top=f[:,others].max(2).sum(1)
        keep=(f[0,k]+top[0]>=3*.93-1e-8)&(f[1,k]+top[1]>=3*.90-1e-8)
        keep&=(data[0,k,:,4]<=1)&(data[1,k,:,4]==0)&(data[2,k,:,4]<=20)&(data[3,k,:,4]<=44)
        keep&=(data[4,k,:,4]<=3)&(data[5,k,:,4]<=124)
        if k==1:
            y,b,a,_,_=data[2,k].T
            keep&=(a>=.75*y)&(a>=.7938*b)
        select.append(np.flatnonzero(keep))
    if not all(map(len,select)):
        print(progress,'no admissible coordinate',list(map(len,select)),flush=True)
        return {'results':{}}
    n=max(map(len,select))
    ids=np.stack([np.pad(u,(0,n-len(u)),mode='edge') for u in select])
    sub=np.stack([data[:,k,ids[k]] for k in range(3)],axis=1)
    ok,values,choices0,metrics=cube(sub[:7],hits[ids[1]])
    results={}
    for k,mode in enumerate(['gate','maximum','dense','both','weak','floor']):
        if ok[k]==0:continue
        ix=ids[np.arange(3),choices0[k]]
        m=metrics[k]
        results[mode]=dict(value=float(values[k]),ghost=int(m[0]),
            empty=int(m[1]),extra=int(m[2]),dense=float(m[3]),excess=int(m[4]),quality=float(m[5]),score=float(m[6]),
            selected=t[ix,np.arange(3)].tolist(),wire=int(hp[ix[1]]),sets=at(banks,data,ix),
            rule=p[ix,np.arange(3)].tolist(),choices=(ix//len(cuts)).tolist())
    if not results:print(progress,'no floors',flush=True)
    return dict(results=results,lengths=list(map(len,select)))

def operate(root,banks,projected,choices,tag,model,origin,count,estimate):
    source=root/(tag+'-'+model+'-observed.json')
    digest={}
    data=[]
    for b,z in zip(banks,projected,strict=True):
        keys=tie(b,z)
        logits=[z+np.einsum('ijk,kj->ik',keys,r) for r in choices]
        digest[b.name]=[sha(a.tobytes()) for a in logits]
        data.append(logits)
    store(source,dict(models=origin,digest=digest,coefficients=choices.tolist(),steps=count,
        code=stamp(['conditional.py','ensemble.py','family.py'])))
    for b in banks:
        if not hasattr(b,'args'):setup(b.annotate())
    cuts=np.repeat(np.arange(1,count,dtype='f8')[:,None]/count,3,axis=1).astype('f4').astype('f8')
    table=[];gh=[];wh=[]
    for logits in zip(*data):
        probs=[expit(z) for z in logits]
        d=cells(banks,probs,cuts)
        table.append(d)
        gh.append(ghosts(banks[6],probs[6],cuts,d[6]))
        wh.append(ghosts(banks[-1],probs[-1],cuts,d[-1]))
    a=search(banks,choices,table,gh,wh,cuts,model)
    show(model,'search',a,estimate)
    a.update(prediction=sha(source.read_bytes()),targets={b.name:b.target for b in banks},estimate=estimate,
       code=stamp(['grid.py','study5.py','../percussion/decision.py']))
    store(root/(tag+'-'+model+'.json'),a)

def pilot(root,cache,models,tag,count):
    banks=[Session(root,cache,k) for k in validation]
    for key in models:
        inputs,proofs=zip(*(get(root,cache,banks,k) for k in pairs[key]))
        output=[(a+b)*.5 for a,b in zip(*inputs)]
        # Reference upper bound only. No binary has been written.
        operate(root,banks,output,params(general,strike),tag,key,dict(names=pairs[key],sources=proofs),count,0)
if __name__=='__main__':
    root,cache=map(Path,sys.argv[1:3])
    pilot(root,cache,sys.argv[5:],sys.argv[3],int(sys.argv[4]))
