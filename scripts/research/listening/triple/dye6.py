"""Complementary colour changes rather than loudness in isolation.
Measure a fixed view, then the same conditional selection as screen6
with a wider pool. Only 24 indices enter either upper head.
"""
from pathlib import Path
import numpy as np
import sys,time
from collection6 import Panel,fit,home,read,sha,store,locked,mapped
from variants6 import standard,alternatives

def add_colour(root,cache,b):
    path=root/(b.name+'-colour.json')
    z=read(path)
    assert z['source']==b.source and z['count']==b.n and z['width']==64
    assert z['name']==b.name and z['fold']==('train' if b.training else 'validation')
    assert all(sha((home/key).read_bytes())==d for key,d in z['code'].items())
    motion=mapped(cache/(b.name+'.colour'),z['digest'],(b.n,64))
    b.digest['colour']=sha(path.read_bytes())
    b.z=np.column_stack([b.z[:,:192],motion]).astype('f4',copy=False)
    return b

def discover(root,bank):
    # Same tasks, source weights, conditioning and shape as the prior
    # linear screen. Only the set of available input columns differs.
    from screen6 import components
    a=read(root/'selected-features.json')
    assert a['lock']==locked and list(a['inputs'])==fit
    assert all(sha((home/q).read_bytes())==d for q,d in a['sources'].items())
    groups={}
    for b in bank:
        assert b.training
        for k,key,g in components(b):
            if k and g is not None:groups.setdefault((k,key),[]).append(g)
    def choose(key):
        view=a['info'][key]
        cols=view['columns'][:3 if key.startswith('tail') else 6]
        banks=[]
        for k,m,weight in view['tasks']:
            z=np.mean(groups[(k,m)],axis=0)
            z+=np.diag(np.maximum(.001,z.diagonal())*.045)
            banks.append((z,weight))
        given=list(cols)
        cols=[]
        while len(cols)<24:
            value=sum(w*z[-1,:-1]**2/np.maximum(z.diagonal()[:-1],1e-10) for z,w in banks)
            value[cols]=-np.inf
            j=given[len(cols)] if len(cols)<len(given) else int(np.argmax(value))
            assert j not in cols and np.isfinite(value[j])
            cols.append(j)
            for z,_ in banks:
                v=z[:,j].copy()
                z-=np.outer(v,v)/z[j,j]
        return cols
    return {k:choose(k) for k in ('tail_top','edge_top','normal_high','diff_top')}

def configurations(root,bank):
    sets=discover(root,bank)
    for name,fields in [('time',[0,1,2]),('shine',[3,4,5]),('lift',[1,6,7])]:
        sets[name]=[0,1,2,6,7,8]+[192+8*j+i for j in range(2,8) for i in fields]
    # The two versions differ only by a training regularizer, never
    # by additional exported parameters.
    for name,columns in sets.items():
        assert len(columns)==len(set(columns))==24 and max(columns)<256
        c=dict(standard,columns=columns,colour=True,featureCode=sha((home/'dye6.py').read_bytes()),
               screen=sha((root/'selected-features.json').read_bytes()),task=sha((home/'screen6.py').read_bytes()))
        yield 'dye_'+name,c
        yield 'fade_'+name,dict(c,**alternatives['subtle'])

def train(root,cache,out,names):
    from learn6 import run,data
    bank=data(root,cache)
    for b in bank:add_colour(root,cache,b)
    pool=dict(configurations(root,bank))
    for name in names:
        z=pool[name]
        print(name,z['columns'],flush=True)
        run(bank,z,out,name)

def evaluate_heads(root,cache,folder,mode,names):
    from scan6 import network,evaluate
    from measure6 import develop,ALL,CLEAN
    from rivals6 import support,interventions
    begin=time.monotonic()
    banks,allsets=develop(root,cache)
    for b in banks:add_colour(root,cache,b)
    sources={k:sha((home/k).read_bytes()) for k in ['collection6.py','measure6.py','scan6.py','learn6.py',
             'rivals6.py','screen6.py','dye6.py','colour-cache.mjs','colour.ts']}
    proof=sha((root/'prior-dev-results.json').read_bytes())
    style,groups=mode.split('-')
    for name in names:
        modelpath=root/(name+'-head.json')
        net=read(modelpath)
        assert net['config']['featureCode']==sources['dye6.py']
        assert net['config']['task']==sources['screen6.py']
        assert net['config']['outputs']==[1,2] and net['config']['colour']
        q=[network(net,b) for b in banks]
        for group in groups:
            variant=int(group)
            candidates={}
            for j,k in enumerate(net['config']['outputs']):
                for each in allsets[k]:
                    for close in (0,1):
                        each.cands[:,4+close]=support(each.b,k,variant,close)[each.keep]
                t=evaluate(allsets[k],[u[:,j] for u in q],k,interventions(style,k))
                for op in t['operations']:
                    if op[4]:op[4]+=variant*np.sign(op[4])
                v=np.array(t['points'])[:,0]
                print(name,k,variant,t['passCounts'][-1][-1],t['distinct'],t['eligible'],'triples',v[:,10:,ALL].sum(1).max(),
                    'true',v[:,10:,CLEAN].sum(1).max(),round(time.monotonic()-begin,2),flush=True)
                candidates[str(k)]=t
            fold=style+'-'+group
            doc=dict(name=name,verify=proof,lock=locked,grid=fold,model=sha(modelpath.read_bytes()),code=sources,
                   candidates=candidates)
            store(folder/(name+'-'+fold+'.json'),doc)

if __name__=='__main__':
    args=list(map(Path,sys.argv[1:4]))
    if sys.argv[4]=='--fit':train(*args,sys.argv[5:])
    else:evaluate_heads(*args,sys.argv[4],sys.argv[5:])
