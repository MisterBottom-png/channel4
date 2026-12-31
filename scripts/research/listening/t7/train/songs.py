"""Join notes and sound of the whole songs into feature files like those of scenes.py.
A velocity under 12 marks a hit that is neither right nor wrong.
kits: the same real songs without their drums, the notes played on the CC0 kits of
scenes.py, each drum from its own kit.
usage: songs.py ROOT slakh | star PASSES | kits PASS"""
import sys,os,json,glob,collections,zlib,numpy as np,soundfile as sf,soxr
from multiprocessing import Pool
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
import lens
SR=48000;DEVKIT,TESTKIT='funk_kit','pop_kit'
STAR=dict(BD=0,SD=1,SS=1,CHH=2,OHH=2,PHH=2,RD=2,RB=2,CRC=2,SPC=2,CHC=2,CLP=9)
def slakh_truth(song,NOTES,drums,kit,STD):
    """[time, class, velocity]; class 3 is another drum."""
    N=NOTES.get(kit(song),{});o=[]
    for t,n,v in drums(song):
        if n==39:o.append((t,1,5));continue
        use=N.get(str(n),{}).get('use')
        if n in STD:
            if use!='silent':o.append((t,STD[n],v))
        elif use=='silent':continue
        elif use=='other':o.append((t,3,v))
        elif use:o.append((t,('kick','snare','cymbal').index(use.split()[1]),5));
        else:o+=[(t,k,5) for k in range(3)]
    return sorted(o)
def star_truth(path):
    o=[]
    for l in open(path):
        q=l.split()
        if len(q)<3:continue
        k=STAR.get(q[1],3);o.append((float(q[0]),1,5) if k==9 else (float(q[0]),k,max(12,int(float(q[2])))))
    return sorted(o)
def lag(z,truth):
    """Shift in frames that best fits the notes to the rises in the sound, and how much better than none."""
    n=len(z);p=lens.planes(np.maximum(0,2.**z.astype('f8')-2**-20),'song')[:,1].sum(1);p=np.minimum(p,np.quantile(p,.995));p-=p.mean();y=np.zeros(n)
    for t,k,v in truth:
        a=int(round(t*100))
        if v>=12 and 0<=a<n:y[a]=1
    if y.sum()<12:return 0,1.
    c=np.array([(np.roll(y,d)*p).sum() for d in range(-60,61)]);c=c/max(c.max(),1e-9);return int(c.argmax())-60,float(c[59:63].max())
def write(root,name,rows,F,wave=None):
    at=0
    for m,z in zip(rows,F):m.update(at=at,n=len(z));at+=len(z)
    np.concatenate(F).astype('f2').tofile(f'{root}/feat/{name}.f16');json.dump(rows,open(f'{root}/feat/{name}.json','w'))
    if wave:np.concatenate(wave).tofile(f'{root}/feat/{name}.i16')
    print(name,len(rows),round(at/360000,2),'h',flush=True)
def star_one(a):
    k,ps,root=a;import scenes
    x,r=sf.read(f'{root}/fresh/star/mix/{k["id"]}.flac',dtype='float32',always_2d=True);x=x.mean(1);T=star_truth(f'{root}/fresh/star/ann/{k["id"]}_mix_{k["kit"]}.txt') if os.path.exists(f'{root}/fresh/star/ann/{k["id"]}_mix_{k["kit"]}.txt') else [];s=1.
    if k['fold']=='train':
        rng=np.random.default_rng([99,ps,int(k['id'])]);s=2**(rng.uniform(-2.5,2.5)/12) if ps else 1.;y=soxr.resample(x,r,SR/s)
        if ps and rng.random()<.25:y=scenes.room(rng,y)
        y=scenes.master(rng,y)
    else:y=np.clip(soxr.resample(x,r,SR),-1,1)
    return dict(set='star',kit=k['kit'],mode='song',id=k['id'],samples=len(y),truth=[[round(t/s,5),c,v] for t,c,v in T]),scenes.pack(y),(y*32767).astype('<i2') if k['fold']=='dev' else None
