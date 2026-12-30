"""Audit provenance and source isolation before any development use.
All inputs are CC0 unpitched, single strikes, no recordings in the release.
No feature summaries or examples from reserve sessions enter training.
"""
from pathlib import Path
import json,sys,os
import numpy as np
here=Path(__file__).parent
sys.path.insert(0,str(here.parent/'quiet'))
from stock import validate,convert,audit,sha,read,store

src=here/'contacts.json'
assert sha(src.read_bytes())=='d48da397d1dad8b53a39d9162dd804e59a58b93ac4f4a6a0ebfc929ae80f9653'
catalog=json.loads(src.read_bytes())

def prepare(folder,input_dirs):
    dest=folder/'stock'
    dest.mkdir(exist_ok=True,mode=0o700)
    voices=[];keys=[];original={}
    for path in input_dirs:
        manifest=path/'inventory.json'
        original[path.parent.name+'-'+path.name]=sha(manifest.read_bytes())
        for row in read(manifest)['rows']:
            v=(path/(row['key']+'.f32')).read_bytes()
            assert sha(v)==row['key']
            voices.append(np.frombuffer(v,dtype='<f4'))
            keys.append(row)
    start=len(voices)
    assert start==648
    raw=folder/'cc0'
    for bank,r in catalog.items():
        assert r['license']=='CC0-1.0'
        validate(r,(raw/r['licenseGit']).read_bytes())
        for item in r['items']:
            x=convert(item,(raw/item['blob']).read_bytes(),dest)
            if bank=='sympathy':
                assert item['kind']=='kick' and r['fold']=='blind' and item['category'] in ('symp_80s','symp_60s')
            if item['kind']=='snare':
                assert (item['velocity']=='low')==(item['layer']<=2)
            v=x.astype('<f4').tobytes()
            key=sha(v)
            path=dest/(key+'.f32')
            if path.exists():assert path.read_bytes()==v
            else:path.open('xb').write(v)
            voices.append(x)
            keys.append(dict(bank=bank,fold=r['fold'],key=key,length=len(x),
                **{k:item[k] for k in ('blob','kind','category','velocity','layer','mic','repetition')}))
    for col in ('key','blob'):
        assert len(set(q[col] for q in keys))==len(keys)
    for bank in set(t['bank'] for t in keys):
        assert len({q['fold'] for q in keys if q['bank']==bank})==1
    stats=audit(voices,keys)
    assert not stats['flags']
    print('all',len(keys),'new',len(keys)-start,'pairs',stats['pairs'],'max',stats['top'][0][0])
    store(dest/'inventory.json',dict(manifest=sha(src.read_bytes()),code=sha(Path(__file__).read_bytes()),
        previous=original,rows=keys[start:],audit=stats))

def measures(x):
    # The same peak normalization as the mixture generator. 1 ms bins for
    # attack, cumulative tail mass weighted by squared amplitude. No labels.
    e=np.square(x.astype('f8'))
    bins=np.convolve(e,np.ones(48),mode='same')
    peak=bins.max()
    left=np.argmax(bins>.075**2*peak)
    stop=min(len(x),left+19200)
    high=np.argmax(bins[left:stop])
    def at(f):
        y=np.cumsum(e[left:stop])
        return np.searchsorted(y,f*y[-1])
    power=np.zeros(1537)
    signal=x[max(0,left-240):min(len(x),left+4800)]
    for i in range(0,len(signal)-1439,480):
        power+=np.abs(np.fft.rfft(signal[i:i+1440]*np.hanning(1440),3072))**2
    power/=power.sum()+1e-12
    f=np.fft.rfftfreq(3072,1./48000)
    return dict(attackMs=high/48,middleMs=at(.5)/48,decayMs=(at(.9)-at(.1))/48,
         centroid=(f*power).sum(),lowMid=power[(f>=570)&(f<=840)].sum(),bright=power[f>=4000].sum(),
         crest=np.sqrt(19200/e[left:stop].sum()))

def compare(work):
    index=work/'stock'/'inventory.json'
    rows=read(index)['rows']
    assert len(rows)==124
    results=[];groups={}
    for item in rows:
        if item['fold']=='blind' or item['kind']!='snare':continue
        v=(index.parent/(item['key']+'.f32')).read_bytes()
        assert sha(v)==item['key']
        q=measures(np.frombuffer(v,dtype='<f4'))
        results.append(dict(fold=item['fold'],group=item['category'],strike=item['velocity'],repetition=item['repetition'],
            layer=item['layer'],channel=item['mic'],features=q))
        groups.setdefault((item['category'],item['velocity']),[]).append(list(q.values()))
    for label,values in groups.items():print(*label,len(values),*np.median(values,axis=0).round(4))
    store(work/'velocity.json',dict(source=sha(index.read_bytes()),measures=results))

if __name__=='__main__':
    os.umask(0o077)
    root,prior,extra=map(Path,sys.argv[1:4])
    prepare(root,[prior/'stock',extra/'stock',extra/'material'])
    compare(root)
