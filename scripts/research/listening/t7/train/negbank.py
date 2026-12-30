"""Decode drumless recordings to 48 kHz mono int16, split by recording identity."""
import pyarrow.parquet as pq,numpy as np,soundfile as sf,soxr,io,glob,hashlib,json,sys,os
from multiprocessing import Pool
def fold(key):
    h=int(hashlib.sha256(('t7'+key).encode()).hexdigest()[:8],16)%100
    return 'train' if h<84 else 'dev' if h<93 else 'blind'
def pcm(b,peak=True):
    x,r=sf.read(b,dtype='float32',always_2d=True);x=x.mean(1)
    if r!=48000:x=soxr.resample(x,r,48000,'HQ')
    p=np.abs(x).max()
    return None if p<1e-3 else (x/p*.9*32767).astype(np.int16)
def work(a):
    kind,key,f,data=a
    try:x=pcm(io.BytesIO(data) if data is not None else data or key if False else (io.BytesIO(data) if data is not None else f['path']))
    except Exception as e:return None
    if x is None or len(x)<48000*2:return None
    return kind,key,f['fold'],x
def jobs():
    t=pq.ParquetFile('data/neg/openmic-train.parquet');n=0
    for b in t.iter_batches(256):
        for name,y,m,d in zip(*[b.column(c).to_pylist() for c in ('filename','true','mask','mp3_bytes')]):
            # Drums judged absent by the annotators and cymbals not judged present.
            if m[6] and y[6]<.12 and not(m[5] and y[5]>.3):yield 'openmic',str(name),{'fold':fold(str(name).split('_')[0])},d
    for p in sorted(glob.glob('data/neg/guitarset/*.wav')):
        pl=os.path.basename(p)[:2]
        yield 'guitar',os.path.basename(p),{'fold':'train' if pl<'04' else 'dev' if pl=='04' else 'blind','path':p},None
    t=pq.ParquetFile('data/neg/vocalset0.parquet');i=0
    for b in t.iter_batches(64):
        for a in b.column('audio').to_pylist():
            k=(a.get('path') or '')
            yield 'vocal',k or str(i),{'fold':fold(k.split('_')[0]) if k else 'train'},a['bytes'];i+=1
if __name__=='__main__':
    out={}
    with Pool(4) as p:
        for r in p.imap_unordered(work,jobs(),8):
            if r:out.setdefault(r[2],[]).append((r[0],r[1],r[3]))
    for f,L in out.items():
        L.sort(key=lambda t:(t[0],t[1]))
        off=np.cumsum([0]+[len(t[2]) for t in L]);np.concatenate([t[2] for t in L]).tofile(f'data/neg-{f}.i16')
        json.dump([[t[0],t[1],int(a),len(t[2])] for t,a in zip(L,off)],open(f'data/neg-{f}.json','w'))
        c={}
        for t in L:c.setdefault(t[0],[0,0]);c[t[0]][0]+=1;c[t[0]][1]+=len(t[2])/48000/3600
        print(f,{k:(v[0],round(v[1],2)) for k,v in c.items()})
    print(sorted({t[1].split('_')[0] for f in out.values() for t in f if t[0]=='vocal'})[:20])
