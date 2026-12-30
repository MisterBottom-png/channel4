"""ENST-Drums (Gillet and Richard 2006, Zenodo 21506051, CC BY-NC-ND 4.0, research only). For the FINAL TEST only.
Reads the archive once and keeps the hand-made labels, the drum mix and the backing music. usage: python fetch_enst.py DATA"""
import sys,tarfile,time,urllib.request,hashlib
from pathlib import Path
import zstandard
U='https://zenodo.org/records/21506051/files/enst_drums_v1_1.tar.zst';MD5='a134f0a34d12eb5317ff3ddd7d07b6db';SIZE=9605631112
class Stream:
    def __init__(s):s.n=0;s.f=None;s.fail=0;s.h=hashlib.md5()
    def read(s,k=-1):
        while s.n<SIZE:
            try:
                if s.f is None:s.f=urllib.request.urlopen(urllib.request.Request(U,headers={'User-Agent':'python-urllib','Range':f'bytes={s.n}-'}),timeout=60)
                b=s.f.read(k)
                if not b:raise IOError('cut off')
                s.n+=len(b);s.h.update(b);s.fail=0;return b
            except Exception as e:
                s.f=None;s.fail+=1;print('reopen at',s.n,repr(e)[:80],flush=True)
                if s.fail>20:raise
                time.sleep(65)
        return b''
D=Path(sys.argv[1])/'enst';src=Stream();t0=time.time();last=0;k=0;skipped={}
T=tarfile.open(fileobj=zstandard.ZstdDecompressor().stream_reader(src,read_size=1<<20),mode='r|')
for m in T:
    T.members=[]
    if time.time()-last>30:last=time.time();print(round(src.n/1e9,2),'GB',k,'files',round(last-t0),'s',flush=True)
    p=Path(m.name).parts
    if not m.isfile() or '..' in p:continue
    if any(q in p for q in('annotation','wet_mix','accompaniment')) or m.name.lower().endswith(('.txt','.pdf','.md')):
        o=D.joinpath(*[q for q in p if q not in('/','.')]);o.parent.mkdir(parents=True,exist_ok=True);o.write_bytes(T.extractfile(m).read());k+=1
    else:q='/'.join(p[-3:-1]);skipped[q]=skipped.get(q,0)+1
while src.read(1<<20):pass
print('done',k,'files',round(time.time()-t0),'s, checksum',src.h.hexdigest()==MD5);print('left out',skipped)
