"""Evaluate forecasts without loading checkpoints. 25 Hz observations,
ties binned before precision / recall, unavailable labels masked explicitly.
Validation seeds 601..616 set posteriors and cutoffs. Only 617..632 are
shown as diagnostic validation. Neither half is an external test."""
import sys,json,hashlib
from pathlib import Path
import numpy as np

def sha(buf):return hashlib.sha256(buf).hexdigest()
def open_seal(path):
    raw=Path(path).read_bytes()
    if sha(raw)!=Path(str(path)+'.seal').read_text().strip():raise ValueError('Seal mismatch')
    return json.loads(raw)
def store(dest,x):
    payload=(json.dumps(x,allow_nan=False,separators=(',',':'))+'\n').encode()
    Path(dest).open('xb').write(payload)
    Path(str(dest)+'.seal').open('x').write(sha(payload)+'\n')
def area(path,check,dtype=np.uint8):
    b=path.read_bytes()
    if sha(b)!=check:raise ValueError('Array hash mismatch')
    return np.frombuffer(b,dtype)
def inputs(path,forecast):
    pred=open_seal(str(forecast)+'.json')
    meta=open_seal(path/'labels.json')
    if pred['input']!=sha((path/'input.json').read_bytes()) or meta['source']!=pred['input']:raise ValueError('Reference mismatch')
    n=pred['count'];t=pred['frames']
    pp=area(Path(str(forecast)+'.bin'),pred['output']).reshape(n,t,60)
    yy=area(path/'targets.bin',meta['labels']['sha'],np.int8).reshape(n,t,44)
    pw=area(path/'power.bin',meta['power']['sha']).reshape(n,t,8)
    kind=np.array([r['kind'] for r in meta['rows']])
    fold=np.array([r.get('seed',0) for r in meta['rows']])
    return {'mix':pp[:,:,:8],'actual':yy[:,:,:8],'levels':pw,
       'power':pp[:,:,16:24],'edges':pp[:,:,8:16],
       'lines':pp[:,:,24:].reshape(n,t,4,9),'target':yy[:,:,8:].reshape(n,t,4,9),
       'fold':fold,'kind':kind}, {'weights':pred.get('weights'),'checkpoint':pred['checkpoint'],'input':pred['input'],
       'split':meta['split'],'bank':meta['bank'],'prediction':pred['output'],'target':sha((path/'labels.json').read_bytes())}
def take(a,which):
    return {k:x[which] for k,x in a.items()}
def combine(seq):
    return {k:np.concatenate([x[k] for x in seq]) for k in seq[0]}

LABELS=['bass','guitar','piano','synth','strings','singing','speech','other','reliability']
U=np.arange(256)
PROBS=U/255.
def hist(x,y):
    # counts in each posterior bin.
    return np.bincount(x[y>0],minlength=256),np.bincount(x[y==0],minlength=256)
def logit(u):
    v=np.clip(u/255.,.5/255,254.5/255)
    return np.log(v/(1-v))
def platt(x,y):
    pos,neg=hist(x,y)
    # Newton iterations on the weighted likelihood of all known labels.
    # An absent target must remain unavailable.
    if min(pos.sum(),neg.sum())<48:return [0.,-16.]
    a=np.stack([logit(U),np.ones(len(U))],axis=1)
    g=pos+neg
    v=np.array([1.,0.])
    prior=v.copy()
    for _ in range(16):
        p=1/(1+np.exp(-a@v))
        grad=a.T@(g*p-pos)+5*(v-prior)
        hess=a.T@(a*(g*p*(1-p))[:,None])+5*np.eye(2)
        step=np.linalg.solve(hess,grad)
        v-=np.clip(step,-1.5,1.5)
        v=np.clip(v,[.05,-10],[3,10])
        if max(abs(step))<1e-6:break
    return np.round(v,6).tolist()
def apply(raw,pair):
    a,b=pair
    return np.floor(255/(1+np.exp(-logit(U)*a-b))+.5).astype(np.uint8)[raw]
def curve(tp,fp):
    p=tp[::-1].cumsum()[::-1]
    n=fp[::-1].cumsum()[::-1]
    prec=p/np.maximum(p+n,1)
    rec=p/max(1,p[0])
    f1=2*p/np.maximum(1,p+n+p[0])
    return p,n,prec,rec,f1
def cutoff(x,y):
    tp,fp=hist(x,y)
    p,n,prec,rec,f1=curve(tp,fp)
    choices=(U>=38)&(U<=221)
    selected=int(np.argmax(np.where(choices,f1,-1))) if tp.sum()>=48 else 256
    # Require support as well as precision, otherwise use unknown.
    strict=np.flatnonzero((U>=153)&(prec>=.85)&(p+n>=120)&(rec>=.025))
    return selected,int(strict[0]) if len(strict) else 256
def calibrate(data,which):
    out=[]
    for group,target in [('mix','actual'),('lines','target')]:
        for k in range(data[group].shape[-1]):
            # Ignore CC0 targets for singing and speech estimation, even
            # as negatives. They do serve as validation confusers.
            keep=which if k in (5,6) else slice(None)
            x,y=data[group][keep,...,k],data[target][keep,...,k]
            pars=platt(x,y)
            z=apply(x,pars)
            f,s=cutoff(z,y)
            out.append(dict(ab=pars,op=f,high=s))
    return out
