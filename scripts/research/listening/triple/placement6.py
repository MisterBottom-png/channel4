"""Re-score previously eligible corrections without displacing strong
peaks. Measure each setting on both clocks with no new training samples,
parameter search, matching code, or altered cutoffs. Protection never
changes a downward intervention. Zero mode must reproduce source tables.
"""
from pathlib import Path
import copy,sys
import numpy as np
from numba import njit
from collection6 import home,locked,sha,read,store,cuts
from measure6 import develop,cuts3,tests,HIT,CALL,NEG,WEAK,OVER,ALL,ABSENT,CLEAN
from choose6 import labels
from join6 import join,views
from rivals6 import support
from narrow6 import narrow
from scan6 import network,admissible
from pitch6 import add_pitch
from envelope6 import extend
from dye6 import add_colour
from protect6 import covered

@njit(cache=True)
def scored(info,center,vals,truth,gap,k0,count,n,cut,ops,logits,mask):
    # Subtract the rate first. Capping the residual at the upward
    # hinge does not touch the downward hinge (lo<=hi when both apply).
    r=np.empty((len(ops),10),dtype=np.int64)
    one=ops[:1].copy()
    for i,op in enumerate(ops):
        one[0]=op
        one[0,5]=0.
        for j in range(len(logits)):
            z=logits[j]-op[5]*vals[j,2]
            if op[1] and mask[j] and z>op[0]:z=op[0]
            vals[j,7]=z
        r[i]=tests(info,center,vals,truth,gap,k0,count,n,cut,one)[0]
    return r

def record(t,z,op,ident,context,mask,level):
    out=np.empty((len(op),10),dtype='i8')
    codes=ident
    for tag in np.unique(codes):
        use=codes==tag
        group=op[use].copy()
        group[:,4]-=tag*np.sign(group[:,4])
        assert np.all((group[:,1]==0)|(group[:,3]==0)|(group[:,2]<=group[:,0]))
        t.cands[:,4:6]=context[tag]
        out[use]=scored(t.info,t.center,t.cands,t.truth,t.gap,t.k0,t.count,t.max,
                          level,group,z,mask)
    assert np.array_equal(t.expected,out[0]) or level!=cuts[t.k]
    return out

def strict(v):
    ref=v[:1]
    good=np.ones(len(v),bool)
    for col in (HIT,WEAK,OVER,ALL,CLEAN):
        good&=(v[:,:,col]>=ref[:,:,col]).all(1)
    for col in (NEG,ABSENT):
        good&=(v[:,:,col]<=ref[:,:,col]).all(1)
    active=v[:,:,CALL]-v[:,:,NEG]-v[:,:,HIT]
    good&=(active<=active[:1]).all(1)
    return good

def evaluate(wide,tight,k,ops,logits,masks,context):
    tags=np.floor(np.abs(ops[:,4])).astype('i8')
    def panels(sets,indices,cut):
        return np.stack([record(t,z,ops[indices],tags[indices],v,m,cut)
                 for t,z,m,v in zip(sets,logits,masks,context,strict=True)],1)
    wide0=panels(wide,np.arange(len(ops)),cuts[k])
    good=strict(wide0)
    for i,t in enumerate(wide):good&=admissible(wide0[:,i],t.expected,k,i)
    first=np.flatnonzero(good)
    tight0=panels(tight,first,cuts[k])
    yes=strict(tight0)
    keep=first[yes]
    levels=np.stack([wide0[keep],*[panels(wide,keep,cuts3(k)[j]) for j in (0,2)]],1)
    x=tight0[yes]
    if k==1:
        safe=(levels[:,:,6,WEAK]>=69).all(1)
        keep=keep[safe];levels=levels[safe];x=x[safe]
    assert len(keep) and keep[0]==0
    return dict(eligible=len(keep),before=len(ops),checked=len(first),indices=keep.tolist(),
            operations=ops[keep].tolist(),points=levels.tolist(),strict=x.tolist())

