"""Turn sound into feature shards for training. Each shard is N x 2 x 72 bytes plus a list of items.
Every item keeps the names of the songs and kits inside it, so splits are always by song and by kit.
usage: python data.py DATA clips|egmd|relabel|mdb|star|staro|slakh|egmdmix|backing [args]"""
import os
for k in ("OPENBLAS_NUM_THREADS","OMP_NUM_THREADS","MKL_NUM_THREADS"):os.environ[k]="1"
import sys,json
from pathlib import Path
from multiprocessing import Pool
import numpy as np,soundfile as sf,torch
import front
from score import mdb_truth
from align import notes,MAP,lag
here=Path(__file__).parent
def enc(x,sr):
    s=front.squash(front.bands(x,sr));return np.clip(np.round(s*220),0,255).astype('u1').transpose(1,0,2)
def start():torch.set_num_threads(1)
def shard(D,name,jobs,fn,chunk=8):
    """fn(job) -> list of (features u8 (n,2,72), events [(t,k,weight)], meta)"""
    out=D/'shards'/name;out.parent.mkdir(exist_ok=True);rows=[];off=0
    with Pool(4,start) as p,open(str(out)+'.u8','wb') as f:
        for res in p.imap(fn,jobs,chunksize=chunk):
            for x,ev,meta in res:
                f.write(x.tobytes());rows.append(dict(a=off,n=len(x),ev=[[round(float(t),4),int(k),round(float(w),2)] for t,k,w in ev],**meta));off+=len(x)
    Path(str(out)+'.json').write_text(json.dumps(rows));print(name,len(rows),'items',round(off/360000,2),'hours',flush=True)
# --- isolated clips and scenes
def f_clip(a):
    path,rows=a;X=np.memmap(path+'.i16',dtype='<i2',mode='r');out=[]
    for r in rows:
        x=X[r['offset']:r['offset']+r['n']].astype('f4')/32767
        if 'tag' in r:ev=[(t,k,1) for k,t in r['tag']['truth']];m=dict(src='clip',kit=r['tag']['kit'],mask=r['tag']['mask'],seed=r['seed'])
        else:ev=[(t,k,1 if g>.02 else .3) for t,k,g in r['events']];m=dict(src='scene',kit=r['kit'],mode=r['mode'])
        out.append((enc(x,48000),ev,m))
    return out
def clips(D,name):
    path=str(D/'clips'/name);rows=json.loads(Path(path+'.json').read_text())
    shard(D,name,[(path,rows[i:i+64]) for i in range(0,len(rows),64)],f_clip,1)
# --- E-GMD
def egmd_events(D,r,shift):
    ev=[];last=[-9]*3
    for t,n,v in sorted(notes(D/'egmd'/r['mid'])):
        k=MAP.get(n);t+=shift
        if k is None or t<0:continue
        if n in(37,39):ev.append((t,1,0));continue     # side stick and clap: neither right nor wrong
        if t-last[k]<.03:continue          # double triggers and hi-hat with cymbal together
        last[k]=t;ev.append((t,k,1 if v>=12 else .4 if v>=6 else 0))
    return ev
def relabel(D):
    """Write the E-GMD labels again without touching the sound features."""
    f=D/'shards/egmd.json';R=json.loads(f.read_text());A={r['id']:(r,s) for _,r,s in egmd_rows(D)}
    for r in R:r['ev']=[[round(float(t),4),int(k),w] for t,k,w in egmd_events(D,*A[r['id']])]
    f.write_text(json.dumps(R));print('relabelled',len(R))
# --- STAR Drums: real music, drums replaced. Slakh: rendered music.
SK=dict(BD=0,SD=1,CHH=2,PHH=2,OHH=2,CRC=2,SPC=2,CHC=2,RD=2,RB=2);SKIP=dict(SS=1,CLP=1,TB=2,CB=2)
KITMAP=json.loads((here/'slakh-kits.json').read_text())['kits']
def tidy(rows):
    """rows (t,k,velocity) -> events with weights, doubles within 30 ms removed"""
    ev=[];last=[-9]*3
    for t,k,v in sorted(rows):
        if v==0:ev.append((t,k,0));continue
        if t-last[k]<.03:continue
        last[k]=t;ev.append((t,k,1 if v>=12 else .4 if v>=6 else 0))
    return ev
