"""Private preparation of the isolated CC0 lab probes. Offline and read-only
with respect to originals. No catalog paths, identifiers, labels or rates
enter the recognition code. A bank is a single group, not many examples.
"""
import io, json, hashlib, sys, os, re
from pathlib import Path
import numpy as np
import soundfile as sf
import soxr
from scipy import signal
from kit_archive import read7

def sha(buf):
    return hashlib.sha256(buf).hexdigest()

def store(path, result):
    raw=(json.dumps(result,allow_nan=False,separators=(',',':'))+'\n').encode()
    path.open('xb').write(raw)
    Path(str(path)+'.seal').open('x').write(sha(raw)+'\n')

def read(path):
    path=Path(path)
    buf=path.read_bytes()
    if sha(buf)!=Path(str(path)+'.seal').read_text().strip():raise ValueError('Seal mismatch')
    return json.loads(buf)

def original(root,blob):
    assert re.fullmatch('[a-f0-9]{40}',blob)
    raw=(root/'cc0'/blob).read_bytes()
    assert hashlib.sha1(b'blob '+str(len(raw)).encode()+b'\0'+raw).hexdigest()==blob
    return raw

def mono48(buf):
    with sf.SoundFile(io.BytesIO(buf)) as fp:
        assert 8000<=fp.samplerate<=192000 and 1<=fp.channels<=8
        data=fp.read(frames=fp.samplerate*6,dtype='float32',always_2d=True)
        wave=data.mean(axis=1)
        if fp.samplerate!=48000:wave=soxr.resample(wave,fp.samplerate,48000,quality='HQ')
    assert np.isfinite(wave).all()
    # Discard recording pad before the excitation, leaving 12 ms of air.
    count=len(wave)//240
    power=np.mean(wave[:count*240].reshape(count,240)**2,axis=1)
    assert power.max()>1e-12
    start=max(0,int(np.argmax(power>power.max()*.035**2))*240-576)
    v=wave[start:start+62400].copy()
    assert len(v)>240
    v/=np.max(np.abs(v))
    v[-240:]*=np.linspace(1,0,240)
    return v

def audit(signals,rows):
    # Compare onsets across folds despite different gain, sign, sample
    # rate or leading pad. Maximum normalized correlation with 20 ms lag.
    n=768;lag=120
    x=np.stack([np.pad(signal.resample_poly(v[:8*n],1,8)[:n],(0,n-len(v[:8*n:8]))) for v in signals])
    x-=x.mean(axis=1,keepdims=True)
    x/=np.linalg.norm(x,axis=1,keepdims=True)+1e-12
    spectra=np.fft.rfft(x,n=2*n,axis=1)
    pairs=[]
    for i,z in enumerate(spectra):
        keys=[j for j in range(i) if rows[i]['fold']!=rows[j]['fold']]
        if not keys:continue
        cross=np.abs(np.fft.irfft(spectra[keys]*z.conj(),n=2*n,axis=1))
        values=np.maximum(cross[:,:lag+1].max(axis=1),cross[:,-lag:].max(axis=1))
        pairs.extend((float(c),i,j) for c,j in zip(values,keys))
    return {'pairs':len(pairs),'top':sorted(pairs,reverse=True)[:12],'flags':[x for x in pairs if x[0]>.975]}

if __name__=='__main__':
    os.umask(0o077)
    root,dest=map(Path,sys.argv[1:3])
    dest.mkdir(exist_ok=True,parents=True)
    spec=Path(__file__).with_name('banks.json')
    assert sha(spec.read_bytes())=='a42569e2e4ff7274ee33ecb0b16e565f92b8e03c0ac04031b6e692b59fc42456'
    rows=[];signals=[]
    banks=json.loads(spec.read_bytes())
    for name,b in banks.items():
        assert b['license']=='CC0-1.0'
        if name=='free':
            a=root/'free.7z'
            assert sha(a.read_bytes())==b['archive']
            archive=dict(read7(a))
        else:
            rights=original(root,b['licenseGit'])
            assert b'CC0 1.0 Universal' in rights or (name=='sonic' and b'placed in the public domain via the Creative Commons 0 License' in rights)
        for t in b['items']:
            if name=='free':
                buf=archive[t['path']]
                assert sha(buf)==t['blob']
            else:buf=original(root,t['blob'])
            assert len(buf)==t['bytes']
            v=mono48(buf)
            key=sha(v)
            p=dest/(key+'.f32')
            if p.exists():assert sha(p.read_bytes())==key
            else:p.open('xb').write(v.tobytes())
            rows.append(dict(bank=name,fold=b['fold'],kind=t['kind'],key=key,length=len(v),blob=t['blob']))
            signals.append(v)
        print(name,len(rows),flush=True)
    assert len(set(t['key'] for t in rows))==len(rows)
    check=audit(signals,rows)
    print(check)
    assert not check['flags'],'Review candidate duplicate across reserved groups'
    store(dest/'inventory.json',dict(manifest=sha(spec.read_bytes()),code=sha(Path(__file__).read_bytes()),rows=rows,audit=check,
       soundfile=sf.__version__,libsndfile=sf.__libsndfile_version__,soxr=soxr.__version__,numpy=np.__version__))