def metric(counts,split,detail=False):
    pos,neg=counts
    p,n,prec,rec,f=curve(pos,neg)
    total=pos+neg
    size=int(total.sum());ref=int(pos.sum())
    est=int(p[split]+n[split]) if split<256 else 0
    hit=int(p[split]) if est else 0
    mse=float(((1-PROBS)**2@pos+PROBS**2@neg)/size) if size else None
    ids=U*10//256
    bins=np.stack([np.bincount(ids,x,minlength=10) for x in (pos,total,total*PROBS)],axis=1)
    ece=float(abs(bins[:,0]-bins[:,2]).sum()/size) if size else None
    out=dict(frames=size,ref=ref,called=est,hits=hit,extra=est-hit,missed=ref-hit,
        precision=hit/est if est else None,recall=hit/ref if ref else None,
        f1=2*hit/(est+ref) if est+ref else None,falsePositive=(est-hit)/(size-ref) if size>ref else None,
        averagePrecision=float(prec@pos/ref) if ref else None,brier=mse,ece=ece)
    if detail:out['bins']=bins.tolist()
    return out
def rows(data,settings,detail=False):
    # Unknown does not convert an FP to an ignored target.
    out={}
    for group,target in [('mix','actual'),('lines','target')]:
        for k in range(data[group].shape[-1]):
            key=group+'-'+LABELS[k]
            x,y=data[group][...,k],data[target][...,k]
            op=settings[k+(8 if group=='lines' else 0)]
            h=hist(apply(x,op['ab']),y)
            out[key]=metric(h,op['op'],detail)
            if detail:
                out[key]['strict']=metric(h,op['high'])
                out[key]['raw']=metric(hist(x,y),128)
    return out
def analyze(data,settings):
    overlap=(data['actual']==1).sum(-1)
    mix=rows(data,settings,True)
    result={'count':len(overlap),'all':mix}
    for scope,ok in [('polyphony',overlap>=2),('single',overlap==1),('silence',overlap==0)]:
        result[scope]=rows({k:a[ok] for k,a in data.items() if k not in ('kind','fold')},settings)
    result['scene']={}
    for kind in sorted(set(data['kind'])):
        scope=take(data,data['kind']==kind)
        v=rows(scope,settings)
        result['scene'][str(kind)]={k:v[k] for k in ('mix-singing','lines-singing','mix-speech','lines-reliability')}
    return result
def summary(result):
    fields=['mix-'+k for k in LABELS[:7]]+['lines-singing','lines-reliability']
    def r(c):return None if c==None else round(c,4)
    for k in ['all','polyphony','single']:
        print(k,[r(result[k][f]['f1']) for f in fields],flush=True)
    strict=result['all']
    print('strict precision',[r(strict[f]['strict']['precision']) for f in fields],flush=True)
    print('strict recall',[r(strict[f]['strict']['recall']) for f in fields],flush=True)
    print('calibration',[r(strict[f]['ece']) for f in fields],flush=True)

def main(root,mode,dest,*pairs):
    # Folder names and prediction prefixes, optionally followed by
    # a settings file generated from validation only.
    v=[s.split(':') for s in pairs if ':' in s]
    x=[];meta=[]
    for src,filename in v:
        a,b=inputs(root/src,root/filename)
        x.append(a);meta.append(b)
        if b['checkpoint']!=meta[0]['checkpoint'] or b['weights']!=meta[0]['weights']:raise ValueError('Different inference')
    if mode=='dev':
        if any(m['split']!='validation' for m in meta) or meta[0]['bank']:raise ValueError('Calibration fold')
        calibration=[take(d,d['fold']<=616) for d in x]
        data=combine([take(d,d['fold']>616) for d in x])
        settings=calibrate(combine(calibration),slice(0,len(calibration[0]['fold'])))
    elif mode=='test':
        policy=open_seal(root/pairs[-1])
        if policy['mode']!='dev' or policy['meta'][0]['checkpoint']!=meta[0]['checkpoint']:raise ValueError('Unrelated policy')
        data=combine(x);settings=policy['calibration']
    else:raise ValueError('Mode required')
    scores=analyze(data,settings)
    summary(scores)
    rows=[]
    for i,kind in enumerate(data['kind']):
        one=take(data,slice(i,i+1))
        counts=[[q[k] for k in ('frames','ref','called','hits')] for q in rows_fast(one,settings)]
        rows.append([int(data['fold'][i]),str(kind),counts])
    store(root/dest,{'mode':mode,'meta':meta,'calibration':settings,'scores':scores,'rows':rows,
      'key':'seed, scene, counts in mix then per-line order. Each [known,reference,prediction,paired].',
      'code':sha(Path(__file__).read_bytes())})

def rows_fast(data,settings):
    for group,target in [('mix','actual'),('lines','target')]:
        for k in range(data[group].shape[-1]):
            x,y=data[group][...,k],data[target][...,k]
            op=settings[k+(8 if group=='lines' else 0)]
            pred=(apply(x,op['ab'])>=op['op'])&(y>=0)
            yield dict(frames=int((y>=0).sum()),ref=int((y>0).sum()),called=int(pred.sum()),hits=int((pred&(y>0)).sum()))
if __name__=='__main__':main(Path(sys.argv[1]),*sys.argv[2:])
