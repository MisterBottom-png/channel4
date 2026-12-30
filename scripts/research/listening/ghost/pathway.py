"""Prediction pass for the original 684-hit diagnostic, no trial truth.
Export raw class scores for every actual proposal. Same quantization,
same cutoffs, same physical clocks. The Node pass restores NMS and matches
each detector to its original saved output before opening the references.
"""
from pathlib import Path
from types import SimpleNamespace
import sys
import numpy as np
from scipy.special import expit
here=Path(__file__).parent
sys.path.insert(0,str(here.parent/'quiet'))
from local import read,store,sha,previous,infer
import grade,second,pressure,transport

routes={
    'frozen':('clone',None),
    'preview':('counterBody','wire-safe/counterBody-i8-naturalstrict'),
    'latest':('oneBest','wire-school/oneBest-i8-naturalstrict'),
    'context':('localBoost','wire-boost/localBoost-i8-platt'),
    'more':('pairs','wire-pair/pairs-i8-plattstrict'),
    'dense':('refineB','wire-pair/refineB-i8-plattstrict'),
    'cautious':('growBody','wire-adj/growBody-i8-growBodyAdj5')
}

def forecasts(root,cache,out,extra):
    name='stress-dev'
    meta=root/'features'/(name+'.json')
    m=read(meta)
    assert m['fold']=='validation' and m['name']==name and len(m['rows'])==240
    raw=(cache/(name+'.f32')).read_bytes()
    assert m['digest']==sha(raw)
    a=np.frombuffer(raw,dtype='<f4').reshape(-1,362)
    b=SimpleNamespace(times=a[:,0].astype('f8')/200,x=a[:,1:],
        bounds=[[v['offset'],v['offset']+v['n']] for v in m['rows']])
    manifest=dict(features=sha(meta.read_bytes()),clock=200,raw=m['digest'],models={},
        script=sha(Path(__file__).read_bytes()))
    for key,(parent,source) in routes.items():
        path=root/(parent+'-net.json')
        net=read(path)
        assert all(sha((here.parent/'quiet'/n).read_bytes())==d for n,d in net['code'].items())
        if key=='frozen':
            head,slopes,cuts=previous()
            assert grade.encode(net,'i8')[-4168:]==__import__('base64').b64decode(head['coefficients'])
            coeff=None
        else:
            group,id=source.split('/')
            row=read(root/(group+'.json'))['choices'][id]
            table,which=row['ref'].split('/')
            spec=read(root/(table+'.json'))['models'][which]
            assert which==id and spec['source']==sha(path.read_bytes())
            coeff=spec.get('parameters')
            cuts=np.array(row['cuts']);slopes=np.array(spec['curve'])
        matrix={}
        for precision in ('f32','f16','i8'):
            z=second.predict(b,net,precision) if 'skip' in net else infer(b.x,net,precision)
            if coeff:z=pressure.transform(b.x,z,*coeff)
            p=expit(z*slopes[:,0]+slopes[:,1])
            assert p.shape==(len(a),3) and np.isfinite(p).all()
            buf=p.astype('<f8').tobytes()
            dest=key+'-'+precision+'.f64'
            (extra/dest).open('xb').write(buf)
            matrix[precision]=[dest,sha(buf)]
        manifest['models'][key]=dict(source=source,digest=sha(path.read_bytes()),raw=matrix,
            cuts=cuts.tolist(),columns=len(net['inputs']),fixedFirstHead=('skip' in net))
        print(key,len(a),matrix['i8'][1],flush=True)
    store(out/'signals.json',manifest)

if __name__=='__main__':forecasts(*(Path(d) for d in sys.argv[1:]))
