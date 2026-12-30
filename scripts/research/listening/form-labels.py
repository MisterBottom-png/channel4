"""Private preparation of the original artist-group split. Only structural
annotation fields before the first separator are consumed. No chord data,
title, artist, lyrics or audio exported. Do not pass reference files to
prediction jobs. Keep the existing split, anchor parser and raw times."""
from pathlib import Path
import sys, json, hashlib, tarfile, re, collections
root,out,mode=sys.argv[1:4]
root,out=Path(root),Path(out)
out.mkdir(exist_ok=True,parents=True)
def checked(p,h):
    data=p.read_bytes()
    assert hashlib.sha256(data).hexdigest()==h
    return json.loads(data)
hashes={'train':'d1ef449ad8babe6ad38ba1eb74f645490349b974d6b10279aeb719d7657ce45a',
        'dev':'ff5e415eb6ad0f49684776cf801080cc834a6cd37497b519fcba14976298d645',
        'test':'cd528493a9161eb7f3ff5b93adf23224125a8c2c06b810b6ea8d59e02906c1d0'}
def seal(p,x):
    data=(json.dumps(x,sort_keys=True,separators=(',',':'))+'\n').encode()
    with p.open('xb') as f:f.write(data)
    with (p.parent/(p.name+'.seal')).open('x') as f:f.write(hashlib.sha256(data).hexdigest()+'\n')
def partition(k):return checked(root/'eval'/(k+'.json'),hashes[k])
if mode=='roster':
    seen=set();groups=set()
    for k in hashes:
        rows=partition(k)
        assert not groups.intersection(r['group'] for r in rows)
        groups.update(r['group'] for r in rows)
        for r in rows:
            assert r['hash'] not in seen
            seen.add(r['hash'])
            r.pop('starts')
        seal(out/(k+'.json'),rows)
    assert len(seen)==740
    sys.exit(0)
assert mode in ['fit','score','vocabulary']
groups=['train','dev'] if mode!='score' else ['test']
folds={k:partition(k) for k in groups}
samples={x['id']:x for v in folds.values() for x in v}
vocabulary=collections.Counter()
def classify(name):
    name=name.lower().strip().replace('-',' ').replace('_',' ')
    if name in ['intro','introduction']:return 'intro'
    if name in ['verse','stanza']:return 'verse'
    if name in ['pre chorus','prechorus']:return 'pre-chorus'
    if name in ['chorus','refrain']:return 'chorus'
    if name in ['bridge','middle 8']:return 'bridge'
    if name in ['outro','coda','ending']:return 'outro'
    if name in ['instrumental','solo','instrumental solo','interlude','instrumental break','instrumental interlude'] or name.endswith(' solo'):return 'instrumental'
    return 'unknown'
form=root/'billboard-2.0-salami_chords.tar.gz'
with form.open('rb') as f:assert hashlib.file_digest(f,'sha256').hexdigest()=='a22e32bf24c8a18859ce18427c6501a7a72520185cddd6d882ceb3c61d02ec75'
with tarfile.open(form) as tar:
    for m in tar:
        a=re.fullmatch(r'McGill-Billboard/(\d+)/salami_chords.txt',m.name)
        if not a or not m.isfile() or a[1] not in samples:continue
        row=samples[a[1]]
        pieces=[]
        end=None
        for line in tar.extractfile(m):
            fields=line.partition(b'|')[0].decode(errors='replace').strip().split(maxsplit=1)
            if len(fields)!=2 or not fields[0][:1].isdigit():continue
            t=float(fields[0])
            tokens=[v.strip() for v in fields[1].split(',')]
            kind=tokens[0]
            if kind.lower() in ('silence','end','fadeout'):
                if pieces and pieces[-1]['end'] is None:pieces[-1]['end']=t
                continue
            letter=re.fullmatch(r"[A-Za-z][0-9']*",kind)
            if letter or kind.lower() in {'outro','solo','verse','chorus','refrain'}:
                names=tokens[1:] if letter else tokens
                role='unknown'
                for token in names:
                    if token:vocabulary[token]+=1
                    if classify(token)!='unknown':
                        role=classify(token);break
                if pieces and pieces[-1]['end'] is None:pieces[-1]['end']=t
                pieces.append(dict(start=t,end=None,letter=kind if letter else None,role=role))
        assert [x['start'] for x in pieces[1:]]==row['starts']
        row['pieces']=pieces
if mode=='vocabulary':
    print(vocabulary.most_common(36))
    sys.exit(0)
for k,rows in folds.items():
    print(k,len(rows),collections.Counter(x['role'] for r in rows for x in r['pieces']))
    seal(out/(k+'-ref.json'),rows)
