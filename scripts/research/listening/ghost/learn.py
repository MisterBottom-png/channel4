"""One CPU, explicitly permitted folds only. Compare hard negatives,
matched interventions and differentiable false-alarm constraints. Training
teachers are optional and have no place in the deployed inference graph.
"""
import platform,time,sys
from pathlib import Path
import numpy as np
from scipy.special import expit
import torch
from torch import nn
from torch.nn import functional as fn
from panels import read,store,sha,home,Session,train,F,base
from evidence import menu,subset
from local import infer

priors={
    'balancedGrip':'f5effe2515563e0cce920a155242d9671103984758bca10f300c87cd31f3881a',
    'counterBody':'5d928cfbe62b252ef191366df690176210689ce3efff38ca9f5687d2b7569d6c',
    'crispBody2':'3190990c5e53afb383d0df53f20fedd7c09f35bf96acda9ea16bbcad4214ed58'}
def teacher(root,id):
    fp=root.parent/'quiet'/(id+'-net.json')
    assert sha(fp.read_bytes())==priors[id]
    return read(fp)
def select_hard(b,p):
    # At most one observation from the same 50 ms neighborhood per
    # class and error. The origin and source ID are never model inputs.
    choose=np.zeros_like(b.y)
    missed=(b.d>.0500001)&(p>.16)
    for k in range(3):
        for lo,hi in b.bounds:
            cand=np.flatnonzero(missed[lo:hi,k])+lo
            if len(cand)==0:continue
            if len(cand)>1:cand=cand[np.argsort(-p[cand,k],kind='stable')]
            accepted=[]
            for j in cand:
                at=b.frames[j]
                if all(abs(at-prev)>=10 for prev in accepted):
                    accepted.append(at);choose[j,k]=p[j,k]
    return choose

defaults=dict(columns='classic',width=[28],mode='tanh',seed=511223,epochs=26,batch=2048,lr=.006,
    floor=.15,dropout=.09,decay=.023,first=1.5,broad=4.,wide=1.,tough=1.,room=3.,density=.85,
    silent=1.,stress=.24,strings=.52,contrast=.45,wire=.26,velocity='both',repeat=0.,exchange=0.,
    background=1.,snare=1.,other=1.,duo=1.,low=1.3,ghost=2.,nearest=1.,weak=1.,positive=1.,
    mining=.75,prior='counterBody',soft=0.,distill=0.,loss='plain',pair=0.,rate=0.,focus=1.,
    init='',sample=0,ramp=.5,tight=.003,active=.009)
def prepare(b,a,cols):
    scale=np.full(len(b.y),a[b.name.split('-')[0]],'f4')
    scale*=b.importance
    if b.name=='wire-train':
        assert a['velocity'] in ('both','soft','scaled','none')
        if a['velocity'] in ('soft','none'):scale[b.take==2]=0
        if a['velocity'] in ('scaled','none'):scale[b.take==1]=0
    teacherp=np.zeros_like(b.y)
    mined=np.zeros_like(b.y)
    if a['mining'] or a['distill']:
        model=teacher(b.root,a['prior'])
        for i in range(0,len(b.y),16384):
            sec=slice(i,i+16384)
            teacherp[sec]=expit(infer(b.x[sec],model))
        if a['mining']:mined=select_hard(b,teacherp)
    wrong=(b.d>.0500001)
    w=scale[:,None]*np.ones_like(b.y)
    w*=1+mined*a['mining']
    w[b.none]*=a['background']
    w[b.low]*=a['low']
    w[b.ghost,1]*=a['ghost']
    w[b.weak]*=a['weak']
    w[b.one]*=a['nearest']
    w[:,1]*=1+b.y[:,1]*(a['snare']-1)
    w[b.combo]*=1+b.y[b.combo]*(a['duo']-1)
    rival=wrong&(b.d.min(1)<.029)[:,None]
    w[rival]*=a['other']
    w*=1+b.y*(a['positive']-1)
    y=b.y
    if a['soft']:
        smooth=np.clip((.036-b.d)/.026,0.,1.).astype('f4')
        y=smooth*a['soft']+b.y*(1-a['soft'])
    # 1 = no-drums negative, 2 = wrong family or timing in a positive
    # mixture. The ambiguous zone around a matching reference is excluded.
    neg=wrong*(2-b.none[:,None].astype('i1'))
    neg[scale==0]=0
    features=menu(b.x,getattr(b,'patch',None),cols)
    stats=dict(input=b.digest(),proposals=len(w),contacts=b.hit_count.tolist(),weak=int(b.weak.sum()),
        usable=int((scale>0).sum()),mined=(mined>0).sum(0).tolist(),pairs=len(b.pairs))
    return features,y,w,teacherp,neg,b.one,b.weak,b.pairs,stats

