"""Additional CC0 single snare / cymbal excitations for training only.
Use a single supplier wholly inside one split and verify also against older banks.
No networking, no music and no redistribution. See PROTOCOL.md.
"""
from pathlib import Path
import sys, json
from stock import validate, sha, read, store, audit, local
import numpy as np

source=Path(__file__).with_name('excitation.json')
assert sha(source.read_bytes())=='332cf2eb957a49672377e67015d8076134d83e6e412a99127a57577f996e2273'
catalog=json.loads(source.read_text())
assert catalog['fold']=='train' and catalog['license']=='CC0-1.0'

def run(raw,old,extended,out,readone=local):
    validate(catalog,(raw/catalog['licenseGit']).read_bytes())
    out.mkdir(exist_ok=True,mode=0o700)
    signals=[];joined=[]
    archives={}
    for group,folder in (('initial',old),('extended',extended)):
        ix=folder/'inventory.json'
        archives[group]=sha(ix.read_bytes())
        for row in read(ix)['rows']:
            v=(folder/(row['key']+'.f32')).read_bytes()
            assert sha(v)==row['key']
            signals.append(np.frombuffer(v,dtype='<f4'))
            joined.append(row)
    start=len(joined)
    for rec,v in zip(catalog['items'],readone(raw,out,catalog),strict=True):
        assert rec['kind'] in ('cymbals','snare')
        key=sha(v)
        dest=out/(key+'.f32')
        if dest.exists():assert sha(dest.read_bytes())==key
        else:dest.open('xb').write(v.tobytes())
        signals.append(v)
        joined.append(dict(bank='vcsl',fold='train',kind=rec['kind'],key=key,
                           length=len(v),blob=rec['blob']))
    for col in ('blob','key'):
        assert len(set(t[col] for t in joined))==len(joined)
    stats=audit(signals,joined)
    assert not stats['flags']
    print('instruments',len(joined),'new',len(joined)-start,'pairs',stats['pairs'],'max',stats['top'][0][0])
    store(out/'inventory.json',dict(manifest=sha(source.read_bytes()),code=sha(Path(__file__).read_bytes()),
          previous=archives,rows=joined[start:],audit=stats))
if __name__=='__main__':run(*map(Path,sys.argv[1:5]))
