"""Dev-only audit of central matched timestamps in all admissible tables.
Same-class tails have disjoint windows from the central additions. Check
that precondition, both clock tables and every missing-hit comparison.
The general JS matcher remains authoritative for every final export.
"""
from pathlib import Path
import numpy as np
from numba import njit
import sys
from io import BytesIO
from collection6 import Panel,home,cuts,dev,locked,sha,read,store
from measure6 import ALL,ABSENT,CLEAN
from scan6 import network
from rivals6 import support
from pitch6 import add_pitch
from envelope6 import extend
from dye6 import add_colour
from protect6 import covered

grids=('strict','hold1','hold2')
sources=['slots6.py','collection6.py','scan6.py','measure6.py','rivals6.py','narrow6.py',
         'placement6.py','protect6.py','pitch6.py','dye6.py','envelope6.py']
def stamp():return {s:sha((home/s).read_bytes()) for s in sources}

@njit(cache=True)
def seek(begin,end,center,times,confidence,odds,strength,context,protected,logits,op,cut,gap):
    high,up,low,down,gate,rate,both=op
    threshold=abs(gate)
    code=int(threshold) if threshold>1. else 0
    threshold-=code
    variant=code*2+int(gate>=0)
    stamp=-1.;score=-1.
    error=10.;nearest=0
    for row in range(begin,end):
        l=odds[row];p=confidence[row]
        residual=logits[row]-rate*l
        ok=context[variant,row]>=threshold
        change=0.
        if up and residual>high and ok and not protected[row]:
            change=min(5.5,up*(residual-high))
        elif down and residual<low and (not both or ok):
            change=max(-5.5,down*(residual-low))
        if change!=0:p=1./(1.+np.exp(-(l+change)))
        if p<cut:continue
        value=p+strength[row]*.2
        t=times[row]
        if stamp>=0:
            if t-stamp<gap:
                if value<=score:continue
            elif abs(stamp-center)<=error:
                error=abs(stamp-center);nearest=1+int(round(200*stamp))
        stamp=t;score=value
    if stamp>=0 and abs(stamp-center)<=error:
        error=abs(stamp-center);nearest=1+int(round(200*stamp))
    return error,nearest

@njit(cache=True)
def group(times,bounds,centers,p,s,ctx,mask,logits,ops,cut,gap,denied):
    l=np.minimum(14.,np.maximum(-14.,np.log((p+1e-8)/(1-p+1e-8))))
    z=np.zeros((len(ops),2,len(centers)),np.int16)
    ghosts=np.zeros((len(ops),2),np.int64)
    for i,op in enumerate(ops):
        for j,c in enumerate(centers):
            t=8*j
            x,frame=seek(bounds[t+7,0],bounds[t+7,1],c,times,p,l,s,ctx,mask,logits,op,cut,gap)
            y,_=seek(bounds[t+denied,0],bounds[t+denied,1],c,times,p,l,s,ctx,mask,logits,op,cut,gap)
            for d,tol in enumerate((.0500001,.0250001)):
                if y<=tol:ghosts[i,d]+=1
                # Sign indicates a firing on the otherwise identical
                # removal. Zero means no match on the complete mixture.
                if x<=tol:z[i,d,j]=-frame if y<=tol else frame
    return z,ghosts

def origin(b,k):
    denied=7^(1<<k)
    centers=[]
    assert not b.training and b.name in dev[-2:]
    for i in range(0,len(b.rows),8):
        add,remove=b.rows[i+7],b.rows[i+denied]
        assert add['mask']==7 and remove['mask']==denied and add['added']==remove['added']
        c=add['added'][k]['time']
        assert [x for x in add['truth'] if x[0]==k and abs(x[1]-c)<=.100001]==[[k,c]]
        assert all(abs(t-c)>.100001 for a,t in remove['truth'] if a==k)
        centers.append(c)
    return np.array(centers)