def implicit(scores,negative,positive,weak,tight,active,focus):
    # Solve the two soft false positive budgets **independently**, per
    # family, and pass their implicit threshold derivatives to the loss.
    # No individual batch threshold is ever used at runtime.
    heat=.52
    with torch.no_grad():
        masks=torch.stack((negative==1,negative==2)).to(scores.dtype)
        count=masks.sum(1)
        goal=count*torch.tensor([[tight],[active]],dtype=scores.dtype)
        left=scores.amin(dim=0).expand(2,-1)-9.
        right=scores.amax(dim=0).expand(2,-1)+9.
        for _ in range(13):
            mid=(left+right)*.5
            z=(scores[None]-mid[:,None])/heat
            mass=(z.sigmoid()*masks).sum(1)
            lo=mass>goal
            left=torch.where(lo,mid,left)
            right=torch.where(lo,right,mid)
        threshold=(left+right)*.5
        p=((scores[None]-threshold[:,None])/heat).sigmoid()
        deriv=p*(1-p)*masks
        deriv=deriv/deriv.sum(1,keepdim=True).clamp_min(1e-8)
    # Implicit function theorem. For sum(sigmoid(score_i-lambda))=c,
    # d lambda / d score_i equals local slope / sum of local slopes.
    link=(scores[None]*deriv).sum(1)
    boundary=threshold+link-link.detach()
    reject=((boundary[:,None]-scores[None])/.82).sigmoid()
    mass=positive.to(scores.dtype)+focus*weak
    return ((reject*mass[None]).sum(1)/mass.sum(0).clamp_min(1)*(count>16)).mean()

def network(m,hidden,a):
    act={'relu':nn.ReLU,'tanh':nn.Tanh,'silu':nn.SiLU}[a['mode']]
    ls=[]
    for i,(l,r) in enumerate(zip([m]+hidden,hidden+[3])):
        ls.append(nn.Linear(l,r))
        if i<len(hidden):ls.extend([act(),nn.Dropout(a['dropout'])])
    return nn.Sequential(*ls)
def initialize(net,ref,scale,center,columns):
    from local import matrices
    assert ref['inputs']==columns.tolist()
    with torch.no_grad():
        raw=matrices(ref['weights'],len(columns),ref['hidden'])
        for i,layer in enumerate(l for l in net if isinstance(l,nn.Linear)):
            w,b=next(raw)
            if i==0:
                b=b+center@w
                w=w*scale[:,None]
            layer.weight.copy_(torch.from_numpy(w.T))
            layer.bias.copy_(torch.from_numpy(b))

def pack(net,center,scale):
    values=[]
    for layer in net:
        if not isinstance(layer,nn.Linear):continue
        w=layer.weight.detach().numpy().T.astype('f8')
        b=layer.bias.detach().numpy().astype('f8')
        if not values:
            w/=scale[:,None]
            b-=center@w
        values.extend([w.ravel(),b])
    theta=np.concatenate(values)
    assert np.isfinite(theta).all()
    return theta.tolist()

def stack(items):
    pairs=[];offset=0
    for part in items:
        pairs.append(part[-2]+np.array([offset,offset,0]))
        offset+=len(part[0])
    data=[np.concatenate(arr) for arr in list(zip(*items))[:7]]
    return (*data,np.concatenate(pairs))
