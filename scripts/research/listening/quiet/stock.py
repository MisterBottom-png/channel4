"""Join strictly isolated nonmusical calibration recordings to the study.
Local files only, no music, no loops and no redistribution. Each source
has a fold before any experiment. Check all cross-fold joins."""
from pathlib import Path
import sys
import json
import hashlib
import numpy as np
here=Path(__file__).parent
sys.path.insert(0,str(here.parent/'percussion'))
from inventory import read,store,mono48,sha,audit

source=here/'sources.json'
assert sha(source.read_bytes())=='c1a5afef5e68b092d06a933ac146f4f2d5b4f4e5d949d15b71666c13706bdbc1'
catalog=json.loads(source.read_text())

def git(raw):
    return hashlib.sha1(b'blob '+str(len(raw)).encode()+b'\0'+raw).hexdigest()

def validate(record,notice):
    if record['license']=='CC0-1.0':
        assert git(notice)==record['licenseGit']
        assert b'CC0 1.0 Universal' in notice
    else:
        assert record['license']=='Public Domain'
        assert record['repo']=='sfzinstruments/SMDrums'
        assert sha(notice)==record['noticeSHA']
        assert b'Public Domain' in notice and b'Scott McLean' in notice and b'Tod Stillwell' in notice
        assert b'Suleiman Ali'in notice

def convert(record,raw,dest):
    assert git(raw)==record['blob']
    assert len(raw)==record['bytes']
    array=mono48(raw)
    assert np.isfinite(array).all()
    return array

def run(root,old,dest,loader):
    dest.mkdir(exist_ok=True,parents=True,mode=0o700)
    signals=[];joined=[]
    original=read(old/'inventory.json')
    for t in original['rows']:
        b=(old/(t['key']+'.f32')).read_bytes()
        assert sha(b)==t['key']
        signals.append(np.frombuffer(b,dtype='<f4'))
        joined.append(t)
    previous=len(joined)
    seen=set(t['blob'] for t in joined)
    for bank,r in catalog.items():
        note=root/(r.get('licenseGit') or r['noticeSHA'])
        validate(r,note.read_bytes())
        for meta,signal in zip(r['items'],loader(root,dest,r),strict=True):
            ident=meta['blob']
            assert ident not in seen
            seen.add(ident)
            key=sha(signal)
            path=dest/(key+'.f32')
            if path.exists():assert sha(path.read_bytes())==key
            else:path.open('xb').write(signal.tobytes())
            joined.append(dict(bank=bank,fold=r['fold'],kind=meta['kind'],key=key,
                  length=len(signal),blob=ident))
            signals.append(signal)
        print(bank,len(joined)-previous,flush=True)
    assert len(set(z['key'] for z in joined))==len(joined)
    result=audit(signals,joined)
    print(result,flush=True)
    assert not result['flags'],'Possible duplicate across sources'
    store(dest/'inventory.json',dict(manifest=sha(source.read_bytes()),code=sha(Path(__file__).read_bytes()),
          previous=sha((old/'inventory.json').read_bytes()),rows=joined[previous:],audit=result))

def local(root,dest,r):
    for record in r['items']:
        yield convert(record,(root/record['blob']).read_bytes(),dest)

if __name__=='__main__':run(*map(Path,sys.argv[1:4]),local)
