"""Shared temporal filters on the short high-band measurements.
A small separable neural branch learns how onset and decay evolve at
each frequency. All materials stay local and out of the public game.
"""
from pathlib import Path
import numpy as np
from numba import njit
import platform,time,sys
import torch
from torch import nn
from torch.nn import functional as fn
from panels import read,store,sha,home,Session,train,F,B
from evidence import menu,subset,chunks
from local import layers,quantized,infer
import learn
from width import foundation

@njit(cache=True)
def surround(frame,bounds,x,rate):
    # Smoothed peak envelopes in both directions. Each input record has
    # a separate state. The first/last interval receives no fake audio.
    out=np.zeros_like(x)
    for left,right in bounds:
        for direction in (1,-1):
            values=np.zeros(B,np.float64)
            for s in range(right-left):
                i=left+s if direction>0 else right-1-s
                coef=0. if s==0 else np.exp(-abs(frame[i]-frame[i-direction])/rate)
                for k in range(B):
                    values[k]=max(values[k]*coef,x[i,k])
                    out[i,k]=max(out[i,k],values[k])
    return out

def channels(b,track):
    # Shape normalized within frequency AND within the event. A loud bass
    # note should not erase a quiet broadband transient higher up.
    size=32+8*track
    out=np.empty((len(b.x),B,size),dtype='f4')
    if track:
        buf=np.empty((len(b.x),B),dtype='f4')
        for s in chunks(b.patch):buf[s]=b.patch[s,0,2:5].max(1)
        ref=surround(b.frames,b.bounds,buf,194.)
    for s in chunks(b.patch):
        t=b.patch[s].astype('f8')
        z=t[:,0]
        power=np.sqrt(np.sum(z*z,axis=(1,2),keepdims=True)*.125+1e-14)
        eps=.0006*power+1e-7
        freq=np.mean(z,axis=1,keepdims=True)
        a=np.sqrt(z/(power+eps))
        mean=z+freq+eps
        data=[a,(z-freq)/mean,t[:,1]/mean,t[:,2]/mean]
        if track:
            axis=ref[s,None,:].astype('f8')
            data.append(z/(z+axis+eps))
        out[s]=np.concatenate(data,axis=1).transpose(0,2,1)
    assert np.isfinite(out).all()
    return out

def lane(m,precision):
    layer=m['shared']
    x=np.array(layer['w'])
    w,b=quantized(x,precision)
    bias=np.asarray(layer['b'],dtype='<f4')
    return w,bias.astype('f8'),b+bias.tobytes()
def forward(b,m,precision):
    cols=np.array(m['body'])
    z=menu(b.x,b.patch,cols)
    v=channels(b,m['track'])
    w,bias,_=lane(m,precision)
    allz=np.empty((len(z),3),dtype='f8')
    for s in chunks(v):
        a=v[s].astype('f8')
        j=np.tanh(a.reshape(-1,a.shape[-1])@w+bias)
        data=np.column_stack([z[s],j.reshape(len(a),-1)])
        allz[s]=infer(data,m,precision)
    return allz
def runtime(root,m,mode):
    if mode=='layer':
        size=6+36+2+len(m['hidden'])+72+2
        size+=len(lane(m,'i8')[2])
        size+=sum(len(t) for _,_,t in layers(m))
        return forward,size,learn.stamp(['reinforce.py','variants.py'])
    if mode=='skip':
        from adjustment import attach
        return attach(root,m)
    if mode=='local':
        from recurrent import attach
        return attach(root,m)
    raise ValueError(mode)

def data(root,cache,a,columns,track):
    keylist=[k for k in train if a[k.split('-')[0]]]
    total=sum(read((root if k.startswith('wire') else root.parent/'quiet'/'features')/(k+'.json'))['count'] for k in keylist)
    # Store only in scratch and process one session at a time.
    signals=np.empty((total,B,32+8*track),dtype='f4')
    records={};items=[];offset=0
    for key in keylist:
        b=Session(root,cache,key,True)
        p=learn.prepare(b,a,columns)
        items.append(p)
        records[key]=p[-1]
        signals[offset:offset+len(b.x)]=channels(b,track)
        offset+=len(b.x)
        print(key,offset,flush=True)
    assert offset==total
    return learn.stack(items),signals,records
