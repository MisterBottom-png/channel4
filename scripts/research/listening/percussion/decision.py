"""Development only. Grid search on real candidate timing with three separate
dead times. Matching for threshold search uses maximal cardinality only.
The final TS scorer independently minimizes timing error too.
"""
from pathlib import Path
import math, json, base64, sys
import numpy as np
from numba import njit
from scipy.special import expit
from scipy.optimize import minimize
from study import Bank,dev,signal,oldlogits,read,sha,store

def encode(model,precision):
    m=len(model['inputs']);h=model['config']['width']
    w=np.array(model['weights'])
    assert len(w)==(m+1)*h+(h+1)*3
    if precision=='i8':
        parts=[]
        for a,b,n in [(0,m*h,h),((m+1)*h,len(w)-3,3)]:
            p=w[a:b].reshape(-1,n)
            scale=(np.abs(p).max(0)/127).clip(1e-10)
            parts.extend([np.rint(p/scale).astype('i1'),scale.astype('<f4'),w[b:b+n].astype('<f4')])
        buf=b''.join(t.tobytes() for t in parts)
    elif precision in ['f16','f32']:
        buf=w.astype('<f2' if precision=='f16' else '<f4').tobytes()
    else:raise ValueError(precision)
    return {'inputs':model['inputs'],'hidden':h,'precision':precision,'digest':sha(buf),
            'coefficients':base64.b64encode(buf).decode(),'bytes':len(buf)}

def decode(net):
    h=net['hidden'];m=len(net['inputs'])
    data=base64.b64decode(net['coefficients'])
    assert sha(data)==net['digest']
    if net['precision']=='i8':
        offset=0
        parts=[]
        for a,b in [(m,h),(h,3)]:
            p=np.frombuffer(data,'i1',a*b,offset=offset).reshape(a,b)
            offset+=a*b
            s=np.frombuffer(data,'<f4',2*b,offset=offset).astype('f8')
            offset+=8*b
            parts.extend([(p*s[:b]).ravel(),s[b:]])
        assert offset==len(data)
        return np.concatenate(parts)
    return np.frombuffer(data,'<f2' if net['precision']=='f16' else '<f4').astype('f8')

def logits(x,net):
    h=net['hidden'];m=len(net['inputs'])
    w=decode(net)
    q=x[:,net['inputs']].astype('f8')@w[:h*m].reshape(m,h)+w[h*m:h*(m+1)]
    return np.tanh(q)@w[h*(m+1):-3].reshape(h,3)+w[-3:]

def calibrate(z,y):
    # Regularized one-dimensional affine scaling by family. Strictly
    # positive slopes preserve ordering. Never fit a threshold on test.
    par=[]
    for a,b in zip(z.T,y.T):
        def objective(v):
            u=a*v[0]+v[1]
            d=expit(u)-b
            reg=v-[1.,0.]
            cost=np.sum(np.logaddexp(0,u)-u*b)+.5*reg@reg
            return cost,np.array([a@d,d.sum()])+reg
        r=minimize(objective,[1.,0.],jac=True,method='L-BFGS-B',bounds=[(.05,6.),(-9.,9.)])
        if not r.success:raise RuntimeError('Unstable calibration')
        par.append(r.x.tolist())
    return np.array(par,dtype='f4').astype('f8')

def reliability(y,p):
    return [dict(brier=float(np.square(u-v).mean()),
            ece=sum(abs(float((u[t==j]-v[t==j]).sum())) for j in range(10))/len(u))
            for u,v,t in zip(y.T,p.T,np.minimum(9,(p*10).astype(int)).T)]

@njit(cache=False)
def sweep(times,bounds,truth,offsets,end,nodrum,p,strength,cuts):
    count=np.zeros((3,len(cuts),5),np.int64)
    t=np.empty(len(times),np.float64)
    c=np.empty(len(times),np.float64)
    for k in range(3):
        gap=.070 if k==0 else .040 if k==1 else .026
        for j in range(len(cuts)):
            w=cuts[j,k]
            for i in range(len(bounds)):
                lo,hi=bounds[i]
                n=0
                for a in range(lo,hi):
                    v=p[a,k]
                    if v<w or times[a]>=end[i]:continue
                    quality=v+.2*strength[a,k]
                    if n==0 or times[a]-t[n-1]>=gap:n+=1
                    elif quality<=c[n-1]:continue
                    t[n-1]=times[a]
                    c[n-1]=quality
                q=offsets[i,k]
                r=offsets[i,k+1]
                count[k,j,0]+=r-q
                count[k,j,1]+=n
                if nodrum[i]:count[k,j,4]+=n
                for u in range(2):
                    b=q
                    tol=(.05 if u==0 else .025)+1e-7
                    for a in range(n):
                        while b<r and truth[b]<t[a]-tol:b+=1
                        if b>=r:break
                        if truth[b]<=t[a]+tol:
                            count[k,j,2+u]+=1
                            b+=1
    return count

def setup(b):
    ref=[];start=[]
    for row in b.rows:
        z=[]
        for k in range(3):
            z.append(len(ref))
            ref+=sorted(t for c,t in row['truth'] if c==k)
        start.append(z+[len(ref)])
    times=np.array([r['duration'] for r in b.meta['rows']])
    pure=np.array([not row['truth'] for row in b.rows])
    x=b.x.astype('f8')
    strength=np.minimum(1,np.maximum(x[:,[0,12,30]],x[:,[6,18,24]]*[.54,1.,1.]))
    b.args=(np.array(b.times),np.array(b.bounds),np.array(ref,dtype='f8'),np.array(start),times,pure)
    b.strength=np.ascontiguousarray(strength)
    b.negative=times[pure].sum()/60
    b.total=times.sum()/60
    return b

