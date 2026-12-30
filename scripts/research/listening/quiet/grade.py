"""Event-level development objective and operating curves, with no test access.
Grade every attack, including absent proposals. Validation has no fitting except
threshold selection. The separate calibration bank fits probability scaling.
"""
import argparse, base64, json, struct
from pathlib import Path
import numpy as np
from scipy.special import expit
from local import Lab, dev, here, read, sha, store, infer, layers, previous, priorprob, F
from decision import setup, cells, reduce, reliability, calibrate

def load(root,cache):
    return [setup(Lab(root/'features',cache,k)) for k in dev]

def table(sets,probs,spec=None):
    if spec is not None:
        cut=np.asarray([spec],dtype='f8')
    else:
        # The deployed thresholds and affine parameters are float32.
        seq=np.unique(np.r_[.002,.005,.01,.015,.025,np.arange(1,50)/50,.975,.99])
        cut=np.repeat(seq[:,None],3,1).astype('f4').astype('f8')
    return cut,cells(sets,probs,cut)

def point(sets,probs,spec=None,curves=False):
    cut,data=table(sets,probs,spec)
    def pooled(x):
        return x[0,:,None,None]+x[1,None,:,None]+x[2,None,None,:]
    def macro(d):
        return pooled(2*d[:,:,2]/np.maximum(1,d[:,:,0]+d[:,:,1]))/3
    def score(d):
        y,n,t,s,false=d.transpose(2,0,1)
        p=pooled(t)
        return 2*p/np.maximum(1,pooled(y+n)),p/np.maximum(1,pooled(y)),pooled(false)
    first,broad,kit,dense,noise,strings,stress=data
    a,b=macro(first),macro(broad)
    f,r,u=score(kit)
    h,rh,v=score(dense)
    j,rj,w=score(stress)
    pitched=pooled(noise[:,:,4])/sets[4].negative
    cello=pooled(strings[:,:,4])
    good=(a>=.93)&(b>=.90)&(f>=.85)&(h>=.50)&(rh>=.4)
    guard=(pitched<=5)&(u<=20)&(v<=44)&(cello<=124)&(w<=135)
    # Require margin against melodic leakage. For secondary selection favor
    # typed snare performance above chance even on the more difficult panel.
    sn=kit[1,None,:,None,:].astype('f8')
    sp=sn[...,2]/np.maximum(1,sn[...,1])
    sr=sn[...,2]/np.maximum(1,sn[...,0])
    sd=dense[1,None,:,None,:].astype('f8')
    sf=2*sd[...,2]/np.maximum(1,sd[...,0]+sd[...,1])
    base=(.34*f+.18*h+.15*j+.08*rh+.06*rj+.08*sf+.07*sr+.09*sp+.04*(a+b)
        -.0015*u-.00065*v-.00045*cello-.00024*w-.002*pitched)
    low=lambda x:np.maximum(0,x)
    margins=1.5*low(.86-f)+.3*low(.84-sp)+.3*low(.82-sr)+1.*low(.934-a)+.8*low(.905-b)
    penalty=4*low(.93-a)+4*low(.90-b)+2*low(.85-f)+.8*low(.50-h)+.8*low(.4-rh)
    penalty+=.008*low(u-20)+.004*low(v-44)+.004*low(cello-124)+.003*low(w-135)+.02*low(pitched-5)
    objective=base-margins-penalty
    if np.any(good&guard):
        objective[~(good&guard)]=-1e8
    elif np.any(guard):
        objective[~guard]=-1e8
    indices=np.unravel_index(objective.argmax(),objective.shape)
    actual=cut[indices,np.arange(3)].tolist()
    values={b.name:reduce(d[np.arange(3),indices,:],b) for d,b in zip(data,sets)}
    result=dict(ok=bool(good[indices]&guard[indices]),core=bool(good[indices]),
            score=float(objective[indices]),cuts=actual,sets=values)
    if curves:result.update(grid=cut[:,0].tolist(),pr=[d.tolist() for d in data])
    return result

