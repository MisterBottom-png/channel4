"""A small, regularized correction from local and competing support.
Matches the same binary format and TypeScript decoder as second.py.
Each neighborhood stops at an observation boundary, training and testing.
"""
from pathlib import Path
import numpy as np
from scipy.special import expit
import platform,sys,shlex,time
from local import F,read,sha,store,here,rows,layers,infer,base
import grade,second,frontier
from decision import calibrate,reliability

def feature(b,main):
    z=infer(b.x,main).clip(-8,8)
    side=second.neighborhood(np.rint(b.times*200).astype('i4'),np.array(b.bounds),z)
    return z,side

def encode(root,key,spec):
    main=read(root/(key+'-net.json'))
    assert sha((root/(key+'-net.json')).read_bytes())==spec['initial']
    return grade.encode(main,'i8')

def pack(root,net,s,kind='i8'):
    # Header uses the existing first and auxiliary model formats.
    main=encode(root,net['backbone'],net)
    buf=b'SDQ4'+bytes([['i8','f16','f32'].index(kind),2])+main+np.array([1.,0.]*3,dtype='<f4').tobytes()
    buf+=np.asarray(net['skip'],dtype='<f4').tobytes()
    buf+=bytes([int(net['context']),0,1,net['hidden'][0]])
    mask=np.zeros(F,dtype='u1')
    mask[net['inputs']]=1
    buf+=np.packbits(mask,bitorder='little').tobytes()
    buf+=b''.join(d for a,b,d in layers(second.shape(net),kind))
    buf+=np.asarray(s['curve'],dtype='<f4').tobytes()+np.asarray(s['cuts'],dtype='<f4').tobytes()
    return grade.envelope(buf)

def apply(b,info,net,kind='i8'):
    z,side=info
    x=b.x[:,net['inputs']]
    if net['context']:x=np.concatenate((x,side),1)
    w=layers(second.shape(net),kind)
    return z*net['skip']+np.tanh(x@w[0][0]+w[0][1])@w[1][0]+w[1][1]

def predict(b,root,net,kind='i8'):
    main=read(root/(net['backbone']+'-net.json'))
    return apply(b,feature(b,main),net,kind)

def register(root,cache,group,keys,precision=('i8',)):
    sets=grade.load(root,cache)
    audit=read(root/'audit.json')['sets']
    inputs={t.name:[t.source,t.target] for t in sets}
    current=None
    res=dict(inputs=inputs,models={},code={n:sha((here/n).read_bytes()) for n in [
        'local.py','fit.py','second.py','grade.py','frontier.py','residual.py']})
    for key in keys:
        src=root/(key+'-net.json')
        net=read(src)
        if current!=net['backbone']:
            current=net['backbone']
            main=read(root/(current+'-net.json'))
            feats=[feature(b,main) for b in sets]
        for kind in precision:
            z=[apply(b,g,net,kind) for b,g in zip(sets,feats)]
            slope=calibrate(z[-1],sets[-1].y)
            prob=[expit(t*slope[:,0]+slope[:,1]) for t in z[:-1]]
            cuts,data=frontier.pr(sets[:-1],prob)
            f=frontier.derive(sets[:-1],cuts,data,audit)
            for mode in ('strict','relaxed'):
                s=f.pop(mode)
                s['curve']=slope.tolist()
                wire,n,m=pack(root,net,s,kind)
                s.update(encoding=kind,bytes=n,json=m,sha=wire['digest'],source=sha(src.read_bytes()),
                    reliability={b.name:reliability(b.y,p) for b,p in zip(sets[:-1],prob)})
                choice=key+'-'+kind+'-'+mode
                res['models'][choice]=s
                grade.display(choice+('+' if s['extra'] else '-'),s)
            for mode in ('strict','relaxed'):res['models'][key+'-'+kind+'-'+mode].update(f)
            if len(precision)>1:res['models'][key+'-'+kind+'-strict'].update(grid=cuts[:,0].tolist(),pr=[x.tolist() for x in data])
    store(root/(group+'.json'),res)

def build(root,banks,key):
    # The correction sees a fixed quantized backing model throughout.
    path=root/(key+'-net.json')
    net=read(path)
    assert 'skip' not in net
    assert all(sha((here/n).read_bytes())==d for n,d in net['code'].items())
    slots=[]
    rng=np.random.default_rng(763188)
    for b,w in banks:
        z,side=feature(b,net)
        protect=(b.d.min(1)<=.05)|(z.max(1)>-3.1)
        keep=protect|(rng.random(len(z))<.18)
        ix=np.flatnonzero(keep)
        weight=w[ix]*np.where(protect[ix],1.,1/.18).astype('f4')[:,None]
        slots.append((b,ix,weight,z[ix],side[ix]))
    return slots,sha(path.read_bytes())

