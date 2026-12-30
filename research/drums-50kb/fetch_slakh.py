"""Slakh2100-redux (Manilow et al. 2019): mixes, mixes without drums, and drum notes.
The archive holds its files in random order, so it is read once as a stream and only the chosen tracks are kept.
usage: python fetch_slakh.py stream DATA [TRACKS] | python fetch_slakh.py build DATA"""
import os
for k in ("OPENBLAS_NUM_THREADS","OMP_NUM_THREADS","MKL_NUM_THREADS"):os.environ[k]="1"
import sys,json,tarfile,urllib.request,time,random
from pathlib import Path
from multiprocessing import Pool
import numpy as np,soundfile as sf,yaml,mido
U='https://huggingface.co/datasets/projectlosangeles/Slakh2100/resolve/main/slakh2100_flac_redux.tar.gz'
SECONDS=120
class Stream:
    """A download that goes on from the same byte when the line drops."""
    def __init__(s):s.n=0;s.f=None;s.fail=0
    def open(s):s.f=urllib.request.urlopen(urllib.request.Request(U,headers={'User-Agent':'python-urllib','Range':f'bytes={s.n}-'}),timeout=60)
    def read(s,k):
        while 1:
            try:
                if s.f is None:s.open()
                b=s.f.read(k);s.n+=len(b);s.fail=0;return b
            except Exception as e:
                s.f=None;s.fail+=1;print('reopen at',s.n,repr(e)[:100],flush=True)
                if s.fail>6:raise
                time.sleep(15*s.fail)
def chosen(n):
    ids=[i for i in range(1,1501)];random.Random(20261230).shuffle(ids);return {f'Track{i:05d}' for i in ids[:n]}
def stream(D,n):
    want=chosen(n);src=Stream();t0=time.time();k=0;last=0;R=D/'slakh/raw'
    T=tarfile.open(fileobj=src,mode='r|gz',bufsize=1<<20)
    for m in T:
        T.members=[]
        if time.time()-last>30:last=time.time();print(round(src.n/1e9,1),'GB',k,'files',round(last-t0),'s',flush=True)
        p=Path(m.name).parts
        if len(p)<4 or p[1]!='train' or p[2] not in want or not m.isfile():continue
        if '..' in p or p[-1]=='all_src.mid':continue
        o=R/p[2]/'_'.join(p[3:]);o.parent.mkdir(parents=True,exist_ok=True);o.write_bytes(T.extractfile(m).read());k+=1
    print('done',k,'files',round(time.time()-t0),'s')
def notes(path):
    t=0;out=[]
    for m in mido.MidiFile(str(path)):
        t+=m.time
        if m.type=='note_on' and m.velocity>0:out.append((t,m.note,m.velocity))
    return out
def one(a):
    d,D=a;name=d.name
    try:
        meta=yaml.safe_load((d/'metadata.yaml').read_text());ids=[k for k,v in meta['stems'].items() if v.get('is_drum')]
        mix,sr=sf.read(d/'mix.flac',dtype='float32');dr=np.zeros_like(mix);ev=[];kits=[]
        for i in ids:
            if not (d/f'stems_{i}.flac').exists():continue
            x,_=sf.read(d/f'stems_{i}.flac',dtype='float32');n=min(len(x),len(dr));dr[:n]+=x[:n];ev+=notes(d/f'MIDI_{i}.mid');kits.append(meta['stems'][i].get('plugin_name','?'))
        # the busiest stretch of drums
        c=np.concatenate([[0],np.cumsum(dr.astype(np.float64)**2)]);L=min(len(mix),SECONDS*sr);a=np.arange(0,len(mix)-L+1,sr);s=int(a[np.argmax(c[a+L]-c[a])]);t0=s/sr
        import shutil;shutil.rmtree(d)   # the full track is no longer needed, only the cut-out is kept
        cut=slice(s,s+L);rest=(mix-dr)[cut];r=lambda x:float(np.sqrt(np.mean(x**2)))
        sf.write(D/f'slakh/mix/{name}.flac',mix[cut],sr);sf.write(D/f'slakh/nodrums/{name}.flac',np.clip(rest,-1,1),sr);sf.write(D/f'slakh/drums/{name}.flac',np.clip(dr[cut],-1,1),sr)
        return dict(name=name,sr=sr,kits=kits,rms=[r(mix[cut]),r(dr[cut]),r(rest)],events=sorted((round(t-t0,4),k,v) for t,k,v in ev if t0<=t<t0+L/sr))
    except Exception as e:return dict(name=name,error=repr(e)[:200])
if __name__=='__main__':
    D=Path(sys.argv[2])
    if sys.argv[1]=='stream':stream(D,int(sys.argv[3]) if len(sys.argv)>3 else 320)
    else:
        [(D/'slakh'/k).mkdir(parents=True,exist_ok=True) for k in('mix','nodrums','drums')]
        ds=[d for d in sorted((D/'slakh/raw').iterdir()) if (d/'metadata.yaml').exists() and (d/'mix.flac').exists()]
        with Pool(4) as p:rows=list(p.imap_unordered(one,[(d,D) for d in ds],4))
        ok=sorted([r for r in rows if 'error' not in r],key=lambda r:r['name']);json.dump(ok,open(D/'slakh/index.json','w'))
        print('kept',len(ok),'with drums',sum(bool(r['kits']) for r in ok),'errors',[r for r in rows if 'error' in r][:3])