PLAY=dict(BD='kick',SD='snare',SS='side',CHH='closed',OHH='open',PHH='pedal',RD='ride',RB='bell',CRC='crash',SPC='crash',CHC='china',HT='tomh',MT='tomm',LT='toml')
def kits_one(a):
    k,ps,root=a;import scenes
    p=f'{root}/fresh/star/ann/{k["id"]}_mix_{k["kit"]}.txt';rng=np.random.default_rng([55,ps,int(k['id'])]);x,r=sf.read(f'{root}/fresh/star/nodrums/{k["id"]}.flac',dtype='float32',always_2d=True);x=x.mean(1);s=2**(rng.uniform(-2.5,2.5)/12);y=soxr.resample(x,r,SR/s).astype('f4');n=len(y);ev=[]
    for l in open(p) if os.path.exists(p) else []:
        q=l.split()
        if len(q)>=3 and q[1] in PLAY and float(q[0])/s<n/SR-.05:ev.append((float(q[0])/s,PLAY[q[1]],int(np.clip(float(q[2])+rng.normal(0,6),12,127))))
    ev.sort()
    if scenes.rms(y)<1e-3 or not ev:return None
    d,T=scenes.acoustic(rng,scenes.choose(rng,['rusty','unruly']),ev,n,rng.random()<.06,ps%2==0);T=T+[(t,3,v) for t,q,v in ev if q[:3]=='tom']
    if rng.random()<.5:d=scenes.room(rng,d)
    if rng.random()<.5:d=scenes.squash(d.astype('f4')/(np.abs(d).max()+1e-9),rng.uniform(.1,.5),rng.uniform(2,8),rng.uniform(.002,.05),rng.uniform(.0001,.001))
    y=scenes.master(rng,d/scenes.rms(d)+y/scenes.rms(y)*scenes.db(rng.normal(1,4)));return dict(set='star',kit='cc0',mode='song',id=k['id'],truth=[[round(float(t),5),int(c),int(v)] for t,c,v in sorted(T)]),scenes.pack(y),None
if __name__=='__main__':
    root,what=sys.argv[1:3]
    if what=='kits':
        ps=int(sys.argv[3]);P=[k for k in json.load(open(root+'/fresh/star/nodrums.json')) if os.path.exists(f'{root}/fresh/star/nodrums/{k["id"]}.flac')]
        with Pool(int(os.environ.get('JOBS','2'))) as p:R=[q for q in p.map(kits_one,[(k,ps,root) for k in P],chunksize=4) if q]
        write(root,f'starkit-train-{ps}',[q[0] for q in R],[q[1] for q in R])
    elif what=='star':
        P=json.load(open(root+'/fresh/star/plan.json'))
        with Pool(3) as p:
            for f,ps in [('dev',0)]+[('train',i) for i in range(int(sys.argv[3]))]:
                R=p.map(star_one,[(k,ps,root) for k in P if k['fold']==f],chunksize=2);ok=[q for q in R if lag(q[1],q[0]['truth'])[1]>=.8];print(f,ps,len(R),'songs, shifted',[q[0]['id'] for q in R if q not in ok] if len(ok)<len(R) else 0)
                write(root,f'star-{f}-{ps}',[q[0] for q in ok],[q[1] for q in ok],[q[2] for q in ok] if f=='dev' else None)
    else:
        from notes import kit,drums,STD
        import scenes
        NOTES=json.load(open(root+'/songs/notes.json'));bad=[];c=collections.Counter();rows=[];F=[]
        have=lambda s:os.path.exists(f'{root}/songs/meta/{s}.yaml')
        for p in sorted(glob.glob(root+'/songs/validation/*.json')):
            s=os.path.basename(p)[:-5]
            if not have(s) or kit(s)!=DEVKIT:continue
            t0=json.load(open(p))['t0'];x,_=sf.read(p[:-5]+'.flac',dtype='int16');T=[[round(t-t0,5),k,v] for t,k,v in slakh_truth(s,NOTES,drums,kit,STD) if 0<=t-t0<len(x)/SR];z=scenes.pack(x/32767.);l=lag(z,T)
            if l[1]<.8:bad.append((s,l));continue
            rows.append((dict(set='slakh',kit=DEVKIT,mode='song',id=s,samples=len(x),truth=T),z,x.astype('<i2')))
        write(root,'slakh-dev-0',*map(list,zip(*rows)));rows=[];part=0
        for p in sorted(glob.glob(root+'/songs/train/*.json')):
            s=os.path.basename(p)[:-5]
            if not have(s):c['no metadata']+=1;continue
            K=kit(s);c[K]+=1
            if K in(DEVKIT,TESTKIT):continue
            z=np.fromfile(p[:-5]+'.f16','<f2').reshape(-1,40);full=slakh_truth(s,NOTES,drums,kit,STD);at=0
            for m in json.load(open(p)):
                q=z[at:at+m['n']];at+=m['n'];T=[[round((t-m['t0'])/m['speed'],5),k,v] for t,k,v in full if 0<=t-m['t0']<m['n']*.01*m['speed']];l=lag(q,T)
                if l[1]<.8:bad.append((s,l));continue
                rows.append(dict(set='slakh',kit=K,mode='song',id=s,truth=T));F.append(q)
            if len(F)>=600:write(root,f'slakh-train-{part}',rows,F);rows=[];F=[];part+=1
        if F:write(root,f'slakh-train-{part}',rows,F)
        print(c);print('left out for shifted notes',len(bad),bad[:12])