def fithead(root,data,cmd):
    import torch,fit
    from torch import nn
    from torch.nn import functional as fn
    name,key,width,reg,conflict,*options=shlex.split(cmd)
    opts=fit.args([str(root),'unused',name,'--columns','legacy','--epochs','14','--batch','1536',
         '--stress','.24','--strings','.5','--room','3.5','--dropout','.08',*options])
    inputs=rows(opts.columns)
    start=time.monotonic()
    torch.manual_seed(opts.seed)
    slots,digest=data
    summary={}
    xx=[];zz=[];weight=[];target=[]
    for b,ix,w,z,side in slots:
        xx.append(np.concatenate([b.x[np.ix_(ix,inputs)],side],1))
        zz.append(z)
        summary[b.name]=[b.source,b.target]
        gain={'contrast-train':.6,'first-train':opts.first,'room-train':opts.room/2,'stress-train':opts.stress/.56,
            'density-train':opts.density,'strings-train':opts.strings}.get(b.name,1.)
        v=w*gain
        d=b.d[ix]
        v[(d.min(1)<.028)[:,None]&(d>.05)]*=float(conflict)
        v[b.ghost[ix],1]*=opts.ghost
        v[b.none[ix]]*=opts.negative
        v[b.low[ix]]*=opts.low
        target.append(b.y[ix])
        weight.append(v)
    x=np.concatenate(xx)
    d=x.shape[1];h=int(width)
    mu=x.mean(0,dtype='f8').astype('f4')
    sd=x.std(0,dtype='f8').clip(opts.floor).astype('f4')
    x=torch.from_numpy(np.ascontiguousarray((x-mu)/sd))
    y=torch.from_numpy(np.concatenate(target))
    w=torch.from_numpy(np.concatenate(weight))*(1+y*2)
    z=torch.from_numpy(np.concatenate(zz).astype('f4'))
    net=nn.Sequential(nn.Linear(d,h),nn.Tanh(),nn.Dropout(opts.dropout),nn.Linear(h,3))
    opt=torch.optim.AdamW(net.parameters(),lr=opts.lr,weight_decay=.025)
    trace=[]
    for i in range(opts.epochs):
        rate=opts.lr*(.13+.87*.5*(1+np.cos(np.pi*i/opts.epochs)))
        for g in opt.param_groups:g['lr']=rate
        total=0.
        for ix in torch.randperm(len(x)).split(opts.batch):
            diff=net(x[ix])
            loss=fn.binary_cross_entropy_with_logits(z[ix]+diff,y[ix],reduction='none')*w[ix]
            cost=loss.mean()+float(reg)*diff.square().mean()
            total+=float(cost.detach())*len(ix)
            opt.zero_grad(set_to_none=True)
            cost.backward()
            opt.step()
        trace.append(round(total/len(x),7))
        if i==0 or i==opts.epochs-1:print(name,i+1,trace[-1],round(time.monotonic()-start,3),flush=True)
    p,b,q,c=[t.detach().numpy().astype('f8') for t in net.parameters()]
    p=p.T/sd[:,None];b-=mu@p
    theta=np.concatenate((p.ravel(),b,q.T.ravel(),c))
    assert np.isfinite(theta).all()
    code={n:sha((here/n).read_bytes()) for n in ['local.py','fit.py','residual.py','grade.py','second.py','distinguish.py','contrasts.py']}
    store(root/(name+'-net.json'),dict(refinement=cmd,backbone=key,initial=digest,trace=trace,activation='tanh',context=True,
        skip=1.,hidden=[h],inputs=inputs.tolist(),sources=summary,code=code,weights=theta.tolist(),
        torch=torch.__version__,numpy=np.__version__,python=platform.python_version()))
    return name

if __name__=='__main__':
    root,cache=map(Path,sys.argv[1:3])
    if sys.argv[3]=='check':
        register(root,cache,sys.argv[4],sys.argv[5:],['i8','f16','f32'])
    else:
        import torch
        from distinguish import sources
        torch.set_num_threads(1)
        torch.use_deterministic_algorithms(True)
        banks=sources(root,cache)
        current=None
        ids=[]
        for cmd in sys.argv[4:]:
            key=shlex.split(cmd)[1]
            if key!=current:
                sample=build(root,banks,key)
                current=key
            ids.append(fithead(root,sample,cmd))
        del banks,sample
        register(root,cache,sys.argv[3]+'-dev',ids)
