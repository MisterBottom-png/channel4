"""Take part of E-GMD (CC BY 4.0, Google Magenta) out of the 90 GB zip without downloading all of it.
Only the official train split. The same number of minutes from each of the 43 kits.
usage: python fetch_egmd.py DATA MINUTES_PER_KIT"""
import sys,io,csv,json,zlib,struct,zipfile,random,time,urllib.request
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor
B='https://storage.googleapis.com/magentadata/datasets/e-gmd/v1.0.0/'
U=B+'e-gmd-v1.0.0.zip'
def rng(a,n):
    for i in range(7):
        try:
            r=urllib.request.Request(U,headers={'Range':f'bytes={a}-{a+n-1}'})
            b=urllib.request.urlopen(r,timeout=90).read();assert len(b)==n;return b
        except Exception as e:err=e;time.sleep(1+2*i)
    raise err
class Remote(io.RawIOBase):
    def __init__(s,size):s.size=size;s.p=0;s.tail=rng(size-14_000_000,14_000_000)
    def seekable(s):return True
    def readable(s):return True
    def tell(s):return s.p
    def seek(s,o,w=0):s.p=[0,s.p,s.size][w]+o;return s.p
    def read(s,n=-1):
        if n<0:n=s.size-s.p
        a=s.p-(s.size-len(s.tail));s.p+=n
        return s.tail[a:a+n] if a>=0 else rng(s.p-n,n)
def main(D,minutes):
    out=D/'egmd';out.mkdir(exist_ok=True)
    f=out/'e-gmd.csv'
    if not f.exists():f.write_bytes(urllib.request.urlopen(B+'e-gmd-v1.0.0.csv',timeout=120).read())
    rows=[r for r in csv.DictReader(f.open()) if r['split']=='train' and 15<float(r['duration'])<240]
    size=int(urllib.request.urlopen(urllib.request.Request(U,method='HEAD')).headers['Content-Length'])
    info={i.filename:i for i in zipfile.ZipFile(Remote(size)).infolist()}
    root=next(k for k in info if k.endswith('.wav')).split('/')[0]
    pick=[];r=random.Random(4242)
    for kit in sorted({x['kit_name'] for x in rows}):
        q=[x for x in rows if x['kit_name']==kit];r.shuffle(q);t=0
        while q and t<minutes*60:x=q.pop();pick.append(x);t+=float(x['duration'])
    print(len(pick),'recordings',sum(float(x['duration']) for x in pick)/3600,'hours',flush=True)
    def get(name):
        p=out/name.replace('/','_')
        if p.exists():return
        i=info[f'{root}/{name}'];h=rng(i.header_offset,30);n,e=struct.unpack('<HH',h[26:30])
        b=rng(i.header_offset+30+n+e,i.compress_size)
        d=zlib.decompress(b,-15) if i.compress_type==8 else b
        assert len(d)==i.file_size and zlib.crc32(d)==i.CRC;p.write_bytes(d)
    t0=time.time()
    with ThreadPoolExecutor(24) as ex:
        for k,_ in enumerate(ex.map(get,[x[c] for x in pick for c in ('midi_filename','audio_filename')])):
            if k%500==0:print(k,round(time.time()-t0),'s',flush=True)
    json.dump([dict(x,wav=x['audio_filename'].replace('/','_'),mid=x['midi_filename'].replace('/','_')) for x in pick],open(out/'pick.json','w'))
    print('done',round(time.time()-t0),'s')
main(Path(sys.argv[1]),float(sys.argv[2]))
