"""One network with a fixed reference dictionary. In adaptive mode the
first pass supplies supports to a second application of the SAME weights.
No ground-truth by file. No extra detector or support labels in the wire.
"""
import numpy as np
from scipy.special import expit
from pathlib import Path
import sys
import learn
from panels import read,store,sha,home,Session,train,F,P
from evidence import menu,subset
from dictionary import features,load_matrix,L
from local import infer,layers
from width import foundation

def side_columns(version):
    if version=='cos':return np.arange(3)
    if version=='gain':return np.arange(6,12)
    if version=='fit':return np.arange(12)
    if version=='support':return np.arange(24)
    if version=='both':return np.r_[0:12,15:18,21:24]
    raise ValueError('Unknown template features')

def network(b,m,precision):
    columns=np.array(m['inputs'])
    th=F+16*13
    base=columns[columns<th]
    rest=columns[columns>=th]-th
    x=menu(b.x,b.patch,base)
    a=m['atoms']
    matrix=np.asarray(a['values'],dtype='f8')/255
    matrix/=np.sqrt((matrix**2).sum(1,keepdims=True)+1e-14)
    def pass1(p=None):
        v=features(b,matrix,p,a['timed'],a['confidence'],a['prior'])
        inputs=np.column_stack([x,v[:,rest]])
        return infer(inputs,{**m,'inputs':list(range(len(columns)))},precision)
    z=pass1()
    if a['confidence']<1:z=pass1(expit(z))
    return z

def run_variant(root,m,mode):
    if mode=='atoms':
        used=6+36+2+len(m['hidden'])+75+3*L+9+sum(len(v) for _,_,v in layers(m))
        return network,used,learn.stamp(['variants.py','dictionary.py'])
    if mode in ('layer','skip','local'):
        from reinforce import runtime
        return runtime(root,m,mode)
    raise ValueError(mode)

def train_one(root,cache,id,cfg,dest):
    code=learn.stamp(['panels.py','evidence.py','dictionary.py','variants.py','width.py','learn.py','../quiet/local.py'])
    d=dict(cfg)
    timed=d.pop('timed',True)
    prior=float(np.float32(d.pop('inertia',1.35)))
    support=float(np.float32(d.pop('support',1.)))
    channels=side_columns(d.pop('version','fit'))
    a=learn.merged(d)
    cols=subset(a['columns'])
    extra=np.r_[cols,F+16*13+channels]
    print(id,len(cols),len(extra),'features',flush=True)
    stats={}
    items=[]
    src=root/'atoms.json'
    matrix=load_matrix(src)
    for key in train:
        if not a[key.split('-')[0]]:continue
        b=Session(root,cache,key,True)
        x,*other=learn.prepare(b,a,cols)
        prob=other[2].astype('f8') if support<1 else None
        if prob is not None:assert a['distill'] or a['mining']
        v=features(b,matrix,prob,timed,support,prior)
        # Withhold the reference pool in a deterministic fraction of
        # training cases. The first pass has no song-local support.
        if prob is not None:
            fixed=features(b,matrix,None,timed)
            for i,(l,r) in enumerate(b.bounds):
                if i%2==0:v[l:r]=fixed[l:r]
        stats[key]=other[-1]
        items.append((np.column_stack([x,v[:,channels]]),*other))
        print(key,len(x),flush=True)
    data=learn.stack(items);del items,b
    m=learn.fit(data,a,extra)
    entry=dict(values=read(src)['matrix'],timed=bool(timed),prior=prior,confidence=1.,
        digest=sha(src.read_bytes()),training=support)
    assert learn.stamp(code)==code
    m.update(sources=stats,code=code,atoms=entry,arguments=cfg)
    store(dest/(id+'-model.json'),m)
    print(id,sha((dest/(id+'-model.json')).read_bytes()),flush=True)
def adapt(root,id,parent,support=.81,inertia=1.35,dest=None):
    f=root/(parent+'-model.json')
    m=read(f)
    m['atoms'].update(confidence=float(np.float32(support)),prior=float(np.float32(inertia)))
    m['parent']=sha(f.read_bytes())
    store((dest or root)/(id+'-model.json'),m)
    print(id,'same model adaptive',parent,flush=True)

common={**foundation,'columns':'body+tone'}
variants={
 'column':{**common,'timed':False},
 'sequence':common,
 'cosine':{**common,'version':'cos'},
 'residual':{**common,'version':'gain'},
 'moving':{**common,'support':.81,'version':'both','width':[27]},
}
if __name__=='__main__':
    root,cache=map(Path,sys.argv[1:3])
    for key in sys.argv[3:]:
        if ':' in key:
            name,parent,*args=key.split(':')
            adapt(root,name,parent,*map(float,args))
        else:train_one(root,cache,key,variants[key],root)
