"""Shared classifier plus compact, bounded second-pass calibration.
Every parameter is included in the exported size. The study first
fixes its upstream weights and never uses an evaluation example to fit.
"""
from pathlib import Path
import numpy as np
from numba import njit
import sys,time,platform
from scipy.special import expit
import torch
from torch.nn import functional as fn
from panels import read,store,sha,home,Session,train,F,B,mapped
from local import layers,infer
from conditional import clamp,features
from study5 import standard,receipt
import learn

@njit(cache=True)
def points(frames,bounds,p,x):
    # Local scale changes. Continuous proximity for co-onsets and a
    # broader exponentially decaying reference for independent contacts.
    v=np.zeros((len(p),17),np.float32)
    for lo,hi in bounds:
        left=right=lo
        for i in range(lo,hi):
            while frames[i]-frames[left]>208:left+=1
            while right<hi and frames[right]-frames[i]<=208:right+=1
            for j in range(left,right):
                if i==j:continue
                dist=abs(frames[i]-frames[j])
                same=max(0.,1.-dist/11.)
                w=min(1.,max(0.,(dist-9)/10.))*np.exp(-dist/114.)
                at=3 if j<i else 6
                for c in range(3):
                    v[i,c]=max(v[i,c],p[j,c]*same)
                    v[i,at+c]=max(v[i,at+c],p[j,c]*w)
                for k in range(6):
                    v[i,9+k]=max(v[i,9+k],x[j,k*6]*w)
                r=15 if j<i else 16
                v[i,r]=max(v[i,r],x[j,40]*w)
    return v

def shape(b,z):
    x=b.x
    p=expit(z)
    f=features(b,z)
    q=points(b.frames,b.bounds,p,x)
    mass=x[:,40]
    # Spectral and temporal confusability, no per-title support.
    prior=clamp(1.3*f['available'])
    up=x[:,[0,6,12,18,24,30]]
    ar=up.max(1)
    balance=up/(.036+up+q[:,9:15])
    center=mass/(.05+mass+q[:,15:17].max(1))
    other=f['rival']
    lift=f['below']*f['alone']
    signals=np.column_stack([np.clip(z/8,-1.,1.),p,other*np.maximum(.04,1-p),
        q[:,:9],f['available'],center,mass,ar,f['bed'],f['ring'],f['weight'],f['below'],
        lift,lift*prior,up,balance,x[:,36:40],np.sqrt(up.mean(1)),
        x[:,[10,16,22,28,34]],x[:,[1,7,13,19,25,31]],np.maximum(p-other,0.)])
    assert signals.shape[1]==59
    return signals.astype('f4')

def source(root,origin):
    path=root/(origin+'-model.json')
    m=read(path)
    if 'atoms' in m:
        from variants import run_variant
        action,size,extra=run_variant(root,m,'atoms')
    elif 'shared' in m:
        from reinforce import runtime
        action,size,extra=runtime(root,m,'layer')
    else:
        action=standard;size=receipt(m);extra={}
    return m,action,size,extra,sha(path.read_bytes())

def attach(root,m):
    upstream,action,size,extra,digest=source(root,m['main'])
    assert digest==m['parent']
    code=learn.stamp(['adjustment.py','conditional.py'])
    def forward(b,spec,precision):
        z=action(b,upstream,precision)
        v=shape(b,z)
        return z*spec['skip']+infer(v,spec,precision)
    return forward,size+7+len(m['hidden'])+sum(len(t) for _,_,t in layers(m)),{**extra,**code}

def cache(root,dest,origin,more):
    model,action,_,extra,identity=source(root,origin)
    file=dest/(origin+'-aux.f32')
    offset=0;rows={}
    code=learn.stamp(['adjustment.py','conditional.py','study5.py','panels.py','evidence.py','../quiet/local.py'])
    with file.open('xb') as f:
        for k in train:
            if k=='repeat-train' or (not more and k=='exchange-train'):continue
            b=Session(root,dest,k,True)
            z=action(b,model,'i8')
            v=shape(b,z)
            assert np.isfinite(v).all()
            t=np.column_stack([z,v]).astype('<f4')
            row=t.tobytes()
            assert f.write(row)==len(row)
            rows[k]=dict(digest=sha(row),offset=offset,length=len(v),inputs=b.digest())
            offset+=len(v)
            print(k,offset,flush=True)
    assert learn.stamp(code)==code
    from hashlib import file_digest
    with file.open('rb') as f:raw=file_digest(f,'sha256').hexdigest()
    result=dict(parent=identity,sources={**code,**extra},rows=rows,bytes=raw,columns=62)
    store(root/(origin+'-aux.json'),result)
    return result

def material(root,dest,origin,more):
    path=root/(origin+'-aux.json')
    record=read(path) if path.exists() else cache(root,dest,origin,more)
    assert learn.stamp(record['sources'])==record['sources']
    raw=mapped(dest/(origin+'-aux.f32'),record['bytes'],(-1,62))
    parts={}
    for k,item in record['rows'].items():
        if not more and k=='exchange-train':continue
        a=item['offset'];s=raw[a:a+item['length']]
        assert sha(s.tobytes())==item['digest']
        b=Session(root,dest,k,True)
        assert b.digest()==item['inputs']
        parts[k]=(b,s[:,3:],s[:,:3])
    return parts,sha(path.read_bytes()),record['parent']

