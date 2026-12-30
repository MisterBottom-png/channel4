"""Write raw predictions and digests before letting the judge see labels."""
from pathlib import Path
import numpy as np
import sys,os,time
from panels import read,store,sha,home,Session,validation,mapped,F
from local import infer,layers
from evidence import menu
from grid import setup,compare
from learn import stamp

def show(id,point,table,total):
    rows=table['results']
    for name in ['gate','both','weak','floor','balanced']:
        if name not in rows:continue
        row=rows[name]
        sets=list(row['sets'].values())
        f=lambda n:f'{100*n:.2f}'
        y,c,t,_,_=sets[2]['counts'][1]
        print(id,point,total,name,'|',*[f(x['macro']) for x in sets[:2]],f(sets[2]['micro']),
            f(t/max(1,c)),f(t/y),'|',row['ghost'],row['empty'],row['extra'],f(row['dense']),row['excess'],
            'mix',f(sets[6]['micro']),'other',*[sum(r[4] for r in sets[j]['counts']) for j in [2,3,4,5]],
            'wire',row['wire'],' '.join(f'{x:.3f}' for x in row['selected']),'v',round(row['score'],4),flush=True)
        if name in ('gate','floor','balanced'):break
def standard(b,m,precision):
    columns=np.array(m['inputs'])
    data=menu(b.x,b.patch,columns)
    return infer(data,{**m,'inputs':list(range(len(columns)))},precision)
def receipt(model):
    # SDG5 + depth/head metadata + 3x scale, intercept and threshold,
    # input bitmask + quantized weights, biases and per-unit multipliers.
    size=6+36+2+len(model['hidden'])+72
    for _,_,buf in layers(model):size+=len(buf)
    return size
def predict(root,cache,banks,id,precision='i8',mode='base'):
    path=root/(id+'-model.json')
    m=read(path)
    code=stamp(['panels.py','evidence.py','study5.py','../quiet/local.py'])
    if mode=='base':
        action=standard;binary=receipt(m)
    else:
        from variants import run_variant
        action,binary,other=run_variant(root,m,mode)
        code.update(other)
    meta=dict(model=sha(path.read_bytes()),code=code,precision=precision,mode=mode,binary=binary,raw={})
    offset=0
    file=cache/(id+'-'+precision+'.raw')
    with file.open('xb') as f:
        for b in banks:
            p=action(b,m,precision)
            assert p.shape==(len(b.x),3) and np.isfinite(p).all()
            payload=p.astype('<f8').tobytes()
            assert f.write(payload)==len(payload)
            meta['raw'][b.name]=dict(source=b.source,patch=b.patchkey,offset=offset,length=len(p),digest=sha(payload))
            offset+=len(p)
    meta['digest']=sha(file.read_bytes())
    store(root/(id+'-'+precision+'-observed.json'),meta)
    print(id,'sealed',meta['digest'],offset,flush=True)
def grade(root,cache,banks,id,precision='i8',scope='natural',levels=75):
    src=root/(id+'-'+precision+'-observed.json')
    meta=read(src)
    raw=mapped(cache/(id+'-'+precision+'.raw'),meta['digest'],(-1,3),'<f8')
    binary=meta['binary']
    total=4*((binary+2)//3)+88
    scores=[]
    for b in banks:
        r=meta['raw'][b.name]
        assert r['source']==b.source and r['patch']==b.patchkey
        v=raw[r['offset']:r['offset']+r['length']]
        assert sha(v.tobytes())==r['digest']
        scores.append(v)
        if not hasattr(b,'args'):setup(b.annotate())
    table=compare(banks,scores,levels,scope=='platt')
    table.update(code=stamp(['study5.py','grid.py','../percussion/decision.py']),binary=binary,estimate=total,
        observed=sha(src.read_bytes()),targets={b.name:b.target for b in banks})
    path=root/(id+'-'+precision+'-'+scope+'-'+str(levels)+'.json')
    store(path,table)
    show(id,scope,table,total)

def run(root,cache,models,mode='base',scope='natural',levels=75,precision='i8'):
    banks=[Session(root,cache,k) for k in validation]
    for id in models:
        if not (root/(id+'-'+precision+'-observed.json')).exists():
            predict(root,cache,banks,id,precision,mode)
    for id in models:grade(root,cache,banks,id,precision,scope,levels)
if __name__=='__main__':
    os.umask(0o077)
    run(*map(Path,sys.argv[1:3]),sys.argv[7:],*sys.argv[3:5],int(sys.argv[5]),sys.argv[6])