def fit(data,a,columns,init=None):
    torch.set_num_threads(1)
    torch.manual_seed(a['seed'])
    torch.use_deterministic_algorithms(True)
    begin=time.monotonic()
    hidden=a['width']
    x,y,w,t,ng,one,weak,pairs=data
    use=w.max(1)>0
    center=x[use].mean(0,dtype='f8').astype('f4')
    scale=np.maximum(a['floor'],x[use].std(0,dtype='f8')).astype('f4')
    x=torch.from_numpy(np.ascontiguousarray((x-center)/scale))
    nz=np.flatnonzero(use)
    index=torch.from_numpy(nz)
    if len(pairs):pairs=pairs[use[pairs[:,1]]]
    y,w,t,ng,one,weak,pairs=map(torch.from_numpy,(y,w,t,ng,one,weak,pairs))
    net=network(x.shape[1],hidden,a)
    if init is not None:initialize(net,init,scale,center,columns)
    opt=torch.optim.AdamW(net.parameters(),lr=a['lr'],weight_decay=a['decay'])
    print('start',len(nz),x.shape[1],hidden,len(pairs),int(weak.sum()),flush=True)
    traces=[];steps=0
    for epoch in range(a['epochs']):
        rate=a['lr']*(.13+.87*.5*(1+np.cos(np.pi*epoch/a['epochs'])))
        for g in opt.param_groups:g['lr']=rate
        total=0.
        order=index[torch.randperm(len(nz))]
        if a['sample']:order=order[:a['sample']]
        for batch in order.split(a['batch']):
            raw=net(x[batch])
            target=y[batch]
            elem=fn.binary_cross_entropy_with_logits(raw,target,reduction='none')
            if a['loss']=='focal':elem=elem*(-torch.expm1(-elem)).pow(1.45)
            if a['distill']:
                elem+=a['distill']*fn.binary_cross_entropy_with_logits(raw,t[batch],reduction='none')
            loss=(elem*w[batch]).mean()
            if a['pair'] and len(pairs):
                pref=pairs[torch.randint(len(pairs),(96,))]
                u=net(x[pref[:,0]]).gather(1,pref[:,2,None])
                v=net(x[pref[:,1]]).gather(1,pref[:,2,None])
                loss=loss+a['pair']*fn.softplus(.7+u-v).mean()
            if a['rate'] and epoch>=a['epochs']*a['ramp']:
                loss=loss+a['rate']*implicit(raw,ng[batch],one[batch],weak[batch].float(),
                    a['tight'],a['active'],a['focus'])
            total+=float(loss.detach())*len(raw)
            opt.zero_grad(set_to_none=True)
            loss.backward()
            opt.step()
            steps+=1
        if epoch==0 or epoch%5==4 or epoch==a['epochs']-1:
            traces.append([epoch+1,round(total/len(order),8)])
            print(*traces[-1],round(time.monotonic()-begin,3),flush=True)
    return dict(config=a,activation=a['mode'],hidden=hidden,inputs=columns.tolist(),weights=pack(net,center,scale),
                trace=traces,steps=steps,torch=torch.__version__,python=platform.python_version(),numpy=np.__version__)

def stamp(names):
    return {f:sha((home/f).read_bytes()) for f in names}
def merged(updates):
    assert set(updates)<=set(defaults),set(updates)-set(defaults)
    return {**defaults,**updates}
def run(root,cache,id,settings,dest=None):
    code=stamp(['panels.py','learn.py','evidence.py','../quiet/local.py'])
    a=merged(settings)
    columns=subset(a['columns'])
    items=[];sources={}
    print(id,len(columns),'features',flush=True)
    for key in train:
        if not a[key.split('-')[0]]:continue
        b=Session(root,cache,key,True,patch=columns[-1]>=F)
        p=prepare(b,a,columns)
        items.append(p)
        sources[key]=p[-1]
        print(key,len(b.x),p[-1]['mined'],flush=True)
    data=stack(items);del items,b,p
    result=fit(data,a,columns,teacher(root,a['init']) if a['init'] else None)
    assert stamp(code)==code
    result.update(sources=sources,code=code)
    if a['prior']:result['prior']=priors[a['prior']]
    path=(dest or root)/(id+'-model.json')
    store(path,result)
    print(id,sha(path.read_bytes()),flush=True)
