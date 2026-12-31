"""Hand and shaken percussion from VCSL (CC0): congas, bongos, shakers, tambourines,
blocks, bells, spare toms. These are hits that are no kick, snare or cymbal.
Instruments are kept apart: the development ones are never used for training."""
import glob,os,re,numpy as np,soundfile as sf,soxr
SR=48000;ROOT='/home/user/sgossner/vcsl'
TRAIN=dict(shake=['Shaker, Small','Cabasa'],jingle=['Tambourine 1','Tambourine 3 - Legacy','Tambourine 5 - Legacy','Sleigh Bells'],hand=['Conga','Darbuka'],block=['Claves','Woodblock','Cowbells','Guiro'],ring=['Triangles'],tom=['Tom 1'])
DEV=dict(shake=['Shaker, Large','Shaker - Legacy'],jingle=['Tambourine 2','Tambourine 4 - Legacy'],hand=['Bongos','Frame Drum'],block=['Agogo Bells','Vibraslap'],tom=['Tom 2'])
SHARE=dict(shake=.3,jingle=.25,hand=.25,block=.1,ring=.04,tom=.06);_bank={}
db=lambda d:10**(d/20);choose=lambda rng,a:a[int(rng.integers(len(a)))]
def bank(fold):
    """Per kind a list of voices. A voice is one way of playing one instrument."""
    if fold in _bank:return _bank[fold]
    out={}
    for kind,names in (TRAIN if fold=='train' else DEV).items():
        for name in names:
            v={}
            for p in sorted(glob.glob(f'{ROOT}/*/*/{name}/**/*.wav',recursive=True)):
                b=os.path.basename(p)
                if re.search('roll|slow|med_|fast_|rim',b,re.I) and 'Faster' not in b:continue
                v.setdefault(re.sub(r'(_v\d+|_rr\d+|_(pp|mp|mf|f|ff)\d*(?=[_.])|\d*\.wav)','',b),[]).append(p)
            out.setdefault(kind,[]).append(list(v.values()))
    _bank[fold]=out;return out
def load(p):
    x,r=sf.read(p,dtype='float32',always_2d=True);x=x.mean(1)[:int(1.6*r)];x=soxr.resample(x,r,SR,'MQ') if r!=SR else x
    m=len(x)//96;e=np.sqrt((x[:m*96].reshape(m,96)**2).mean(1));o=max(0,int(np.argmax(e>=.12*e.max()))*96-96);x=x[o:].copy();x[-480:]*=np.linspace(1,0,min(480,len(x)));return x/(np.abs(x).max()+1e-9)
def layer(rng,n,bpm,offset,fold):
    """One to three instruments with their own repeating patterns. Returns sound and times."""
    B=bank(fold);out=np.zeros(n,'f4');T=n/SR;beat=60/bpm;hits=[];kinds=[k for k in SHARE if k in B];p=np.array([SHARE[k] for k in kinds])
    while beat>.75:beat/=2
    while beat<.32:beat*=2
    for kind in rng.choice(kinds,size=int(rng.integers(1,4)),replace=False,p=p/p.sum()):
        voices=choose(rng,B[kind]);voices=[voices[i] for i in rng.permutation(len(voices))[:int(rng.integers(1,4))]];pitch=2**(rng.normal(0,2)/12);cache={}
        busy=kind in('shake','jingle');div=choose(rng,[2,4,4]) if busy else choose(rng,[2,4,4,3]);L=div*choose(rng,[2,4,4])
        chance=np.clip(rng.random(L)*(1.9 if busy else 1.1)*rng.uniform(.4,1.3),0,1)
        if busy and rng.random()<.5:chance[:]=.97
        if kind=='jingle' and rng.random()<.35:chance[:]=0;chance[div::2*div]=.97
        which=rng.integers(0,len(voices),L);acc=rng.uniform(.25,1,L);y=np.zeros(n+2*SR,'f4');swing=rng.choice([0,0,rng.uniform(0,.3)])
        a,b=(0,T) if rng.random()<.6 else sorted(rng.uniform(0,T,2))
        for k in range(int((T-offset)/beat*div)+1):
            if rng.random()>=chance[k%L]:continue
            t=offset+(k+(swing if k%2 else 0))*beat/div+rng.normal(0,.006)
            if not(max(a,0)<=t<min(b,T-.03)):continue
            q=choose(rng,voices[which[k%L]])
            if q not in cache:
                x=load(q);cache[q]=soxr.resample(x,SR,SR/pitch,'QQ').astype('f4') if abs(pitch-1)>.01 else x
            x=cache[q];i=int(t*SR);m=min(len(x),len(y)-i);g=acc[k%L]*rng.uniform(.75,1);y[i:i+m]+=x[:m]*g;hits.append((t,3,int(127*g)))
        y=y[:n];r=float(np.sqrt((y*y).mean()+1e-12))
        if r>1e-4:out+=y/np.sort(np.abs(y))[int(.999*n)]*db(rng.uniform(-14,0))
    return out,hits
