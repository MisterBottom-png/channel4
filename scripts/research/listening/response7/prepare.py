"""Private, offline audit of 50 pre-registered individual test excitations.
This is isolated from analysis. Use local sources indexed by their Git blob
IDs, after the configuration is locked. No download code or copying to Git.
"""
from pathlib import Path
import json
import os
import re
import sys
import xml.etree.ElementTree as ET
import numpy as np
here=Path(__file__).resolve().parent
sys.path.insert(0,str(here.parent/'quiet'))
from stock import read,store,sha,git,audit,convert

registry=here/'reserved-sources.json'
signature='9c6cde86bfc6d0025f80eef005968dbc9cb18491e7722952974e303a07b0a3bf'
assert sha(registry.read_bytes())==signature
catalog=json.loads(registry.read_bytes())


def checked(src,rec):
    raw=(src/rec['blob']).read_bytes()
    assert len(raw)==rec['size'] and git(raw)==rec['blob']
    return raw


def verify(lab,src,dest):
    os.umask(0o077)
    dest.mkdir(mode=0o700,parents=True,exist_ok=True)
    signals=[]; metadata=[]; parents=[]
    for group in ['percussion/stock','quiet/stock','quiet/material','ghost/stock','triple/stock']:
        root=lab/group
        path=root/'inventory.json'
        parents.append(sha(path.read_bytes()))
        for row in read(path)['rows']:
            v=(root/(row['key']+'.f32')).read_bytes()
            assert sha(v)==row['key']
            signals.append(np.frombuffer(v,dtype='<f4'))
            metadata.append({'key':row['key'],'blob':row['blob'],'fold':'archived'})
    assert len(metadata)==968
    start=len(metadata)
    for name,p in catalog.items():
        note=checked(src,p['notice'])
        if name=='plucks':
            assert b'CC0 1.0 Universal' in note and p['license']=='CC0-1.0'
        else:
            doc=ET.fromstring(re.sub(r' xmlns="[^"]+"','',note.decode()))
            assert doc.findtext('name')==p['bank']
            assert doc.findtext('license')==p['license']=='GPL'
            assert doc.findtext('author')==p['by']
            keys={x.text:z.findtext('name') for z in doc.iter('instrument') for x in z.iter('filename')}
        for r in p['items']:
            if name!='plucks':
                assert keys[Path(r['path']).name]==r['source']
            else:
                assert r['source']=='pizzicato' and r['kind']==5
            v=convert({**r,'bytes':r['size']},checked(src,r),dest).astype('<f4')
            key=sha(v.tobytes())
            target=dest/(key+'.f32')
            if target.exists():assert sha(target.read_bytes())==key
            else:
                with target.open('xb') as f:f.write(v.tobytes())
            signals.append(v)
            metadata.append(dict(key=key,blob=r['blob'],fold=name,bank=name,id=r['kind'],soft=r['soft']))
    for column in ('blob','key'):
        assert len(set(m[column] for m in metadata))==len(metadata)
    # Check new against every archive and against both other new sources.
    # Leave all original test recordings inaccessible to the detector.
    examined=audit(signals,metadata)
    assert len(metadata)==start+50
    assert examined['pairs']==50*start+30*8+30*12+8*12
    assert not examined['flags'], 'Duplicate across sources, exclude before evaluation'
    print(len(metadata)-start,examined['pairs'],examined['top'][0][0],len(examined['flags']))
    store(dest/'inventory.json',dict(manifest=signature,code=sha(Path(__file__).read_bytes()),
         ancestors=parents,rows=metadata[start:],pairs=examined['pairs'],maximum=examined['top'][0][0],flags=0))


if __name__=='__main__':verify(*map(Path,sys.argv[1:4]))