def train_one(root,cache,id,cfg,dest):
    code=learn.stamp(['panels.py','evidence.py','reinforce.py','learn.py','../quiet/local.py'])
    torch.set_num_threads(1)
    torch.use_deterministic_algorithms(True)
    d=dict(cfg)
    track=d.pop('track',False)
    filters=d.pop('filters',6)
    margin=d.pop('margin',0.)
    augment=d.pop('aug',0.)
    a=learn.merged(d)
    torch.manual_seed(a['seed'])
    columns=subset(a['columns'])
    print(id,len(columns),'inputs',filters,'filters',flush=True)
    (x,y,w,t,ng,one,weak,pair),spectra,records=data(root,cache,a,columns,track)
    center=x.mean(0,dtype='f8').astype('f4')
    scale=np.maximum(a['floor'],x.std(0,dtype='f8')).astype('f4')
    x=torch.from_numpy(np.ascontiguousarray((x-center)/scale))
    y,w,t,ng,one,weak,v=map(torch.from_numpy,(y,w,t,ng,one,weak,spectra))
    dimension=x.shape[1]+B*filters
    front=nn.Linear(spectra.shape[2],filters)
    net=learn.network(dimension,a['width'],a)
    opt=torch.optim.AdamW([*front.parameters(),*net.parameters()],lr=a['lr'],weight_decay=a['decay'])
    steps=0;begin=time.monotonic();traces=[]
    print('start',len(x),dimension,flush=True)
    for epoch in range(a['epochs']):
        rate=a['lr']*(.13+.87*.5*(1+np.cos(np.pi*epoch/a['epochs'])))
        for g in opt.param_groups:g['lr']=rate
        total=0.
        order=torch.randperm(len(x))
        if a['sample']:order=order[:a['sample']]
        for batch in order.split(a['batch']):
            body=x[batch]
            p=v[batch]
            if augment:
                # Small smooth spectral tilt of the relative-amplitude
                # channel. Within-band ratios are gain-invariant.
                slope=torch.randn((len(batch),1,1)).clamp(-2,2)
                freq=torch.linspace(-1.,1.,B)[None,:,None]
                p[:,:,:8]*=torch.exp(augment*slope*freq)
            compressed=front(p.reshape(-1,p.shape[-1])).tanh().reshape(len(p),-1)
            raw=net(torch.cat([body,compressed],dim=1))
            target=y[batch]
            e=fn.binary_cross_entropy_with_logits(raw,target,reduction='none')
            if a['distill']:
                e+=a['distill']*fn.binary_cross_entropy_with_logits(raw,t[batch],reduction='none')
            loss=(e*w[batch]).mean()
            if margin:
                # Only true/negative cross-family pairs. Do not rank the
                # members of actual simultaneous positive contacts.
                diff=raw[:,None,:]-raw[:,:,None]
                m=target[:,:,None]*(ng[batch][:,None,:]>0)
                loss+=margin*(m*fn.softplus(.8+diff)).sum()/m.sum().clamp_min(1.)
            if a['rate'] and epoch>=a['epochs']*a['ramp']:
                loss+=a['rate']*learn.implicit(raw,ng[batch],one[batch],weak[batch].float(),
                    a['tight'],a['active'],a['focus'])
            total+=float(loss.detach())*len(p)
            opt.zero_grad(set_to_none=True)
            loss.backward()
            opt.step();steps+=1
        if epoch==0 or epoch%5==4 or epoch==a['epochs']-1:
            traces.append([epoch+1,round(total/len(order),8)])
            print(*traces[-1],round(time.monotonic()-begin,3),flush=True)
    center=np.r_[center,np.zeros(B*filters,'f4')]
    scale=np.r_[scale,np.ones(B*filters,'f4')]
    result=dict(activation=a['mode'],hidden=a['width'],inputs=list(range(dimension)),
        body=columns.tolist(),weights=learn.pack(net,center,scale),track=track,
        shared=dict(w=front.weight.detach().numpy().T.tolist(),b=front.bias.detach().tolist()),
        torch=torch.__version__,python=platform.python_version(),numpy=np.__version__,
        trace=traces,steps=steps,config=a,arguments=cfg,sources=records,code=code)
    if a['prior']:result['prior']=learn.priors[a['prior']]
    assert learn.stamp(code)==code
    path=dest/(id+'-model.json')
    store(path,result)
    print(id,sha(path.read_bytes()),flush=True)
setup={**foundation,'columns':'body','filters':6,'width':[28],'epochs':36,'sample':120000,'seed':551223}
modes={
    'impulse':setup,
    'energyPeak':{**setup,'track':True},
    'energyTilt':{**setup,'track':True,'aug':.13},
    'competition':{**setup,'track':True,'margin':.043},
    'different':{**setup,'track':True,'exchange':.45},
    'bottle':{**setup,'track':True,'width':[27,14],'columns':'short','filters':8},
    'ear':{**setup,'track':True,'columns':'bare','width':[31,18],'filters':9,'exchange':.31,'rate':.04,'ramp':.72,'focus':4.}
}
if __name__=='__main__':
    root,cache=map(Path,sys.argv[1:3])
    for key in sys.argv[3:]:train_one(root,cache,key,modes[key],root)
