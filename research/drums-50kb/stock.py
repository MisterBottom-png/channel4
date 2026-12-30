"""Turn the downloaded sounds into the 48 kHz stock that triple/mixtures.mjs reads.
Uses the repo's own mono48() so the numbers match the old study.
usage: python stock.py DATA [blind]   (blind = only the kit-reserve sounds)"""
import sys,json,hashlib
from pathlib import Path
here=Path(__file__).resolve().parent
L=here.parents[1]/'scripts/research/listening'
sys.path.insert(0,str(here));sys.path.insert(0,str(L/'percussion'))
from fetch import manifests,git
from inventory import mono48,sha,store
SOURCE=dict(percussion='percussion/banks.json',quiet='quiet/sources.json',material='quiet/excitation.json',ghost='ghost/contacts.json',triple='triple/sources.json')
DEST=dict(percussion='percussion/stock',quiet='quiet/stock',material='quiet/material',ghost='ghost/stock',triple='triple/stock')
def run(data,only=None):
    from concurrent.futures import ProcessPoolExecutor
    with ProcessPoolExecutor(4) as ex:
        for group,banks in manifests().items():
            if only=='blind' and group!='triple':continue
            dest=data/'study'/DEST[group];dest.mkdir(parents=True,exist_ok=True)
            jobs=[];rows=[]
            for name,b in banks.items():
                if 'repo' not in b:continue      # 'free' is an old blind set, not needed here
                assert b['license'] in ('CC0-1.0','CC-BY-4.0','Public Domain')
                for t in b['items']:
                    jobs.append((str(data/'blobs'/t['blob']),t['blob'],str(dest)))
                    rows.append(dict(bank=name,fold=b['fold'],blob=t['blob'],**{k:t[k] for k in ('kind','category','velocity','mic','layer','repetition') if k in t}))
            for r,(key,n) in zip(rows,ex.map(convert,jobs,chunksize=8)):r.update(key=key,length=n)
            assert len({r['key'] for r in rows})==len(rows)
            f=dest/'inventory.json'
            for p in (f,Path(str(f)+'.seal')):p.unlink(missing_ok=True)
            store(f,dict(manifest=sha((L/SOURCE[group]).read_bytes()),rows=rows,note='rebuilt from public sources'))
            print(group,len(rows),flush=True)
def convert(job):
    path,blob,dest=job
    raw=Path(path).read_bytes();assert git(raw)==blob
    v=mono48(raw).astype('<f4').tobytes();key=sha(v)
    (Path(dest)/(key+'.f32')).write_bytes(v)
    return key,len(v)//4
if __name__=='__main__':run(Path(sys.argv[1]),*sys.argv[2:])
