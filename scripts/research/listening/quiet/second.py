"""Bounded second-stage recovery conditioned on actual nearby proposals.
All hypotheses are derived from the same raw mixture. Each group ends at its
own recording boundary. The primary classifier never sees the second pass.
"""
from pathlib import Path
import numpy as np
from numba import njit
import platform, shlex, sys, time
from scipy.special import expit
from local import F, previous, Lab, store, read, sha, here, rows, layers
import grade
from decision import logits, decode

@njit(cache=False)
def neighborhood(frame,bounds,z):
    # All times in 5 ms frames. Avoid a floating-point boundary at scale changes.
    n=len(z)
    p=1/(1+np.exp(-z))
    x=np.zeros((n,30),np.float32)
    for a,b in bounds:
        left=right=a
        for i in range(a,b):
            while left<i and frame[i]-frame[left]>196:left+=1
            while right<b and frame[right]-frame[i]<=196:right+=1
            for k in range(3):
                x[i,k]=z[i,k]/8
                x[i,3+k]=p[i,k]
            count=0
            for j in range(left,right):
                if i==j:continue
                d=abs(frame[i]-frame[j])
                r=6 if d<4 else (9 if d<13 else 15 if d<64 else 21)+(0 if j<i else 3)
                for k in range(3):
                    x[i,r+k]=max(x[i,r+k],p[j,k])
                if d>=13:
                    count+=1
                    for k in range(3):x[i,27+k]+=p[j,k]
            if count:
                for k in range(3):x[i,27+k]/=count
    return x

def base():
    h,slope,_=previous()
    return dict(inputs=h['inputs'],hidden=[h['hidden']],activation='tanh',weights=decode(h)),slope

def features(b,inputs,neighbors=True):
    model,scaling,_=previous()
    raw=np.clip(logits(b.x,model)*scaling[:,0]+scaling[:,1],-8,8)
    x=b.x[:,inputs]
    if neighbors:
        side=neighborhood(np.rint(b.times*200).astype('i4'),np.array(b.bounds),raw)
        x=np.concatenate([x,side],axis=1)
    return x,raw

def predict(b,net,kind='i8'):
    x,raw=features(b,net['inputs'],net['context'])
    y=x.astype('f8')
    for i,(w,offset,_) in enumerate(layers(shape(net),kind)):
        y=y@w+offset
        if i<len(net['hidden']):y=np.tanh(y)
    return y+net['skip']*raw

def shape(net):
    count=len(net['inputs'])+(30 if net['context'] else 0)
    return {**net,'inputs':list(range(count))}

def pack(net,s,kind='i8'):
    # First head remains byte-identical to frozen. Count both heads, the
    # scaling constants, full selector masks, thresholds and architecture.
    prior,scaling=base()
    model,_,_=previous()
    import base64
    encoded=grade.encode(prior,'i8')
    assert encoded[-4168:]==base64.b64decode(model['coefficients'])
    buf=b'SDQ4'+bytes([['i8','f16','f32'].index(kind),2])+encoded+scaling.astype('<f4').tobytes()
    buf+=np.asarray(net['skip'],dtype='<f4').tobytes()
    buf+=bytes([int(net['context']),0,1,net['hidden'][0]])
    mask=np.zeros(F,dtype='u1')
    mask[net['inputs']]=1
    buf+=np.packbits(mask,bitorder='little').tobytes()
    buf+=b''.join(d for a,b,d in layers(shape(net),kind))
    buf+=np.asarray(s['curve'],dtype='<f4').tobytes()+np.asarray(s['cuts'],dtype='<f4').tobytes()
    return grade.envelope(buf)

