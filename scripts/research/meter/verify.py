"""Reproduce the license filter and confirm the six local MP3 fingerprints."""
import csv, hashlib, io, json, sys, zipfile
from pathlib import Path
src=Path(__file__).parent
root=Path(sys.argv[1])/'meter'
names=json.loads((src/'catalog.json').read_text())
tables={}
n=0
for split in ('test','train','val'):
    with (root/(split+'.csv')).open(encoding='utf-8-sig',newline='') as f:
        for x in csv.DictReader(f):
            if not x['filename'].startswith('/FMA/'):
                continue
            key=str(int(Path(x['filename']).stem)).zfill(6)
            if key in tables:
                assert tables[key]==x['meter']
            tables[key]=x['meter']
            n+=1
assert n==851 and len(tables)==849
archive=root/'fma_metadata.zip'
with archive.open('rb') as f:
    assert hashlib.file_digest(f,'sha1').hexdigest()=='f0df49ffe5f2a6008d7dc83c6915b31835dfe733'
allowed={'Public Domain':'http://creativecommons.org/licenses/publicdomain/',
         'CC0 1.0 Universal':'http://creativecommons.org/publicdomain/zero/1.0/'}
matched=set()
eligible=set()
with zipfile.ZipFile(archive) as z:
    with z.open('fma_metadata/tracks.csv') as t:
        reader=csv.reader(io.TextIOWrapper(t,encoding='utf-8-sig'))
        keys=[a+'_'+b for a,b in zip(next(reader),next(reader))]
        next(reader)
        for line in reader:
            k=line[0].zfill(6)
            if k not in tables:
                continue
            matched.add(k)
            lic=line[keys.index('track_license')]
            if lic in allowed:
                eligible.add(k)
                assert names[k]['license']==lic and names[k]['artist']==line[keys.index('artist_name')]
                assert names[k]['genre']==line[keys.index('track_genre_top')]
    assert len(matched)==848 and eligible==set(names)
    seen=set()
    with z.open('fma_metadata/raw_tracks.csv') as t:
        for x in csv.DictReader(io.TextIOWrapper(t,encoding='utf-8-sig')):
            k=x['track_id'].zfill(6)
            if k not in names:
                continue
            assert allowed[names[k]['license']]==x['license_url']
            assert x['track_url'].replace('http://','https://')+'/'==names[k]['url']
            assert not x['track_copyright_p'] and not x['track_copyright_c']
            seen.add(k)
    assert seen==eligible
paths=sorted((root/'waves').glob('*.mp3'))
assert sorted(eligible)==[p.stem for p in paths]
for p in paths:
    assert hashlib.sha256(p.read_bytes()).hexdigest()==names[p.stem]['sha256']
    print(p.stem,names[p.stem]['artist'],names[p.stem]['license'])
print('Rows, distinct, with metadata, included',n,len(tables),len(matched),len(eligible))
