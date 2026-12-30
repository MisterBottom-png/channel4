"""Collect single hits for training mixes.
1) the repo's own training-fold sounds (Rusty, Unruly, VCSL and the other instruments), read at full length;
2) single hits cut out of E-GMD train recordings (43 kits), where no other note is close.
Never touches development or test kits. usage: python shots.py DATA"""
import os
for k in ("OPENBLAS_NUM_THREADS","OMP_NUM_THREADS","MKL_NUM_THREADS"):os.environ[k]="1"
import sys,io,json,random
from pathlib import Path
from multiprocessing import Pool
import numpy as np,soundfile as sf,soxr
from fetch import manifests
from align import notes,MAP
D=Path(sys.argv[1]);SR=48000
def trim(x,maxlen=4.0):
    w=np.abs(x);p=w.max();a=int(np.argmax(w>.03*p));x=x[max(0,a-96):][:int(maxlen*SR)].astype('f4').copy()
    m=len(x)//480;e=np.sqrt(np.square(x[:m*480]).reshape(m,480).mean(1)+1e-12);k=np.flatnonzero(e>1e-3*e.max())
    x=x[:min(len(x),(k[-1]+2)*480)];n=min(960,len(x)//4);x[-n:]*=np.linspace(1,0,n);return x/p
def pinned():
    out=[]
    for group,banks in manifests().items():
        for name,b in banks.items():
            if b.get('fold')!='train' or 'repo' not in b:continue
            for t in b['items']:
                x,sr=sf.read(io.BytesIO((D/'blobs'/t['blob']).read_bytes()),dtype='float32',always_2d=True)
                x=soxr.resample(x.mean(1),sr,SR);p=t['path'].lower();k=t['kind'];cat=t.get('category') or ''
                if k=='cymbals':cat='long' if any(s in p for s in('ride','crash','open','china','splash','rd_','cr_','ho_','sus')) else 'short'
                out.append(dict(x=trim(x),bank=name,kind=k,cat=cat,vel=t.get('velocity') or ''))
    return out
def cut(r):
    A=json.loads((D/'egmd/align.json').read_text())[r['wav']]
    v=[(t+A['shift'],n,s) for t,n,s in notes(D/'egmd'/r['mid']) if n!=44 or s>30];x=None;out=[]
    v.sort();T=[t for t,_,_ in v]
    for i,(t,n,s) in enumerate(v):
        k=MAP.get(n);j=i+1
        after=(T[j] if j<len(v) else float(r['duration']))-t;before=t-(T[i-1] if i else -9)
        need=.16 if k==0 else .2 if k==1 else .3
        if k is None or before<.35 or after<need or s<8 or t<.02:continue
        if x is None:x,sr=sf.read(D/'egmd'/r['wav'],dtype='float32')
        a=int((t-.004)*sr);y=x[a:a+int(min(after-.012,3)*sr)];pre=x[max(0,a-int(.03*sr)):max(1,a-int(.004*sr))]
        if len(y)<.1*sr or np.abs(y).max()<.004 or np.abs(pre).max()>.06*np.abs(y).max():continue
        long=k==2 and n in(46,26,49,55,57,52,51,59,53)
        out.append(dict(x=trim(soxr.resample(y,sr,SR)),bank='egmd:'+r['kit_name'],kind=('kick','snare','cymbals')[k],cat='long' if long else 'short',vel='low' if s<45 else 'high',s=s))
    return out
if __name__=='__main__':
    S=pinned();print('pinned',len(S),flush=True)
    P=json.loads((D/'egmd/pick.json').read_text())
    with Pool(4) as p:E=[y for z in p.imap(cut,P,chunksize=8) for y in z]
    rng=random.Random(5);rng.shuffle(E);cnt={};keep=[]
    for e in E:
        c=(e['bank'],e['kind'],e['cat'],e['vel']);cnt[c]=cnt.get(c,0)+1
        if cnt[c]<=14:keep.append(e)
    S+=keep;off=0;rows=[]
    with open(D/'clips/shots.f32','wb') as f:
        for s in S:x=s.pop('x');f.write(x.astype('<f4').tobytes());rows.append(dict(s,offset=off,n=len(x)));off+=len(x)
    (D/'clips/shots.json').write_text(json.dumps(rows))
    import collections;print('E-GMD cut',len(E),'kept',len(keep),'seconds',off/SR)
    print(collections.Counter((r['bank'].split(':')[0],r['kind'],r['cat'] if r['kind']=='cymbals' else '') for r in rows))
    print('kits with all three',sum(all(any(r['bank']==b and r['kind']==k for r in rows) for k in('kick','snare','cymbals')) for b in {r['bank'] for r in rows}))
