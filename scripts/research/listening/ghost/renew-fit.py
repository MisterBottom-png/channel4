"""Training-only fits for the registered transient-above-decay check.
Local change, pitched continuity, neighbor and per-file ablations keep
all data, initial parameters, trainable width and update schedule fixed.
"""
from pathlib import Path
import numpy as np
from scipy.special import expit
import sys
import torch
from torch.nn import functional as fn
from learn import stamp,network,pack
from panels import read,store,sha,home,Session,train,mapped
from renewal import C
width=11
standard=dict(cues='full',skip=.5,quiet=3.0,rival=1.5,bare=1.55,miner=0.,aux=.08)
options={
    'raw':{**standard,'cues':'raw'},
    'local':{**standard,'cues':'local'},
    'without':{**standard,'cues':'without'},
    'constant':{**standard,'cues':'constant'},
    'full':standard,
    'dedicated':{**standard,'skip':0.,'cues':'separate'},
    'residual':{**standard,'skip':1.,'aux':0.},
    'mine':{**standard,'quiet':3.7,'miner':1.3,'rival':1.8},
    'strong':{**standard,'quiet':1.,'rival':1.,'bare':1.,'aux':0.},
    'quiet':{**standard,'quiet':8.,'rival':1.9,'bare':2.5,'aux':.03},
}
def observe(root,cache,parent):
    src=root/(parent+'-residual.json')
    rules=read(src)
    assert rules['cols']==C+24 and rules['code']==stamp(rules['code'])
    assert rules['origin']==sha((root/(parent+'.json')).read_bytes())
    all=mapped(cache/(parent+'-residual.f32'),rules['sha'],(-1,C+24))
    assert list(rules['panels'])==train
    cursor=0
    data=[]
    for name,g in rules['panels'].items():
        piece=all[cursor:cursor+g['n']]
        cursor+=len(piece)
        assert sha(piece.tobytes())==g['digest']
        t=piece[:,C:]
        base,z,y,one,low,weak,missing=t[:,0:3],t[:,3:6],t[:,6:9],t[:,9:12],t[:,12:15],t[:,15:18],t[:,18:21]
        # Include every real contact. Per-class competitors on the wrong
        # side are retained even if the other two scores have abstained.
        eligible=(y.max(1)>0)|(base.max(1)>-4.8)|(z.max(1)>-4.8)
        keep=eligible|(np.arange(len(t))%6==0)
        step=np.where(eligible[keep],1.,5.).astype('f4')
        mass={'first':2.8,'broad':3.,'wide':1.4,'silent':2.,'room':2.,
              'contrast':.52,'strings':.7,'stress':1.,'wire':.54,
              'exchange':.7,'repeat':.55}.get(name.split('-')[0],1.)
        data.append(np.column_stack([piece[keep],mass*step]))
    assert cursor==len(all)
    return np.concatenate(data),sha(src.read_bytes())

def encode(net,center,spread):
    # Keep one scale per hidden unit and per instrument. Fold the
    # standardization into the affine layers before quantization.
    raw=b''
    for j in (0,3):
        layer=net[j]
        w=layer.weight.detach().numpy().T.astype('f8')
        b=layer.bias.detach().numpy().astype('f8')
        if not j:w/=spread[:,None]
        s=(np.max(np.abs(w),axis=0).clip(min=1.e-6)/127.).astype('<f4')
        q=np.rint(w/s).clip(-127,127).astype('i1')
        if not j:b-=center@(q.astype('f8')*s)
        raw+=q.tobytes()+s.tobytes()+np.asarray(b,'<f4').tobytes()
    assert len(raw)==(C+11)*width+24
    return raw

def fit(data,recipe):
    torch.set_num_threads(1)
    torch.manual_seed(1703541)
    torch.use_deterministic_algorithms(True)
    cfg=dict(seed=1703541,mode='tanh',dropout=.12,epochs=26,lr=.009,batch=2048,sample=177152,
        width=width,decay=.026,floor=.095,**recipe)
    x=data[:,:C].copy()
    base,z,y,one,low,weak,missing=np.split(data[:,C:C+21],7,axis=1)
    dry,combo,importance,step=data[:,C+21:].T
    if cfg['cues']=='raw':x[:,:52]=0.
    if cfg['cues']=='local':x[:,61:]=0.
    if cfg['cues']=='without':x[:,:40]=0.
    if cfg['cues']=='constant':x[:,73:]=0.
    if cfg['cues']=='separate':x[:,52:61]=0.
    w=step*importance*(1.+dry*(cfg['bare']-1.))
    pressure=1.+(cfg['rival']-1.)*np.max(y,axis=1,keepdims=True)
    neg=missing*pressure*(1.+cfg['miner']*expit(base))
    pos=(y*1.3+one*.72+weak*(cfg['quiet']-1.))*(1.+low*.3+combo[:,None]*.18)
    weights=w[:,None]*(pos+neg)
    weights=(weights/weights.mean(0)).astype('f4')
    center=x.mean(0,dtype='f8').astype('f4')
    spread=x.std(0,dtype='f8').clip(min=cfg['floor']).astype('f4')
    X=torch.from_numpy((x-center)/spread)
    source=torch.from_numpy(base)
    target=torch.from_numpy(y)
    weight=torch.from_numpy(weights)
    net=network(C,[width],cfg)
    opt=torch.optim.AdamW(net.parameters(),lr=cfg['lr'],weight_decay=cfg['decay'])
    history=[]
    for epoch in range(cfg['epochs']):
        rate=cfg['lr']*(.13+.435*(1+np.cos(np.pi*epoch/cfg['epochs'])))
        for g in opt.param_groups:g['lr']=rate
        order=torch.randperm(len(x))[:cfg['sample']]
        total=0.
        for batch in order.split(cfg['batch']):
            prior=source[batch]
            logits=net(X[batch])+cfg['skip']*prior
            elem=fn.binary_cross_entropy_with_logits(logits,target[batch],reduction='none')
            if cfg['aux']:
                elem+=cfg['aux']*fn.binary_cross_entropy_with_logits(logits,prior.sigmoid(),reduction='none')
            loss=(elem*weight[batch]).mean()
            total+=float(loss.detach())*len(batch)
            opt.zero_grad(set_to_none=True)
            loss.backward()
            opt.step()
        if epoch==0 or epoch%5==4 or epoch==cfg['epochs']-1:
            history.append(round(total/len(order),9))
    return dict(raw=encode(net,center,spread).hex(),config=cfg,trace=history,
                theta=pack(net,center,spread),torch=torch.__version__,numpy=np.__version__,count=len(data))

def main(root,cache,out,parents,recipes):
    code=stamp(['renew-fit.py','renewal.py','learn.py','panels.py'])
    for p in parents:
        data,source=observe(root,cache,p)
        print(p,'count',len(data),'weak',int(data[:,C+16].sum()),flush=True)
        for k in recipes:
            model=fit(data,options[k])
            assert code==stamp(code)
            key=p+'-'+k+'-renew.json'
            path=out/key
            store(path,{**model,'code':code,'source':source})
            if out!=root:
                read(root/key)
                assert path.read_bytes()==(root/key).read_bytes()
            print(p,k,len(model['raw'])//2,model['trace'][-1],sha(path.read_bytes()),flush=True)

if __name__=='__main__':
    root,cache,out=map(Path,sys.argv[1:4])
    main(root,cache,out,sys.argv[5:],sys.argv[4].split(',') if sys.argv[4]!='all' else list(options))
