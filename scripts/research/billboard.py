"""Prepare the CC0 McGill Billboard v2 timing and chroma features.

Only timestamps for named form blocks survive the annotation reader.
Coefficient files are numeric research inputs. There is no audio, note
sequence, or chord transcription in the report or in the game.
"""
import csv,hashlib,io,json,re,sys,tarfile
from pathlib import Path
import numpy as np
root=Path(sys.argv[1])
output=root/'compact'
output.mkdir(exist_ok=True)
def source(name,expected):
    path=root/('billboard-2.0-'+name)
    with path.open('rb') as f:
        assert hashlib.file_digest(f,'sha256').hexdigest()==expected
    return path
spec=source('chordino.tar.xz','ad115a9a6bdc88e6dad73512e434461d78c6531638a59e6fded7ee7268b59ca6')
index=source('index.csv','fc39435098814f1a4f1dd5c95c72aff399b648b78f33a59682924dfb9b5280fb')
form=source('salami_chords.tar.gz','a22e32bf24c8a18859ce18427c6501a7a72520185cddd6d882ceb3c61d02ec75')
# Hash each matrix to identify repeated samples independently of orthography.
# No lookup against artist, title, reference boundaries, or game outputs.
records={}
with tarfile.open(spec,mode='r|xz') as a:
    for m in a:
        x=re.fullmatch(r'McGill-Billboard/(\d+)/bothchroma.csv',m.name)
        if not x or not m.isfile():continue
        k=x.group(1)
        assert k not in records
        src=a.extractfile(m).read()
        rows=np.loadtxt(io.BytesIO(src),delimiter=',',usecols=range(1,26),dtype=np.float64)
        assert len(rows)>20 and np.isfinite(rows).all()
        assert np.max(np.abs(rows[:,0]-np.arange(len(rows))*2048/44100))<.00001
        # Chordino BothChromas has 12 bass bins followed by 12 treble bins.
        # The latter are comparable with the 12-bin JAAH input.
        chroma=rows[:,13:25].astype('<f4')
        unique=hashlib.sha256(chroma.tobytes()).hexdigest()
        dest=output/(unique+'.f32')
        if not dest.exists():chroma.tofile(dest)
        records[k]={'id':k,'hash':unique,'frames':len(rows)}
        if len(records)%100==0:print('Feature rows',len(records),flush=True)
dates={int(x['id']):int(x['chart_date'][:4]) for x in csv.DictReader(index.open()) if x.get('title')}
with tarfile.open(form) as a:
    for m in a:
        x=re.fullmatch(r'McGill-Billboard/(\d+)/salami_chords.txt',m.name)
        if not x or not m.isfile():continue
        k=x.group(1)
        lines=a.extractfile(m).read().decode(errors='replace').splitlines()
        starts=[]
        for s in lines:
            fields=s.partition('|')[0].strip().split(maxsplit=1)
            if len(fields)!=2 or not fields[0][:1].isdigit():continue
            kind=fields[1].split(',')[0].strip()
            if kind.lower() in ('silence','end','fadeout'):continue
            if re.fullmatch(r"[A-Za-z][0-9']*",kind) or kind.lower() in {'outro','solo','verse','chorus','refrain'}:
                starts.append(float(fields[0]))
        assert starts==sorted(starts) and k in records and int(k) in dates
        records[k].update(decade=(dates[int(k)]//10)*10,starts=starts[1:])
assert len(records)==890 and all('starts' in x for x in records.values())
(output/'index.json').write_text(json.dumps([records[k] for k in sorted(records)]))
print('Samples, unique inputs, internal form starts',len(records),len({x['hash'] for x in records.values()}),sum(len(x['starts']) for x in records.values()))
