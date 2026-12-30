"""Calibrate voice evidence without any vocal, speech or confuser labels
from the isolated bank. Use ONLY the synthetic validation fold 601..616
for fitting, report diagnostics on the later 617..632 validation fold.
Test whether independent line-level estimates can veto false positives.
No singer identity. No score, pitch, note or genre input."""
from pathlib import Path
import numpy as np
import sys
import timbre_eval as te

def matrix(path,forecast,policy):
    data,meta=te.inputs(path,forecast)
    if meta['split']!='validation':raise ValueError('Validation only')
    pred=te.open_seal(policy)
    if pred['mode']!='dev' or pred['meta'][0]['checkpoint']!=meta['checkpoint']:raise ValueError('Policy provenance')
    settings=pred['calibration']
    x=data['mix']
    lines=data['lines']
    info=te.open_seal(path/'input.json')
    tracking=te.area(path/'input.bin',info['data']['sha'],np.int8).reshape(len(x),x.shape[1],184)[:,:,72::32]>0
    line=te.apply(lines[...,5],settings[13]['ab'])
    valid=te.apply(lines[...,8],settings[16]['ab'])
    support=np.sort(line*tracking*np.sqrt(valid/255.),axis=-1)
    mix=te.apply(x[...,5],settings[5]['ab'])
    speech=te.apply(x[...,6],settings[6]['ab'])
    overlap=np.maximum.reduce([te.apply(x[...,i],settings[i]['ab']) for i in [1,2,3,4]])
    u=np.stack([mix,support[...,3],support[...,2],overlap,speech],axis=-1)/255.
    u=np.concatenate([u,((tracking.sum(-1)==0)*1.)[...,None]],axis=-1)
    return u,data['actual'][...,5],data['fold'],meta,settings[5]

def fit(x,y):
    # Regularized logistic recalibration. Varying the threshold alone
    # cannot change ranking. A wider feature set must justify its cost.
    u=np.column_stack([np.ones(len(x)),x])
    labels=y.reshape(-1)
    coef=np.zeros(u.shape[1])
    for _ in range(20):
        p=1/(1+np.exp(-u@coef))
        grad=u.T@(p-labels)+8*coef
        hessian=u.T@(u*(p*(1-p))[:,None])+8*np.eye(len(coef))
        step=np.linalg.solve(hessian,grad)
        coef-=np.clip(step,-3,3)
        if abs(step).max()<1e-5:break
    return np.round(coef,5)

def score(u,w):
    logits=np.clip(w[0]+u@w[1:],-12,12)
    return np.floor(.5+255/(1+np.exp(-logits))).astype(np.uint8)

def main(root,dest,*pairs):
    result={}
    for pair in pairs:
        policy,*prefix=pair.split(':')
        a,b,c=(matrix(root/('timbre-'+k+'-validation'),root/p,root/(policy+'-score.json'))for k,p in zip('ABC',prefix))
        meta=[d[3] for d in (a,b,c)]
        rows={}
        for name,indices in [('direct',None),('line',[0,1,2,5]),('dispute',[0,1,2,3,4,5])]:
            u,y,fold=a[:3]
            take=(fold<=616)
            if indices is not None:
                x=u[...,indices]
                w=fit(x[take].reshape(-1,len(indices)),y[take])
                op,high=te.cutoff(score(x[take],w),y[take])
            else:w=None;op=a[4]['op'];high=a[4]['high']
            buf=[];lab=[]
            for x,y,fold,_meta,_policy in (a,b,c):
                val=fold>616
                p=score(x[val][...,indices],w) if w is not None else np.rint(255*x[val][...,0]).astype(np.uint8)
                buf.append(p);lab.append(y[val])
            def summarize(ids,cut):
                return te.metric(te.hist(np.concatenate([buf[j] for j in ids]),np.concatenate([lab[j] for j in ids])),cut)
            z=rows[name]={'coeff':None if w is None else w.tolist(),'indices':indices,'op':op,'high':high,
             'synthetic':summarize([0],op),'samples':summarize([1,2],op),'all':summarize([0,1,2],op),'strict':summarize([0,1,2],high)}
            print(policy,name,op,high,*[round(x,4)for x in (
              z['synthetic']['f1'],z['all']['f1'],z['samples']['falsePositive'],z['all']['averagePrecision'],z['all']['ece'])],flush=True)
        result[policy]=dict(provenance=meta,rows=rows)
    te.store(dest,{'code':te.sha(Path(__file__).read_bytes()),'results':result})

if __name__=='__main__':main(Path(sys.argv[1]),Path(sys.argv[2]),*sys.argv[3:])