def train_one(root,inputs,origin,id,settings,dest):
    materials,source_key,identity=inputs
    d=dict(settings)
    hidden=d.pop('extra',[6])
    skip=float(np.float32(d.pop('skip',1.)))
    energy=d.pop('cost',.015)
    margin=d.pop('margin',.0)
    a=learn.merged(d)
    assert a['mining']==0 and a['distill']==0
    torch.set_num_threads(1)
    torch.manual_seed(a['seed'])
    torch.use_deterministic_algorithms(True)
    begin=time.monotonic()
    items=[];base=[]
    for name,(b,x,raw) in materials.items():
        if a[name.split('-')[0]]==0:continue
        _,*rest=learn.prepare(b,a,np.arange(1))
        items.append((x,*rest));base.append(raw)
    x,y,w,t,ng,one,weak,pairs=learn.stack(items)
    z=torch.from_numpy(np.concatenate(base))
    center=x.mean(0,dtype='f8').astype('f4')
    scale=np.maximum(a['floor'],x.std(0,dtype='f8')).astype('f4')
    x=torch.from_numpy(np.ascontiguousarray((x-center)/scale))
    y,w,ng,one,weak,pairs=map(torch.from_numpy,(y,w,ng,one,weak,pairs))
    net=learn.network(x.shape[1],hidden,a)
    with torch.no_grad():
        net[-1].weight.zero_()
        net[-1].bias.zero_()
    opt=torch.optim.AdamW(net.parameters(),lr=a['lr'],weight_decay=a['decay'])
    print(id,'start',len(x),hidden,flush=True)
    traces=[]
    for epoch in range(a['epochs']):
        rate=a['lr']*(.13+.87*.5*(1+np.cos(np.pi*epoch/a['epochs'])))
        for g in opt.param_groups:g['lr']=rate
        total=0.
        order=torch.randperm(len(x))
        if a['sample']:order=order[:a['sample']]
        for batch in order.split(a['batch']):
            adjustment=net(x[batch])
            raw=z[batch]*skip+adjustment
            target=y[batch]
            elem=fn.binary_cross_entropy_with_logits(raw,target,reduction='none')
            loss=(elem*w[batch]).mean()+energy*(adjustment**2).mean()
            if margin:
                # Weak contacts compete against erroneous candidates in
                # positive AND empty mixtures. Each family has its own mask.
                loss+=margin*learn.implicit(raw,ng[batch],one[batch],weak[batch].float(),
                    a['tight'],a['active'],a['focus'])
            if a['pair'] and len(pairs):
                pref=pairs[torch.randint(len(pairs),(96,))]
                ia=pref[:,0];ib=pref[:,1];k=pref[:,2,None]
                u=(net(x[ia])+skip*z[ia]).gather(1,k)
                v=(net(x[ib])+skip*z[ib]).gather(1,k)
                loss+=a['pair']*fn.softplus(.7+u-v).mean()
            total+=float(loss.detach())*len(raw)
            opt.zero_grad(set_to_none=True)
            loss.backward()
            opt.step()
        if epoch==0 or epoch==a['epochs']-1:
            traces.append([epoch+1,round(total/len(order),8)])
            print(*traces[-1],round(time.monotonic()-begin,3),flush=True)
    fit=dict(skip=skip,main=origin,parent=identity,aux=source_key,settings=settings,config=a,
        weights=learn.pack(net,center,scale),hidden=hidden,activation=a['mode'],inputs=list(range(59)),
        trace=traces,torch=torch.__version__,python=platform.python_version(),numpy=np.__version__,
        script=sha(Path(__file__).read_bytes()))
    path=dest/(id+'-model.json')
    store(path,fit)
    print(id,sha(path.read_bytes()),flush=True)
foundation=dict(seed=125019,epochs=15,batch=2048,sample=156000,lr=.011,mining=0.,dropout=.073,
    first=1.5,broad=4.,nearest=1.5,positive=1.1,weak=2.2,ghost=4.,other=1.7,low=1.45,wire=.26,
    stress=.29,contrast=.48,exchange=.4,floor=.14,cost=.003)
recovery={**foundation,'weak':3.5,'ghost':5.3,'other':2.8,'background':1.32,'dropout':.04}
options={
    'Linear':{**foundation,'extra':[]},
    'Slope':foundation,
    'Salient':recovery,
    'Budget':{**recovery,'margin':.097,'focus':5.3},
    'Reinforce':{**recovery,'cost':.001,'pair':.018,'extra':[8]},
    'Wide':{**recovery,'extra':[14],'cost':.001},
    'Roc':{**foundation,'extra':[10],'cost':.002,'margin':.11,'focus':7.},
}
if __name__=='__main__':
    root,dest=map(Path,sys.argv[1:3])
    origin=sys.argv[3]
    inputs=material(root,dest,origin,True)
    for key in sys.argv[4:]:train_one(root,inputs,origin,origin+key,options[key],root)