def train(root,cache,command):
    import torch, fit
    from torch import nn
    from torch.nn import functional as fn
    name,group,hidden,alpha,*params=shlex.split(command)
    args=fit.args([str(root),str(cache),name,*params])
    assert args.loss in ['balanced','plain','focal','sqrt']
    torch.set_num_threads(1)
    torch.manual_seed(args.seed)
    torch.use_deterministic_algorithms(True)
    begin=time.monotonic()
    ctx=group=='context'
    assert ctx or group=='isolated'
    inputs=rows(args.columns)
    features_all=[];targets=[];importance=[];offsets=[]
    sources={}
    code={n:sha((here/n).read_bytes()) for n in ('local.py','fit.py','second.py','grade.py','../percussion/decision.py')}
    for key,b,y,weight,teacher,facts in fit.parts(args):
        xx,z=features(b,inputs,ctx)
        features_all.append(xx)
        targets.append(y)
        importance.append(weight)
        offsets.append(z.astype('f4'))
        sources[key]=facts
    skip=float(np.float32(alpha))
    x=np.concatenate(features_all)
    m=x.shape[1]
    y=torch.from_numpy(np.concatenate(targets))
    w=torch.from_numpy(np.concatenate(importance))
    z=torch.from_numpy(np.concatenate(offsets))*skip
    mu=x.mean(0,dtype='f8').astype('f4')
    sd=x.std(0,dtype='f8').clip(args.floor).astype('f4')
    x=torch.from_numpy(np.ascontiguousarray((x-mu)/sd))
    pos=y.sum(0);neg=len(x)-pos
    if args.loss=='balanced':
        w*=1+y*(torch.clip((1-args.beta**neg)/(1-args.beta**pos),max=6)-1)
    if args.loss=='sqrt':
        w*=1+y*(torch.clip(torch.sqrt(neg/pos),max=4)-1)
    h=int(hidden)
    model=nn.Sequential(nn.Linear(m,h),nn.Tanh(),nn.Dropout(args.dropout),nn.Linear(h,3))
    opt=torch.optim.AdamW(model.parameters(),lr=args.lr,weight_decay=.025)
    trace=[]
    for epoch in range(args.epochs):
        rate=args.lr*(.13+.87*.5*(1+np.cos(np.pi*epoch/args.epochs)))
        for g in opt.param_groups:g['lr']=rate
        total=0.
        for batch in torch.randperm(len(x)).split(args.batch):
            delta=model(x[batch])
            raw=z[batch]+delta
            loss=fn.binary_cross_entropy_with_logits(raw,y[batch],reduction='none')
            if args.loss=='focal':loss=loss*(-torch.expm1(-loss)).pow(args.gamma)
            # Residual L2 optionally discourages a large change to the prior.
            loss=(loss*w[batch]).mean()+args.teacher*delta.square().mean()
            total+=float(loss.detach())*len(raw)
            opt.zero_grad(set_to_none=True)
            loss.backward()
            opt.step()
        if epoch==0 or epoch%5==4 or epoch==args.epochs-1:
            trace.append([epoch+1,round(total/len(x),7)])
            print(name,*trace[-1],round(time.monotonic()-begin,3),flush=True)
    p,b,q,c=[t.detach().numpy().astype('f8') for t in model.parameters()]
    p=p.T/sd[:,None]
    b=b-mu@p
    theta=np.concatenate((p.ravel(),b,q.T.ravel(),c))
    assert np.isfinite(theta).all() and all(sha((here/n).read_bytes())==d for n,d in code.items())
    path=root/(name+'-net.json')
    store(path,dict(command=command,inputs=inputs.tolist(),sources=sources,code=code,skip=skip,hidden=[h],context=ctx,
                   activation='tanh',loss=trace,python=platform.python_version(),torch=torch.__version__,numpy=np.__version__,
                   weights=theta.tolist()))
    return name

def compare(root,cache,out,ids,kinds=('i8',),curves=False):
    sets=grade.load(root,cache)
    summary=dict(inputs={b.name:[b.source,b.target] for b in sets},models={},
              code={f:sha((here/f).read_bytes()) for f in ['local.py','grade.py','second.py','../percussion/decision.py']})
    for key in ids:
        path=root/(key+'-net.json')
        net=read(path)
        exact=expit(predict(sets[2],net,'f32'))
        for kind in kinds:
            z=[predict(b,net,kind) for b in sets]
            err=np.abs(expit(z[2])-exact)
            for branch in ['platt','natural']:
                result=grade.evaluate(sets,z,branch,curves)
                wire,n,m=pack(net,result,kind)
                result.update(source=sha(path.read_bytes()),encoding=kind,bytes=n,json=m,sha=wire['digest'],
                    max=float(err.max()),mean=float(err.mean()),flips=int(((expit(z[2])>=.5)!=(exact>=.5)).sum()))
                k=key+'-'+kind+'-'+branch
                grade.display(k,result)
                summary['models'][k]=result
    store(root/(out+'.json'),summary)

if __name__=='__main__':
    root,cache=map(Path,sys.argv[1:3])
    if sys.argv[3]=='check':
        compare(root,cache,sys.argv[4],sys.argv[5:],['i8','f16','f32'],True)
    else:
        ids=[train(root,cache,q) for q in sys.argv[4:]]
        compare(root,cache,sys.argv[3]+'-dev',ids)
