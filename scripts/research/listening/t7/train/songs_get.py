"""Slakh2100 redux (CC BY 4.0), read once as a stream and never stored whole.
Training songs become two level tables of one minute each, with their own mastering
and pitch. Validation and test songs keep one excerpt of 100 s as audio. Songs that
were scored before are left out. Notes are joined later, see songs.py. Finished songs are
skipped. ROOT/songs/pick.json names drum-only tracks to keep for the note check.
usage: curl ... | songs_get.py ROOT USED.json"""
import sys,os,io,json,tarfile,zlib,time
from multiprocessing import Pool
import numpy as np
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
def work(a):
    name,fold,raw,out=a
    import soundfile as sf,soxr,scenes
    try:x,r=sf.read(io.BytesIO(raw),dtype='float32',always_2d=True)
    except Exception as e:return name+' '+str(e)
    x=x.mean(1);T=len(x)/r;rng=np.random.default_rng([4711,zlib.crc32(name.encode())]);SR=48000
    if fold!='train':
        t0=max(0.,min(T*.25,T-100));y=soxr.resample(x[int(t0*r):int((t0+100)*r)],r,SR);sf.write(f'{out}/{fold}/{name}.flac',np.clip(y,-1,1),SR,subtype='PCM_16');json.dump(dict(t0=int(t0*r)/r,seconds=len(y)/SR,whole=T),open(f'{out}/{fold}/{name}.json','w'));return
    F=[];M=[]
    for part in range(2):
        s=2**(rng.uniform(-2.5,2.5)/12) if rng.random()<.5 else 1.
        L=min(60.*s,T/2);t0=rng.uniform(part*T/2,(part+1)*T/2-L);a0=int(t0*r)
        y=soxr.resample(x[a0:a0+int(L*r)],r,SR/s)
        if np.sqrt((y*y).mean())<1e-4:continue
        if rng.random()<.25:y=scenes.room(rng,y)
        y=scenes.master(rng,y);z=scenes.pack(y);F.append(z);M.append(dict(song=name,t0=a0/r,speed=s,n=len(z)))
    if F:np.concatenate(F).tofile(f'{out}/train/{name}.f16');json.dump(M,open(f'{out}/train/{name}.json','w'))
if __name__=='__main__':
    root,used=sys.argv[1:3];used=set(json.load(open(used)));out=root+'/songs'
    for f in('train','validation','test','meta'):os.makedirs(out+'/'+f,exist_ok=True)
    pick=json.load(open(out+'/pick.json')) if os.path.exists(out+'/pick.json') else {};os.makedirs(out+'/stem',exist_ok=True)
    n=0;t=time.time();wait=[]
    with Pool(3) as p,tarfile.open(fileobj=sys.stdin.buffer,mode='r|gz',bufsize=1<<20) as tar:
        for m in tar:
            q=m.name.split('/')
            if len(q)==5 and q[3]=='stems' and pick.get(q[2])==q[4][:-5]:open(f'{out}/stem/{q[2]}.flac','wb').write(tar.extractfile(m).read());continue
            if len(q)!=4 or not m.isfile() or not q[2].startswith('Track'):continue
            if q[3]=='metadata.yaml':open(f'{out}/meta/{q[2]}.yaml','wb').write(tar.extractfile(m).read())
            elif q[3]=='mix.flac' and q[1] in('train','validation','test') and q[2] not in used:
                if os.path.exists(f'{out}/{q[1]}/{q[2]}.json'):continue
                wait.append(p.apply_async(work,((q[2],q[1],tar.extractfile(m).read(),out),)));n+=1
                while sum(not w.ready() for w in wait)>12:time.sleep(.05)
                if n%50==0:print(n,round(tar.offset/1e9,1),'GB',round(time.time()-t),'s',flush=True)
        for w in wait:
            e=w.get()
            if e:print(e)
    print('songs',n,'metadata',len(os.listdir(out+'/meta')),flush=True)
