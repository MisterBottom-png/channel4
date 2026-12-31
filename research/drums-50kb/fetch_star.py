"""STAR Drums (Zenodo 15690078), training part only: real music whose drums were replaced by 20 other kits, so hit times are exact.
Validation and test are never read: they hold MUSDB18 songs, some of which are also in MDB Drums.
usage: python fetch_star.py DATA texts | python fetch_star.py DATA audio [RUNS_JAMENDO RUNS_ISMIR] | python fetch_star.py DATA original | python fetch_star.py DATA again N"""
import json,sys,struct,zlib,time,random,urllib.request,collections,threading
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor
SIZE=[32212254720]*5+[20066733472];NAMES=['aa','ab','ac','ad','ae','af'];P='https://zenodo.org/api/records/15690078/files/STAR_Drums_full.zip.part-'
CD=181120029591;TOTAL=sum(SIZE);lock=threading.Lock();last=[0.]
def raw(part,a,b):
    for k in range(8):
        with lock:
            w=last[0]+.7-time.time()
            if w>0:time.sleep(w)
            last[0]=time.time()
        try:return urllib.request.urlopen(urllib.request.Request(P+NAMES[part]+'/content',headers={'Range':f'bytes={a}-{b-1}','User-Agent':'python-urllib'}),timeout=90).read()
        except urllib.error.HTTPError as e:time.sleep(65 if e.code==429 else 10)
        except Exception as e:time.sleep(10)
    raise IOError('gave up')
def span(a,b):
    out=b'';base=0
    for i,s in enumerate(SIZE):
        x,y=max(a,base),min(b,base+s)
        if x<y:out+=raw(i,x-base,y-base)
        base+=s
    return out
def listing(D):
    f=D/'star/files.json'
    if not f.exists():
        f.parent.mkdir(parents=True,exist_ok=True);b=span(CD,TOTAL);i=0;out=[]
        while b[i:i+4]==b'PK\1\2':
            m,cs,us,nl,xl,cl,_=struct.unpack('<10xH8xIIHHHH',b[i:i+36]);off=struct.unpack('<I',b[i+42:i+46])[0];nm=b[i+46:i+46+nl].decode();x=b[i+46+nl:i+46+nl+xl];j=0
            while j+4<=len(x):
                t,l=struct.unpack('<HH',x[j:j+4])
                if t==1:
                    v=list(struct.unpack(f'<{l//8}Q',x[j+4:j+4+l//8*8]))
                    if us==0xffffffff:us=v.pop(0)
                    if cs==0xffffffff:cs=v.pop(0)
                    if off==0xffffffff:off=v.pop(0)
                j+=4+l
            out.append((nm,m,cs,us,off));i+=46+nl+xl+cl
        f.write_text(json.dumps(out))
    return json.loads(f.read_text())
def unpack(b,f,base):
    i=f[4]-base;assert b[i:i+4]==b'PK\3\4',f[0];nl,xl=struct.unpack('<HH',b[i+26:i+30]);s=i+30+nl+xl;x=b[s:s+f[2]];x=zlib.decompress(x,-15) if f[1]==8 else x;assert len(x)==f[3];return x
def grab(fs):
    a=min(f[4] for f in fs);b=max(f[4]+f[2]+1024+len(f[0]) for f in fs);x=span(a,min(b,CD));return [(f,unpack(x,f,a)) for f in fs]
def fetch(D,jobs):
    t0=time.time();done=[0,0]
    def go(g):
        todo=[f for f in g if not (D/'star'/f[0].split('/',1)[1]).exists()]
        if todo:
            for f,x in grab(todo):o=D/'star'/f[0].split('/',1)[1];o.parent.mkdir(parents=True,exist_ok=True);o.write_bytes(x);done[1]+=len(x)
        done[0]+=1
        if done[0]%10==0:print(done[0],'of',len(jobs),'runs',round(done[1]/1e9,2),'GB',round(time.time()-t0),'s',flush=True)
    with ThreadPoolExecutor(4) as ex:list(ex.map(go,jobs))
    print('done')
if __name__=='__main__':
    D=Path(sys.argv[1]);F=listing(D);R='STAR_publication/data/training/'
    if sys.argv[2]=='texts':
        groups=[[f for f in F if f[3] and ('/LICENSE/' in f[0] or f[0].endswith('README.txt') and f[0].count('/')==1)],[f for f in F if f[3] and '/scripts/' in f[0]]]+[[f for f in F if f[3] and f[0].startswith(R+s+'/annotation/')] for s in('mtg-jamendo','ismir04')]
        for g in groups:
            for f,x in ([y for f in g for y in grab([f])] if '/LICENSE/' in g[0][0] else grab(g)):o=D/'star'/f[0].split('/',1)[1];o.parent.mkdir(parents=True,exist_ok=True);o.write_bytes(x)
            print(len(g),'texts from',g[0][0].rsplit('/',1)[0])
    elif sys.argv[2]=='original':
        # the untouched recordings of the tracks we already have: real drummers, labels made by a program
        jobs=[]
        for s in('mtg-jamendo','ismir04'):
            have={p.stem.split('_mix_')[0] for p in (D/f'star/data/training/{s}/annotation').glob('*.txt')} & {p.stem.split('_non_drum')[0] for p in (D/f'star/data/training/{s}/audio/non_drum').glob('*.flac')}
            for part in('original_mix','original_drum'):
                g=sorted([f for f in F if f[3] and f[0].startswith(R+f'{s}/audio/{part}/') and f[0].split('/')[-1].split('_original')[0] in have],key=lambda f:f[4]);run=[]
                for f in g:
                    if run and (f[4]-run[-1][4]>4e7 or len(run)>=10):jobs.append(run);run=[]
                    run.append(f)
                if run:jobs.append(run)
        fetch(D,jobs)
    elif sys.argv[2]=='again':
        # shots2.py needs a few mixes per kit once more: those with the most hits that stand alone
        def alone(t):
            v=sorted((float(q[0]),q[1]) for q in (l.split('\t') for l in t.read_text().split('\n')) if len(q)==3);return sum(min(3,a[0]-p[0]+3*(a[1] in('BD','LT','MT','HT'))) for p,a,b in zip(v,v[1:],v[2:]) if a[0]-p[0]>.3 and b[0]-a[0]>.3)
        by=collections.defaultdict(list)
        for f in F:
            if f[3] and f[0].startswith(R) and '/audio/mix/' in f[0]:
                p=D/'star'/f[0].split('/',1)[1];t=p.parents[2]/f'annotation/{p.stem}.txt';i,kit=p.stem.split('_mix_')
                if t.exists() and (p.parents[1]/f'non_drum/{i}_non_drum.flac').exists():by[kit].append((-alone(t),f))
        fetch(D,[[f] for k in sorted(by) for _,f in sorted(by[k])[:int(sys.argv[3])]])
    else:
        jobs=[]
        for s,n in zip(('mtg-jamendo','ismir04'),map(int,sys.argv[3:5] or (60,10))):
            m=sorted([f for f in F if f[3] and f[0].startswith(R+s+'/audio/mix/')],key=lambda f:f[4]);nd={f[0].split('/')[-1].split('_non_drum')[0]:f for f in F if f[3] and f[0].startswith(R+s+'/audio/non_drum/')}
            starts=list(range(0,len(m)-10,10));random.Random(20261230).shuffle(starts)
            for a in starts[:n]:
                g=[f for f in m[a:a+10] if f[0].split('/')[-1].split('_mix')[0] in nd];jobs+=[g,[nd[f[0].split('/')[-1].split('_mix')[0]] for f in g]]
        fetch(D,jobs)
