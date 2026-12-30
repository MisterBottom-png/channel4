"""Event PR and calibration at fixed classifier settings in development.
Do not optimize the thresholds separately for the float encodings.
"""
from pathlib import Path
import numpy as np
from scipy.special import expit
from local import read,store,sha,here,previous,priorprob,infer
from decision import cells,reduce,reliability
import sys
import grade,transport,frontier

def curve(banks,p,cuts,reference=None):
    data=cells(banks,p,np.array([cuts]))
    grid,pr=frontier.pr(banks,p)
    results={}
    for b,values,sweep,table in zip(banks,p,pr,data):
        r=reduce(table[:,0,:],b)
        if reference:assert r['counts']==reference[b.name]['counts']
        r['reliability']=reliability(b.y,values)
        r['trajectory']=sweep.tolist()
        results[b.name]=r
    return dict(cuts=list(cuts),grid=grid[:,0].tolist(),sets=results,ok=True,score=0.)

def study(path,cache,output,choices):
    allsets=grade.load(path,cache)
    banks=allsets[:-1]
    ref,s,cuts=previous()
    inputs={t.name:[t.source,t.target] for t in allsets}
    record=dict(code={n:sha((here/n).read_bytes()) for n in ('grade.py','fixed.py',
        'frontier.py','local.py','transport.py','../percussion/decision.py')},inputs=inputs,models={})
    baseline=curve(banks,[priorprob(b) for b in banks],cuts,read(path/'audit.json')['sets'])
    baseline.update(bytes=ref['bytes'],curve=s.tolist())
    record['models']['reference']=baseline
    for name in choices:
        readings,net,spec,wire=transport.model(path,name)
        assert inputs==readings['inputs']
        assert 'skip' not in net and 'profile' not in net
        c=np.array(spec['curve'])
        cast=lambda v:expit(v*c[:,0]+c[:,1])
        ref=[cast(infer(b.x,net,'f32')) for b in banks]
        for kind in ('i8','f16','f32'):
            out,n,m=grade.pack(net,spec,kind)
            if kind=='i8':assert out==wire
            values=[cast(infer(b.x,net,kind)) for b in banks]
            error=np.abs(np.concatenate(values)-np.concatenate(ref))
            flips=int(np.sum((np.concatenate(values)>=spec['cuts'])!=(np.concatenate(ref)>=spec['cuts'])))
            item=curve(banks,values,spec['cuts'],spec['sets'] if kind=='i8' else None)
            item.update(encoding=kind,bytes=n,json=m,sha=out['digest'],curve=c.tolist(),
                source=spec['source'],reference=name,error={'mae':float(error.mean()),'max':float(error.max()),
                'flips':flips,'logits':int(error.size)})
            key=name+'/'+kind
            record['models'][key]=item
            grade.display(key,item)
    store(path/(output+'.json'),record)
if __name__=='__main__':study(Path(sys.argv[1]),Path(sys.argv[2]),sys.argv[3],sys.argv[4:])