def display(key,s):
    a,b,f,h,o,c,j=s['sets'].values()
    def neg(g):return sum(r[-1] for r in g['counts'])
    def recall(g):return sum(r[2] for r in g['counts'])/sum(r[0] for r in g['counts'])
    def sn(g):
        y,n,t,_,_=g['counts'][1]
        return t/max(1,n),t/max(1,y)
    vals=[a['macro'],b['macro'],f['micro'],*sn(f),h['micro'],recall(h),j['micro'],recall(j)]
    print(key,'Y' if s['ok'] else '-',round(s['score']*100,2),*[round(100*p,2) for p in vals],
          '/',*[neg(g) for g in [f,h,o,c,j]],'/',*[round(v,4) for v in s['cuts']],flush=True)

def encode(net,kind):
    # Independent mask vs global features. Little-endian, signed row matrices.
    mask=np.zeros(F,dtype='u1')
    mask[net['inputs']]=1
    return (bytes([['tanh','relu','silu'].index(net['activation']),len(net['hidden']),*net['hidden']])
            +np.packbits(mask,bitorder='little').tobytes()+b''.join(d for a,b,d in layers(net,kind)))

def pack(net,s,kind='i8'):
    # Model file contains all calibration constants, thresholds, input
    # selectors, scales and dimensions. No platform-specific padding.
    buf=b'SDQ4'+bytes([['i8','f16','f32'].index(kind),1])+encode(net,kind)
    buf+=np.asarray(s['curve'],dtype='<f4').tobytes()+np.asarray(s['cuts'],dtype='<f4').tobytes()
    return envelope(buf)

def envelope(buf):
    wire=dict(digest=sha(buf),data=base64.b64encode(buf).decode())
    return wire,len(buf),len((json.dumps(wire,separators=(',',':'))+'\n').encode())

def evaluate(sets,z,branch,curves=False):
    banks,cal=sets[:-1],sets[-1]
    slope=np.asarray([[1,0]]*3) if branch=='natural' else calibrate(z[-1],cal.y)
    prob=[expit(t*slope[:,0]+slope[:,1]) for t in z[:-1]]
    value=point(banks,prob,curves=curves)
    value['curve']=slope.tolist()
    value['reliability']={b.name:reliability(b.y,p) for b,p in zip(banks,prob)}
    return value

def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('root',type=Path)
    p.add_argument('cache',type=Path)
    p.add_argument('out')
    p.add_argument('keys',nargs='+')
    p.add_argument('--precision',default='i8')
    p.add_argument('--scaling',default='platt,natural')
    p.add_argument('--curves',action='store_true')
    a=p.parse_args()
    sets=load(a.root,a.cache)
    report=dict(inputs={b.name:[b.source,b.target] for b in sets},models={},
        code={f:sha((here/f).read_bytes()) for f in ['local.py','grade.py','../percussion/decision.py']})
    for key in a.keys:
        if key=='ref':
            p=[priorprob(b) for b in sets[:-1]]
            _,curve,cuts=previous()
            result=point(sets[:-1],p,cuts)
            result['curve']=curve.tolist()
            result['reliability']={b.name:reliability(b.y,u) for b,u in zip(sets[:-1],p)}
            report['models'][key]=result
            display(key,result)
            if a.curves:
                c,z=table(sets[:-1],p)
                result.update(grid=c[:,0].tolist(),pr=[t.tolist() for t in z])
            continue
        path=a.root/(key+'-net.json')
        net=read(path)
        exact=expit(infer(sets[2].x,net,'f32'))
        for kind in a.precision.split(','):
            z=[infer(b.x,net,kind) for b in sets]
            err=np.abs(expit(z[2])-exact)
            for branch in a.scaling.split(','):
                assert branch in ['natural','platt']
                result=evaluate(sets,z,branch,a.curves)
                wire,n,m=pack(net,result,kind)
                result.update(source=sha(path.read_bytes()),encoding=kind,bytes=n,json=m,sha=wire['digest'],
                    max=float(err.max()),mean=float(err.mean()),flips=int(((expit(z[2])>=.5)!=(exact>=.5)).sum()))
                k=key+'-'+kind+'-'+branch
                display(k,result)
                report['models'][k]=result
    store(a.root/(a.out+'.json'),report)
if __name__=='__main__':main()
