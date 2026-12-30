"""CPU-only generated-control training. No web, teacher or waveform imports.
Run with OPENBLAS_NUM_THREADS=1. Model files *stay outside* the app until a
variant passes the validation comparison, size and playback checks.
"""
from pathlib import Path
import numpy as np
import sys, json, hashlib, platform

def digest(data):
    return hashlib.sha256(data).hexdigest()

def load(path, fold):
    raw = Path(path).read_bytes()
    assert digest(raw) == Path(str(path)+'.seal').read_text().strip()
    data = json.loads(raw)
    assert data['fold'] == fold
    seeds = [x['seed'] for x in data['rows']]
    assert seeds == list(range(401,497) if fold=='train' else range(601,633))
    return data['rows'], digest(raw)

def stack(rows, field):
    data = np.asarray([a for r in rows for a in r[field]], dtype=np.float64)
    assert (data.shape[1] == 44 and np.isfinite(data).all())
    return data[:, :-3], data[:, -3:]

def sigmoid(x):
    return 1/(1+np.exp(-np.clip(x,-40,40)))

def fit(rows, valid, field, width, mask=None):
    rng = np.random.default_rng(45102)
    x, y = stack(rows, field)
    xv, yv = stack(valid, field)
    if mask is not None:
        y, yv = y[:,mask], yv[:,mask]
    # Per-class weighting is estimated once from the training signals.
    pos = y.sum(axis=0)
    weights = np.minimum(4,np.sqrt((len(y)-pos)/pos))
    cols = y.shape[1]
    shapes = [(x.shape[1],width),(width,), (width,cols),(cols,)] if width else [(x.shape[1],cols),(cols,)]
    params = [rng.normal(0,.17,size=s) if len(s)>1 else np.zeros(s) for s in shapes]
    velocity, rms = [[np.zeros_like(p) for p in params] for _ in range(2)]
    def forward(data, theta):
        if width:
            h = np.tanh(data@theta[0]+theta[1])
            return h,sigmoid(h@theta[2]+theta[3])
        return data,sigmoid(data@theta[0]+theta[1])
    step,best,checkpoint,epoch_best = 0,np.inf,None,0
    history=[]
    for epoch in range(60):
        order = rng.permutation(len(x))
        for lo in range(0,len(order),144):
            batch=order[lo:lo+144]
            u,t=x[batch],y[batch]
            h,z=forward(u,params)
            dz = (z-t)*(1+(weights-1)*t)/len(u)
            grad=[h.T@dz,dz.sum(axis=0)]
            if width:
                g = (dz@params[2].T)*(1-h*h)
                grad=[u.T@g,g.sum(axis=0)]+grad
            step+=1
            for j,(p,g) in enumerate(zip(params,grad)):
                if p.ndim>1:
                    g+=.00028*p
                velocity[j]=.9*velocity[j]+.1*g
                rms[j]=.999*rms[j]+.001*g*g
                lr=.008*(1-.65*epoch/60)
                p-=lr*velocity[j]/(1-.9**step)/(np.sqrt(rms[j]/(1-.999**step))+1.e-8)
        _,z=forward(xv,params)
        loss=-np.mean(yv*weights*np.log(z+1.e-12)+(1-yv)*np.log(1-z+1.e-12))
        if epoch%5==0:history.append([epoch+1,loss])
        if loss < best:
            best=loss
            epoch_best=epoch+1
            checkpoint=[p.copy() for p in params]
    _,test=forward(xv,checkpoint)
    flat=np.concatenate([p.ravel() for p in checkpoint])
    def branch(a):
        u,rows=0,[]
        for s in shapes:
            k=u+np.prod(s)
            rows.append(a[u:k].reshape(s))
            u=k
        _,v=forward(xv,rows)
        e=np.abs(test-v)
        return {'maxAbs':float(e.max()),'meanAbs':float(e.mean()),'flipsAtHalf':int(((test>=.5)!=(v>=.5)).sum())}
    scale=np.max(np.abs(flat))/127
    variants={'float32':flat.astype('f4').astype('f8'),'float16':flat.astype('f2').astype('f8'),'int8':np.rint(flat/scale)*scale}
    return {'width':width,'channels':cols,'count':int(len(x)),'valid':len(xv),'events':pos.astype(int).tolist(),
            'best':best,'epoch':epoch_best,'validationLoss':history,'weights':flat.tolist(),
            'precision':{k:branch(a) for k,a in variants.items()},'scale8':scale}

if __name__=='__main__':
    root,dest=sys.argv[1:3]
    rows,train_id=load(root+'-train-target.json','train')
    valid,valid_id=load(root+'-validation-target.json','validation')
    extra_id=None
    if len(sys.argv)>3:
        extra_id=[]
        for path in sys.argv[3:]:
            extra,part_id=load(path,'train')
            extra_id.append(part_id)
            rows.extend(extra)
    models={}
    for key,field,width in [('logistic','wide',0),('shared','wide',14),('basic','basic',14)]:
        models[key]=fit(rows,valid,field,width)
        print(key,models[key]['count'],models[key]['best'],models[key]['precision'],flush=True)
    for k in range(3):
        models['independent'+str(k)]=fit(rows,valid,'wide',6,[k])
    data={'augmentation':extra_id,'training':train_id,'validation':valid_id,'code':digest(Path(__file__).read_bytes()),'numpy':np.__version__,
          'python':platform.python_version(),'seed':45102,'models':models}
    with open(dest,'x') as out:
        json.dump(data,out,allow_nan=False)
    print('model',digest(Path(dest).read_bytes()))