def f_star(a):
    m,n,t,name=a;x,sr=sf.read(m,dtype='float32');y,_=sf.read(n,dtype='float32');x=front.mono(x);y=front.mono(y);L=min(len(x),len(y))//480*480;x=x[:L];y=y[:L];rows=[]
    for l in Path(t).read_text().split('\n'):
        c=l.split('\t')
        if len(c)==3:
            if c[1] in SK:rows.append((float(c[0]),SK[c[1]],int(c[2])))
            elif c[1] in SKIP:rows.append((float(c[0]),SKIP[c[1]],0))
    d=x-y;s,p,_,_=lag(d,sr,[r[0] for r in rows if r[2]>25]) if len(rows)>8 else (0,1,0,0);ok=p>.3 and abs(s)<.09;s=s if ok else 0
    ev=tidy([(t+s,k,v) for t,k,v in rows]);kit=Path(m).stem.split('_mix_')[1];q=dict(song=name,kit=kit,shift=round(s,4),peak=round(p,3))
    return ([(enc(x,sr),ev,dict(src='star',part='mix',**q)),(enc(d,sr),ev,dict(src='star',part='drums',**q))] if ok else [])+[(enc(y,sr),[],dict(src='star',part='none',**q))]
def f_staro(a):
    """The original recording with real drums. Its labels were made by a program, so they are only roughly right."""
    m,d,t,name=a;x,sr=sf.read(m,dtype='float32');y,_=sf.read(d,dtype='float32');x=front.mono(x);y=front.mono(y);L=min(len(x),len(y))//480*480;x=x[:L];y=y[:L];rows=[]
    for l in Path(t).read_text().split('\n'):
        c=l.split('\t')
        if len(c)==3:
            if c[1] in SK:rows.append((float(c[0]),SK[c[1]],int(c[2])))
            elif c[1] in SKIP:rows.append((float(c[0]),SKIP[c[1]],0))
    if len(rows)<20:return []
    s,p,_,_=lag(y,sr,[r[0] for r in rows if r[2]>25]);q=dict(song=name,shift=round(s,4),peak=round(p,3))
    if p<.3 or abs(s)>.06:return []
    ev=tidy([(t+s,k,v) for t,k,v in rows]);return [(enc(x,sr),ev,dict(src='staro',part='mix',**q)),(enc(y,sr),ev,dict(src='staro',part='drums',**q))]
def f_slakh(a):
    D,r=a;g=lambda k:front.mono(sf.read(D/f"slakh/{k}/{r['name']}.flac",dtype='float32')[0]);sr=r['sr'];L=None;x,y,d=g('mix'),g('nodrums'),g('drums');L=len(x)//441*441;out=[];q=dict(song=r['name'],kit='/'.join(r['kits']))
    N=r['events'];s,p=0,0
    if len(N)>8 and r['rms'][1]>1e-3:
        s,p,f,fps=lag(d[:L],sr,[t for t,n,v in N if v>25])
        # a note number whose hits are almost never followed by a rise in the drum track is silent in this kit
        rise={}
        for t,n,v in N:i=int(round((t+s)*fps));rise.setdefault(n,[]).append(f[max(0,i-6):i+8].max(initial=0))
        quiet={n for n,v in rise.items() if np.median(v)<.15};M=KITMAP.get(r['kits'][0] if len(r['kits'])==1 else '')
        if M is None:N=[];p=0
        g2=[(t,M[str(n)],n,v) for t,n,v in N if str(n) in M];ev=tidy([(t+s,k%10,0 if n in quiet or k>9 else v) for t,k,n,v in g2]);q.update(quiet=sorted(quiet))
        if p>.3 and abs(s)<.09:out+=[(enc(x[:L],sr),ev,dict(src='slakh',part='mix',shift=round(s,4),peak=round(p,3),**q)),(enc(d[:L],sr),ev,dict(src='slakh',part='drums',**q))]
    if np.sqrt(np.mean(y**2))>1e-3:out.append((enc(y[:L],sr),[],dict(src='slakh',part='none',**q)))
    return out