def test(root,cache,folder,names,modes):
    banks,wide=develop(root,cache)
    tight=[[copy.copy(t) for t in classes] for classes in wide]
    for family in tight:
        for t in family:
            t.cands=t.cands.copy()
            t.truth=t.truth.copy()
    narrow(tight,read(root/'prior-dev-results.json')['sets'])
    print('Both base clocks verified',flush=True)
    rivals={}
    masks={}
    for name in names:
        key,source=name.split('/') if '/' in name else [name,'coarse']
        a=labels(root,root,[name],'coarse')[name]
        original=read(root/(key+'-'+source+'.json'))
        net=read(root/(key+'-head.json'))
        config=net['config']
        for b in banks:
            b.z=b.z[:,:192]
            if config.get('lowPitch'):add_pitch(root,cache,b)
            elif config.get('colour'):add_colour(root,cache,b)
            elif max(config['columns'])>=192:extend(b,b.x)
        y=[network(net,b) for b in banks]
        for mode in modes:
            candidates={}
            for j,k in enumerate(config['outputs']):
                c=a['classes'][k]
                z=[q[t.keep,j] for q,t in zip(y,wide[k])]
                if (k,mode) not in masks:
                    masks[k,mode]=[covered(t.b,k,mode)[t.keep] for t in wide[k]]
                tags=np.unique(np.floor(np.abs(c['tags'][:,4])).astype('i8'))
                for tag in tags:
                    if (k,tag) not in rivals:
                        rivals[k,tag]=[np.column_stack([support(t.b,k,tag,h)[t.keep] for h in (0,1)]) for t in wide[k]]
                context=[{tag:rivals[k,tag][i] for tag in tags} for i in range(len(banks))]
                r=evaluate(wide[k],tight[k],k,c['tags'],z,masks[k,mode],context)
                print(name,mode,k,r['before'],r['checked'],r['eligible'],flush=True)
                if mode==0:
                    old=read(root/(key+'-strict.json'))['candidates'][str(k)]
                    for field in ('operations','points','indices','strict'):
                        assert r[field]==old[field],(name,k,field)
                candidates[str(k)]=r
            if mode==0:continue
            code={**original['code'],**{k:sha((home/k).read_bytes()) for k in [
                'narrow6.py','join6.py','choose6.py','rivals6.py','pitch6.py','envelope6.py','dye6.py',
                'placement6.py','protect6.py','preserve.ts']}}
            label='hold'+str(mode)
            store(folder/(key+'-'+label+'.json'),dict(lock=locked,model=a['model'],verify=original['verify'],
                name=key,grid=label,input=a['source'],table=source,candidates=candidates,code=code))

def select(root,folder,dest,mode,which,models):
    assert mode in (1,2) and which in ('all','upper')
    label='hold'+str(mode)
    data=labels(root,folder,models,label)
    # Both upper classes use the same head and timing. For the upper-only
    # test take the low operating points unchanged from the earlier bank.
    for name,d in data.items():
        low=0 in d['classes']
        value=name.split('/')[1] if '/' in name else label
        assert value==('strict' if low and which=='upper' else label)
    tables=join(data)
    for report in tables.values():
        for key in views:
            report[key].update(timing=mode,upperOnly=which=='upper')
    chosen={k:max((r[k] for r in tables.values()),key=lambda r:r['rank']) for k in views}
    print('winner',chosen['allOverlaps'])
    store(dest,dict(lock=locked,algorithm=sha((home/'choose6.py').read_bytes()),executor=sha((home/'join6.py').read_bytes()),
         placement=sha((home/'placement6.py').read_bytes()),mode=label,
         sources={k:v['source'] for k,v in data.items()},reports=tables,chosen=chosen))

if __name__=='__main__':
    a=sys.argv[1]
    if a=='table':test(*map(Path,sys.argv[2:5]),sys.argv[6:],[int(s) for s in sys.argv[5]])
    elif a=='select':select(*map(Path,sys.argv[2:5]),int(sys.argv[5]),sys.argv[6],sys.argv[7:])
    else:raise ValueError(a)