def cells(sets,p,cuts):
    return [sweep(*b.args,np.ascontiguousarray(u.astype('f8')),b.strength,cuts) for b,u in zip(sets,p)]
def reduce(count,b):
    y,n,t,s,false=count.T
    macro=lambda a:float((2*a/np.maximum(1,y+n)).mean())
    return dict(seconds=float(60*b.total),negativeSec=float(60*b.negative),
            macro=macro(t),strictMacro=macro(s),micro=float(2*t.sum()/max(1,y.sum()+n.sum())),
            negativeRate=float(false.sum()/max(.0001,b.negative)),counts=count.tolist())
def find(banks,probs,spec=None):
    if spec is not None:
        cuts=np.array([spec],dtype='f8')
    else:
        cuts=np.repeat(np.arange(1,40,dtype='f8')[:,None]/40,3,axis=1)
    data=cells(banks,probs,cuts)
    def combined(g):
        return g[0,:,None,None]+g[1,None,:,None]+g[2,None,None,:]
    first,broad,noise,select=data
    def macro(d):return combined(2*d[:,:,2]/np.maximum(1,d[:,:,0]+d[:,:,1]))/3
    a,b=macro(first),macro(broad)
    f=combined(2*select[:,:,2])/np.maximum(1,combined(select[:,:,0]+select[:,:,1]))
    loose=combined(noise[:,:,4])/banks[2].negative
    rate=combined(select[:,:,4])/banks[3].negative
    good=(a>=.93)&(b>=.90)&(loose<=5)&(rate<=5)
    score=f-.005*rate-.0025*loose
    # Failing variants still get an explicit diagnostic operating point
    # with a penalty for missing each guard. They cannot be selected.
    objective=score+1e-9*(a+b)
    if good.any():objective[~good]=-1e8
    else:objective-=4*np.maximum(0,.93-a)+4*np.maximum(0,.90-b)+.02*np.maximum(0,loose-5)+.02*np.maximum(0,rate-5)
    indices=np.unravel_index(objective.argmax(),score.shape)
    actual=cuts[indices,np.arange(3)].tolist()
    groups={t.name:reduce(d[np.arange(3),indices,:],t) for d,t in zip(data,banks)}
    return dict(passDev=bool(good[indices]),objective=float(objective[indices]),score=float(score[indices]),cuts=actual,sets=groups)

def evaluate(banks,cal,raw,calraw,method,spec=None):
    basic=[expit(z) for z in raw]
    unscaled=find(banks,basic,spec)
    unscaled['curve']=np.array([[1.,0.]]*3).tolist()
    unscaled['reliability']=reliability(banks[-1].y,basic[-1])
    if spec is not None:return {'fixed':unscaled}
    slope=calibrate(calraw,cal.y)
    prob=[expit(z*slope[:,0]+slope[:,1]) for z in raw]
    result=find(banks,prob)
    result['curve']=slope.tolist()
    result['reliability']=reliability(banks[-1].y,prob[-1])
    return {'natural':unscaled,'platt':result}

def display(key,scores):
    for branch,s in scores.items():
        a,b,n,g=s['sets'].values()
        print(key,branch,'Y' if s['passDev'] else '-',*[round(100*p,2) for p in (a['macro'],b['macro'],g['micro'])],
              round(n['negativeRate'],2),round(g['negativeRate'],2),round(s['score']*100,2),s['cuts'],flush=True)

def main(root,output,ids):
    root=Path(root)
    banks=[setup(Bank(root,name)) for name in dev if name!='calibrate']
    cal=Bank(root,'calibrate')
    summary={'inputs':{b.name:[b.digest,b.target] for b in banks+[cal]},
             'code':sha(Path(__file__).read_bytes()),'models':{}}
    models=summary['models']
    if 'base' in ids:
        lock=read(Path(__file__).parent.parent/'NOISE-CHOICE.json')
        for key in ['old','signal','initial','twice28i8']:
            if key=='signal':
                base=[signal(b.x).astype('f8') for b in banks]
                value=find(banks,base,lock['cuts'][key])
                value['reliability']=reliability(banks[-1].y,base[-1])
                scores={'fixed':value}
            else:
                w=None
                if key!='old':
                    filename,field,ref=('broad','both28','first') if key=='initial' else ('noise','twice28','network')
                    file=(root.parent/(filename+'-net.json')).read_bytes()
                    assert sha(file)==lock['source'][ref]
                    m=json.loads(file)['models'][field]
                    w=m['scale8']*np.floor(.5+np.array(m['weights'])/m['scale8'])
                z=[oldlogits(b.x,w).astype('f8') for b in banks]
                scores=evaluate(banks,cal,z,None,key,lock['cuts'][key])
            display(key,scores)
            models[key]={'scores':scores}
    for key in ids:
        if key=='base':continue
        path=root/(key+'-trainmodel.json')
        net=read(path)
        exact=encode(net,'f32')
        p=expit(logits(banks[-1].x,exact))
        for kind in ['i8','f16','f32']:
            m=encode(net,kind)
            z=[logits(b.x,m) for b in banks]
            s=evaluate(banks,cal,z,logits(cal.x,m),key)
            err=np.abs(expit(z[-1])-p)
            name=key+'-'+kind
            display(name,s)
            models[name]={'scores':s,'source':sha(path.read_bytes()),'size':m['bytes'],'digest':m['digest'],
                          'max':float(err.max()),'mean':float(err.mean()),'flips':int(((expit(z[-1])>=.5)!=(p>=.5)).sum())}
    store(root/(output+'.json'),summary)
if __name__=='__main__':main(*sys.argv[1:3],sys.argv[3:])