def f_egmd(a):
    D,r,shift=a;x,sr=sf.read(D/'egmd'/r['wav'],dtype='float32');x=front.mono(x);x=x[:len(x)//441*441]
    return [(enc(x,sr),egmd_events(D,r,shift),dict(src='egmd',kit=r['kit_name'],style=r['style'],id=r['id']))]
def egmd_rows(D):
    A=json.loads((D/'egmd/align.json').read_text());P=json.loads((D/'egmd/pick.json').read_text())
    return [(D,r,A[r['wav']]['shift']) for r in P if A[r['wav']]['peak']>.35]
# --- MDB development songs
def stems(D,s):
    d,sr=sf.read(D/f'MDBDrums/MDB Drums/audio/drum_only/MusicDelta_{s}_Drum.wav',dtype='float32')
    m,sr2=sf.read(D/f'MDBDrums/MDB Drums/audio/full_mix/MusicDelta_{s}_MIX.wav',dtype='float32')
    return front.mono(d),front.mono(m),sr
def stretch(x,q):
    n=int(len(x)/q);return np.interp(np.arange(n)*q,np.arange(len(x)),x).astype('f4')
def f_mdb(a):
    D,s,dev,seed=a;r=np.random.default_rng(seed);d,m,sr=stems(D,s)
    t=mdb_truth(D,s);base=[(x,k,1) for k in range(3) for x in t[k]];out=[]
    def add(x,ev,**k):x=x[:len(x)//441*441];out.append((enc(x,sr),ev,dict(src='mdb',song=s,**k)))
    add(d,base,mix='Drum');add(m,base,mix='MIX')
    import soxr
    back={o:soxr.resample(np.load(D/'wav'/f'{o}-nodrums.npy'),48000,sr) for o in dev}
    for j in range(5):
        for o in ([s] if j<2 else [r.choice([x for x in dev if x!=s])]):
            q=2**r.uniform(-.12,.12);y=stretch(d,q);b=stretch(back[o],2**r.uniform(-.25,.25)) if o!=s else stretch(back[o],q)
            b=np.resize(np.roll(b,0 if o==s else r.integers(len(b))),len(y))
            g=np.sqrt(np.mean(y**2)/(np.mean(b**2)+1e-9))*10**(r.uniform(-8,7)/20)
            add(y+g*b,[(u/q,k,w) for u,k,w in base],mix='remix',backing=str(o))
        q=2**r.uniform(-.15,.15)
        if j<2:add(stretch(d,q),[(u/q,k,w) for u,k,w in base],mix='solo')
    b=back[s];add(b,[],mix='none')
    for j in range(2):add(stretch(b,2**r.uniform(-.3,.3)),[],mix='none')
    return out
# --- E-GMD drums over music without drums
def f_mix(a):
    D,r,shift,files,seed=a;q=np.random.default_rng(seed);x,sr=sf.read(D/'egmd'/r['wav'],dtype='float32');x=front.mono(x);x=x[:len(x)//441*441]
    y=np.zeros(len(x),'f4');i=0;names=[]
    while i<len(y):
        f=files[q.integers(len(files))];b,s2=sf.read(f,dtype='float32');b=front.mono(b)
        import soxr
        b=soxr.resample(b,s2*2**q.uniform(-.2,.2),sr).astype('f4');b=b[q.integers(max(1,len(b)//2)):];m=min(len(b),len(y)-i)
        e=min(m,2000);b[:e]*=np.linspace(0,1,e);y[i:i+m]=b[:m]/(np.sqrt(np.mean(b[:m]**2))+1e-6);i+=m;names.append(Path(f).stem[:40])
    g=np.sqrt(np.mean(x**2))*10**(q.uniform(-8,7)/20);z=x+g*y
    if q.random()<.4:p=np.abs(z).max();d=q.uniform(.5,2.5);z=np.tanh(z/p*d)
    return [(enc(z,sr),egmd_events(D,r,shift),dict(src='egmdmix',kit=r['kit_name'],backing=names))]
def f_back(f):
    b,sr=sf.read(f,dtype='float32');b=front.mono(b)
    b=b[:len(b)//(sr//100)*(sr//100)];return [(enc(b,sr),[],dict(src='backing',backing=[Path(f).stem[:40]]))]
if __name__=='__main__':
    D=Path(sys.argv[1]);what=sys.argv[2]
    if what=='clips':[clips(D,n) for n in sys.argv[3:]]
    elif what=='egmd':shard(D,'egmd',egmd_rows(D),f_egmd)
    elif what=='relabel':relabel(D)
    elif what=='star':
        S=D/'star/data/training';jobs=[]
        for m in sorted(S.glob('*/audio/mix/*.flac')):
            i=m.stem.split('_mix_')[0];n=m.parents[1]/f'non_drum/{i}_non_drum.flac';t=m.parents[2]/f'annotation/{m.stem}.txt'
            if n.exists() and t.exists():jobs.append((str(m),str(n),str(t),i))
        shard(D,'star',jobs,f_star,4)
    elif what=='staro':
        S=D/'star/data/training';jobs=[]
        for m in sorted(S.glob('*/audio/original_mix/*.flac')):
            i=m.stem.split('_original')[0];d=m.parents[1]/f'original_drum/{i}_original_drum.flac';t=list((m.parents[2]/'annotation').glob(f'{i}_mix_*.txt'))
            if d.exists() and t:jobs.append((str(m),str(d),str(t[0]),i))
        shard(D,'staro',jobs,f_staro,4)
    elif what=='slakh':shard(D,'slakh',[(D,r) for r in json.loads((D/'slakh/index.json').read_text())],f_slakh,4)
    elif what=='mdb':
        dev=json.loads((here/'locked-songs.json').read_text())['dev'];shard(D,'mdb',[(D,s,dev,100+i) for i,s in enumerate(dev)],f_mdb,1)
    elif what=='egmdmix':
        files=sorted(map(str,Path(sys.argv[3]).glob('*.flac')));shard(D,'egmdmix'+(sys.argv[4] if len(sys.argv)>4 else ''),[(*a,files,int(sys.argv[4] if len(sys.argv)>4 else 0)*100000+i) for i,a in enumerate(egmd_rows(D))],f_mix)
    elif what=='backing':shard(D,'backing',sorted(map(str,Path(sys.argv[3]).glob('*.flac'))),f_back)
