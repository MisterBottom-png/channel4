"""The final test. Runs a frozen detector file, T6, T6 with the new cymbal cutoff and ADTOF on the locked data, once.
usage: python final.py DATA prepare        make the sound files for the test (no scoring)
       python final.py DATA score FROZEN.bin OUT.json
       python final.py DATA rehearse FROZEN.bin OUT.json     same code on development data only, to find mistakes early"""
import os
for k in ("OPENBLAS_NUM_THREADS","OMP_NUM_THREADS","MKL_NUM_THREADS"):os.environ[k]="1"
import sys,json,subprocess,hashlib
from pathlib import Path
from multiprocessing import Pool
import numpy as np,soundfile as sf,torch,soxr
import front,evalu
from net import load
from score import mdb_truth,merge,match,overlap,triples,adtof_hits,prf
from t6cut import decide,load as fload,CUT
from decode import load48
here=Path(__file__).parent;D=Path(sys.argv[1]);LOCK=json.loads((here/'locked-songs.json').read_text());NEWCUT=.06
ENST={'bd':0,'sd':1,'sd-':1,'rs':1,**{k:2 for k in('chh','ohh','cr','cr1','cr2','cr5','c','c1','c4','rc','rc1','rc2','rc3','rc4','ch','ch1','ch5','spl','spl2')}}
def enst_items():
    out=[]
    for a in sorted((D/'enst').rglob('annotation/*minus-one*.txt')):
        w=a.parents[1]/'audio/wet_mix'/(a.stem+'.wav');b=a.parents[1]/'audio/accompaniment'/(a.stem+'.wav')
        if w.exists() and b.exists():out.append((a.parents[1].name+'_'+a.stem,a,w,b))
    return out
def enst_truth(f):
    t=[[],[],[]];skip=[]
    for l in f.read_text().split('\n'):
        c=l.split()
        if len(c)>=2:
            if c[1] in ENST:t[ENST[c[1]]].append(float(c[0]))
            elif c[1]=='cs':skip.append(float(c[0]))   # cross stick: neither right nor wrong
    return [sorted(t[0]),sorted(t[1]),merge(t[2])],[[],skip,[]]
def write(name,x):
    x=x/max(1,np.abs(x).max()/.98);p=D/'final';sf.write(p/f'wav/{name}.wav',x,48000,subtype='PCM_16');y=x if x.ndim==2 else np.repeat(x[:,None],2,1);y.astype('<f4').tofile(p/f'f32/{name}.f32')
def make(a):
    kind,name,*fs=a
    if kind=='copy':write(name,load48(fs[0]))
    elif kind=='neuro':   # the owner's songs: the mix as given, and the same music with every drum taken out
        import neuro
        write('neuromix_'+name,load48(neuro.R(D)/f'songs/{name}.flac'));write('neuronone_'+name,neuro.parts(neuro.R(D),name)[2])
    elif kind=='enst':
        d,b=load48(fs[0]),load48(fs[1]);d=d if d.ndim==2 else d[:,None];b=b if b.ndim==2 else b[:,None];n=max(len(d),len(b));z=lambda x:np.pad(x,((0,n-len(x)),(0,0)));write('enstdrum_'+name,d);write('enstmix_'+name,z(d)*2/3+z(b)/3);write('enstnone_'+name,b)
    else:
        import yaml
        from drumless_rule import bad
        d=D/f'MDBDrums/MDB Drums/audio/multi-tracks/MusicDelta_{name}';m=yaml.safe_load(next(d.glob('*METADATA.yaml')).read_text());x=0
        for v in m['stems'].values():
            if any(b in str(v['instrument']).lower() for b in bad):continue
            y=load48(d/m['stem_dir']/v['filename']);n=len(y) if np.isscalar(x) else min(len(x),len(y));x=y[:n]+(0 if np.isscalar(x) else x[:n])
        write('songnone_'+name,x)
def names(songs):return [f'song{k}_{s}' for s in songs for k in('drum','mix','none')]
def neuro_truth(s):
    import neuro
    t=[[],[],[]]
    for k,v in json.loads((neuro.R(D)/f'annotations/{s}/labels.json').read_text())['truth']:t[k].append(v)
    return [sorted(t[0]),sorted(t[1]),merge(t[2])],([],[],[])
def prepare(songs,enst,nf=()):
    for k in('wav','f32'):(D/'final'/k).mkdir(parents=True,exist_ok=True)
    A=D/'MDBDrums/MDB Drums/audio';J=[('copy',f'songdrum_{s}',A/f'drum_only/MusicDelta_{s}_Drum.wav') for s in songs]+[('copy',f'songmix_{s}',A/f'full_mix/MusicDelta_{s}_MIX.wav') for s in songs]+[('none',s) for s in songs]+[('enst',n,w,b) for n,_,w,b in enst]+[('neuro',s) for s in nf]
    with Pool(4) as p:p.map(make,J,chunksize=1)