def info(b,k):
    return (b.times,b.bounds,origin(b,k),b.p[:,k],b.strength[:,k],
        np.stack([support(b,k,i,j) for i in range(7) for j in (0,1)]))

def render(root,cache,names,tag):
    keys=dev[-2:]
    banks=[Panel(root,cache,key).annotate() for key in keys]
    sync=np.array([v['sync']==0 for b in banks for v in b.rows[7::8]])
    assert len(sync)==384 and sync.sum()==136
    contexts=[[info(b,k) for k in range(3)] for b in banks]
    masks=[[[covered(b,k,i) for i in range(3)] for k in range(3)] for b in banks]
    output={'sync':sync}
    proof=sha((root/'prior-dev-results.json').read_bytes())
    match={}
    table={}
    for arg in names:
        name,_,extension=arg.partition('/')
        assert extension in ('','early')
        path=root/(name+'-head.json')
        net=read(path)
        config=net['config']
        for b in banks:
            b.z=b.z[:,:192]
            if config.get('lowPitch'):add_pitch(root,cache,b)
            elif config.get('colour'):add_colour(root,cache,b)
            elif max(config['columns'])>=192:extend(b,b.x)
        y=[network(net,b) for b in banks]
        choices=[(2,'early')] if extension else enumerate(grids)
        for mode,grid in choices:
            tablepath=root/(name+'-'+grid+'.json')
            q=read(tablepath)
            assert q['lock']==locked and q['verify']==proof and q['model']==sha(path.read_bytes())
            assert all(sha((home/f).read_bytes())==d for f,d in q['code'].items())
            label=name+'/'+grid
            table[label]=sha(tablepath.read_bytes())
            for j,k in enumerate(config['outputs']):
                candidates=q['candidates'][str(k)]
                ops=np.array(candidates['operations'],dtype=np.float64)
                values=[]
                for i in (0,1):
                    z,empty=group(*contexts[i][k],masks[i][k][mode],y[i][:,j],ops,cuts[k],
                                     (.070,.040,.026)[k],7^(1<<k))
                    for d,expected in enumerate((np.asarray(candidates['points'])[:,0,i+10],np.asarray(candidates['strict'])[:,i+10])):
                        v=np.column_stack(((z[:,d]!=0).sum(1),empty[:,d],(z[:,d]>0).sum(1)))
                        assert np.array_equal(v,expected[:,[ALL,ABSENT,CLEAN]]),(name,grid,k,i,d)
                    values.append(z)
                clock=np.concatenate(values,2)
                assert np.array_equal(clock[0],match.setdefault(k,clock[0]))
                output[label+'/'+str(k)]=clock
        print(name,'both clock counts verified on',len(banks),'kits',flush=True)
    data=BytesIO()
    np.savez_compressed(data,**output)
    raw=data.getvalue()
    (cache/(tag+'.npz')).open('xb').write(raw)
    store(root/(tag+'.json'),dict(lock=locked,source=proof,code=stamp(),table=table,digest=sha(raw)))

def recover(root,cache,names):
    proof=sha((root/'prior-dev-results.json').read_bytes())
    seals={};slots={};sync=None;tables={}
    for tag in names:
        p=root/(tag+'.json')
        book=read(p)
        assert book['lock']==locked and book['source']==proof and book['code']==stamp()
        buf=(cache/(tag+'.npz')).read_bytes()
        assert sha(buf)==book['digest']
        for key,d in book['table'].items():
            assert key not in tables
            tables[key]=d
        with np.load(BytesIO(buf),allow_pickle=False) as archive:
            for k in archive.files:
                if k=='sync':
                    if sync is None:sync=archive[k]
                    else:assert np.array_equal(archive[k],sync)
                else:
                    assert k not in slots
                    slots[k]=archive[k]
        seals[tag]=sha(p.read_bytes())
    return sync,tables,slots,seals
if __name__=='__main__':render(*map(Path,sys.argv[1:3]),sys.argv[4:],sys.argv[3])