def ours(net,cut,x,sr):
    f=np.clip(np.round(front.squash(front.bands(x,sr))*220),0,255).astype('u1').transpose(1,0,2);pk=evalu.peaks(evalu.run(net,[f])[0]);return [pk[k][pk[k][:,1]>=cut[k],0].tolist() for k in range(3)]
def job(a):
    b,cut,n=a;torch.set_num_threads(1);net,c,_=load(b);x,sr=sf.read(D/f'final/wav/{n}.wav',dtype='float32');return n,ours(net,c,front.mono(x),sr),len(x)/sr
def count(ref,est,skip=([],[],[])):
    c=np.zeros((3,3))
    for k in range(3):
        e=sorted(est[k]);m=match(sorted(ref[k]),e);used={j for _,j in m}
        if skip[k]:e=[t for j,t in enumerate(e) if j in used or min(abs(t-s) for s in skip[k])>.05]
        c[k]=len(ref[k]),len(e),len(m)
    return c
def rng95(C,f,n=4000,seed=1):
    r=np.random.default_rng(seed);C=np.asarray(C);i=r.integers(len(C),size=(n,len(C)));v=[f(C[j].sum(0)) for j in i];return [round(float(np.percentile(v,q)),1) for q in(2.5,97.5)]
F=lambda c:float(200*c[:,2].sum()/max(1,c[:,0].sum()+c[:,1].sum()))
if __name__=='__main__':
    what=sys.argv[2]
    if what=='prepare':prepare(LOCK['locked'],enst_items(),['N15','N16']);sys.exit()
    B=open(sys.argv[3],'rb').read();out=Path(sys.argv[4]);reh=what=='rehearse';songs=LOCK['dev'][:4] if reh else LOCK['locked'];enst=[] if reh else enst_items();assert len(B)<=50000;nf=['N13','N14'] if reh else ['N15','N16']
    if reh:prepare(songs,[],nf)
    N=names(songs)+[f'{k}_{n}' for n,_,_,_ in enst for k in('enstdrum','enstmix','enstnone')]+[f'{k}_{s}' for s in nf for k in('neuromix','neuronone')];H={'new':{}};mins={}
    with Pool(4) as p:
        for n,h,d in p.imap_unordered(job,[(B,None,n) for n in N]):H['new'][n]=h;mins[n]=d/60
    tag='rehearse' if reh else 'final';wav=[str(D/f'final/wav/{n}.wav') for n in N];raw=[str(D/f'final/f32/{n}.f32') for n in N]
    subprocess.run([sys.executable,str(here/'adtof.py'),str(D/'ADTOF-pytorch'),str(D/f'final/{tag}-adtof.json'),*wav],check=True,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL);H['adtof']={r['name'][:-4]:adtof_hits(r) for r in json.loads((D/f'final/{tag}-adtof.json').read_text())}
    subprocess.run(['node',str(here/'feats.mjs'),'files',str(D/f'final/{tag}-t6'),'p',*raw],check=True,stdout=subprocess.DEVNULL);m,x=fload(D/f'final/{tag}-t6');H['t6']={r['name']:triples(r['hits']) for r in m['rows']};H['t6new']={r['name']:[list(v) for v in h] for r,h in zip(m['rows'],decide(m,x,(CUT[0],CUT[1],NEWCUT)))}
    T={f'song{k}_{s}':(mdb_truth(D,s),([],[],[])) for s in songs for k in('drum','mix')};T.update({f'{k}_{n}':enst_truth(a) for n,a,_,_ in enst for k in('enstdrum','enstmix')});T.update({f'neuromix_{s}':neuro_truth(s) for s in nf})
    R={'file_bytes':len(B),'sha256':hashlib.sha256(B).hexdigest(),'tests':{}}
    for test in ['songdrum','songmix','neuromix']+(['enstdrum','enstmix'] if enst else []):
        L=[n for n in N if n.startswith(test+'_')];row={}
        cs={k:np.array([count(T[n][0],h[n],T[n][1]) for n in L]) for k,h in H.items()}
        for k,c in cs.items():
            s=c.sum(0);p,r,f=prf(s);row[k]=dict(f1=round(F(s),1),range=rng95(c,F),classes=[round(float(v),1) for v in f],precision=round(float(100*s[:,2].sum()/max(1,s[:,1].sum())),1),recall=round(float(100*s[:,2].sum()/s[:,0].sum()),1),labels=int(s[:,0].sum()))
        for o in('adtof','t6','t6new'):
            j=np.random.default_rng(1).integers(len(L),size=(4000,len(L)));d=[F(cs['new'][i].sum(0))-F(cs[o][i].sum(0)) for i in j];row['new'][f'minus_{o}']=[round(float(np.percentile(d,q)),1) for q in(2.5,50,97.5)]
        row['items']=len(L);R['tests'][test]=row
    for test in ['songnone','neuronone']+(['enstnone'] if enst else []):
        L=[n for n in N if n.startswith(test+'_')];M=sum(mins[n] for n in L);R['tests'][test]=dict(minutes=round(M,1),**{k:dict(per_minute=round(sum(len(h[n][c]) for n in L for c in range(3))/M,2),kick_snare_cymbal=[round(sum(len(h[n][c]) for n in L)/M,2) for c in range(3)]) for k,h in H.items()})
    # overlap clips
    book='add-dev' if reh else 'kit-reserve'
    subprocess.run(['node',str(here/'dumpclips.mjs'),str(D),book,str(D/f'final/{book}')],check=True,stdout=subprocess.DEVNULL);C=json.loads((D/f'final/{book}.json').read_text());X=np.memmap(D/f'final/{book}.i16','<i2',mode='r')
    subprocess.run(['node',str(here/'feats.mjs'),'clips',str(D/f'final/{book}-t6'),'p',str(D),book],check=True,stdout=subprocess.DEVNULL);m,x=fload(D/f'final/{book}-t6');rows=m['rows']
    net,cut,_=load(B);fs=[np.clip(np.round(front.squash(front.bands(X[c['offset']:c['offset']+c['n']].astype('f4')/32767,48000))*220),0,255).astype('u1').transpose(1,0,2) for c in C];pk=[evalu.peaks(p) for p in evalu.run(net,fs)]
    est={'new':[[q[k][q[k][:,1]>=cut[k],0].tolist() for k in range(3)] for q in pk],'t6':[triples(r['hits']) for r in rows],'t6new':[[list(v) for v in h] for h in decide(m,x,(CUT[0],CUT[1],NEWCUT))]}
    ad=D/f'final/{book}-adtof.json';import tempfile
    with tempfile.TemporaryDirectory(dir=D/'final') as td:
        # ADTOF gets the clips in one file per kit, 2 s apart, so its long view of the music stays useful
        hop=int(np.ceil((max(c['n'] for c in C)+96000)/480)*480);k=64;files=[]
        for a in range(0,len(C),k):
            z=np.zeros(hop*min(k,len(C)-a),'<i2')
            for j,c in enumerate(C[a:a+k]):z[j*hop:j*hop+c['n']]=X[c['offset']:c['offset']+c['n']]
            f=f'{td}/{a:06d}.wav';sf.write(f,z,48000,subtype='PCM_16');files.append(f)
        subprocess.run([sys.executable,str(here/'adtof.py'),str(D/'ADTOF-pytorch'),str(ad),*files],check=True,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
    est['adtof']=[None]*len(C)
    for r in json.loads(ad.read_text()):
        a=int(r['name'][:-4]);h=adtof_hits(r)
        for j in range(min(64,len(C)-a)):b=j*hop/48000;est['adtof'][a+j]=[[t-b for t in v if b-.05<=t<b+hop/48000-.05] for v in h]
    seeds=np.array([str(c['tag']['kit'])+str(c['seed']) for c in C]);U=np.unique(seeds,return_inverse=True)[1];row={}
    trip={}
    for k,e in est.items():
        r,c=overlap(rows,e);g=np.zeros((U.max()+1,3,3));np.add.at(g,U,c);full=np.array([q['tag']['mask']==7 for q in rows]);got=[]
        for i in np.nonzero(full)[0]:
            ref=triples(rows[i]['tag']['truth']);got.append(all(any(abs(ref[q][a]-rows[i]['tag']['added'][q]['time'])<1e-9 for a,_ in match(ref[q],sorted(e[i][q]))) for q in range(3)))
        got=np.array(got);car=np.array([rows[i]['tag']['carry'] for i in np.nonzero(full)[0]]);b=np.random.default_rng(1).integers(len(got),size=(4000,len(got)))
        row[k]=dict(f1=round(r['f1'],2),range=rng95(g,F),hits=r['hits'],labels=r['labels'],false=r['false'],classes=[round(v,1) for v in r['per_class']],all_three=r['triples'],all_three_range=[int(np.percentile(got[b].sum(1),q)) for q in(2.5,97.5)],dry=r['dry'],cymbal_ringing=r['cymbal_ringing'],snare_ringing=r['snare_ringing'])
    row['groups']=int(U.max()+1);import oldchecks;row['old_checks']={k:oldchecks.summary(rows,est[k],est['t6']) for k in('new','t6new','adtof')};R['tests']['clips']=row
    out.write_text(json.dumps(R,indent=1));R['tests']['clips']['old_checks']={k:{a:b for a,b in v.items() if a!='detail'} for k,v in R['tests']['clips']['old_checks'].items()};print(json.dumps(R)[:9000])
