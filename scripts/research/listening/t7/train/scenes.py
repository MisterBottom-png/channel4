"""Training and development mixtures for T7.

Performances: E-GMD (CC BY 4.0), publisher's performance split, own kit split.
Kits: E-GMD audio, or the same MIDI on CC0 Big Rusty / Unruly (train) and
Gogodze (development). Backing: OpenMIC clips judged drumless, GuitarSet,
VocalSet (all CC BY 4.0), neurofunk beds, and a synthetic band locked to the
drummer's tempo so pitched attacks coincide with drums as they do in songs.
Nothing here reads MDB Drums or any reserve panel.
usage: scenes.py ROOT OUT fold pass shard shards [wave]
"""
import sys,os,json,glob,re,zlib
import numpy as np,soundfile as sf,soxr,mido
from scipy.signal import lfilter,butter,sosfilt,fftconvolve
from numba import njit
sys.path.insert(0,os.path.dirname(__file__))
import lens
SR=48000
KICK,SNARE,CYM=0,1,2
NOTE={36:'kick',35:'kick',38:'snare',40:'rim',37:'side',42:'closed',22:'closed',44:'pedal',46:'open',26:'open',51:'ride',59:'edge',53:'bell',
      49:'crash',55:'crash',52:'china',57:'crash',48:'tomh',50:'tomh',45:'tomm',47:'tomm',43:'toml',58:'toml'}
CLASS=dict(kick=0,snare=1,rim=1,side=1,closed=2,pedal=2,open=2,ride=2,edge=2,bell=2,crash=2,china=2)
db=lambda d:10**(d/20)
SFZ='/home/user/sfzinstruments/karoryfer.'
KITS={
 'rusty':dict(root=SFZ+'big-rusty-drums/Samples',mics=['cl','oh','top','btm','kick','sn'],
  stick=dict(kick=['k','k_nodamp','k_rc'],snare=['sn_center','sn_prep','sn_tall','sn_edge','sn_rc'],rim=['sn_rims','sn_prep_rims','sn_tall_rims'],side=['sn_ss','sn_tall_ss'],
   closed=['ht_cl','ht_tc','ht_lc','ht_cl_s','ht_tc_s'],pedal=['ht_chik'],open=['ht_open','ht_ho','ht_qo'],ride=['rd','rds','crs_rd'],edge=['rd_ed','rds_ed'],bell=['rd_bl','rds_bl'],
   crash=['cr','crs'],china=['cn','st_ed'],tomh=['t14'],tomm=['t15'],toml=['t18','t22']),
  brush=dict(kick=['k','k_sc','k_tc'],snare=['sn_b'],rim=['sn_b','sn_bdig'],side=['sn_ss'],closed=['ht_cl_b','ht_tc_b','ht_lc_b'],pedal=['ht_chik'],open=['ht_open_b','ht_ho_b','ht_qo_b'],
   ride=['rd_b','rds_b'],edge=['rds_b'],bell=['rd_bl'],crash=['cr_b','crs_b'],china=['cn_b'],tomh=['t14_b'],tomm=['t15_b'],toml=['t18_b'])),
 'unruly':dict(root=SFZ+'unruly-drums/Samples',mics=['cl','ohl','ohr','oh','top','btm','in','out'],
  stick=dict(kick=['kick_clean','kick_dirty','kick_dirtiest'],snare=['s13_center','s14_center','s14_edge','s22_center'],rim=['s13_rimshot','s14_rimshot'],side=['s13_sstick','s14_sstick'],
   closed=['hh_closed_tip','hh_closed_shank','hh_tight_tip','hh_loose_tip'],pedal=['hh_footchik'],open=['hh_open_tip','hh_half_tip','hh_open_shank'],ride=['ride_bow'],edge=['ride_edge'],bell=['ride_bell'],
   crash=['cr_edge','cr_bow'],china=['cr_edge'],tomh=['s13_tom_clean'],tomm=['s14_tom_clean'],toml=['s22_tom_clean']),
  brush=dict(kick=['kick_clean','kick_rctip'],snare=['s13_b_center','s14_b_center'],rim=['s13_b_rimshot','s14_b_rimshot'],side=['s14_sstick'],closed=['hh_closed_brush','hh_tight_brush'],pedal=['hh_footchik'],
   open=['hh_open_brush','hh_half_brush'],ride=['ride_brush'],edge=['ride_brush'],bell=['ride_bell'],crash=['cr_brush'],china=['cr_brush'],tomh=['s13_tom_clean'],tomm=['s14_tom_clean'],toml=['s22_tom_clean'])),
 'gogodze':dict(root=SFZ+'gogodze-phu-vol-ii/Samples',mics=['front_mic','kick_mic','oh_mic','retro_mic','side_mic','snare_mic','wndw_mic'],
  stick=dict(kick=['ks'],snare=['sc','se'],rim=['sc'],side=['ss'],closed=['hc','ht','hl'],pedal=['hf'],open=['ho','hh'],ride=['ho'],edge=['ho'],bell=['hh'],crash=['ho'],china=['ho'],tomh=['th'],tomm=['tm'],toml=['tl']))}
_index={}
def index(kit):
    if kit in _index:return _index[kit]
    d={}
    for p in glob.glob(KITS[kit]['root']+'/**/*.*',recursive=True):
        m=re.match(r'(.+?)_vl(\d+)_rr(\d+)',os.path.basename(p))
        if not m:continue
        parts=p.split('/');mic=next((q for q in reversed(parts[:-1]) if q in KITS[kit]['mics']),None)
        if mic:d.setdefault(m[1],{}).setdefault(int(m[2]),{}).setdefault(int(m[3]),{})[mic]=p
    _index[kit]=d;return d
def onset(x):
    n=len(x)//240;e=np.sqrt((x[:n*240].reshape(n,240)**2).mean(1));return int(np.argmax(e>=.075*e.max()))*240
def load(p):
    x,r=sf.read(p,dtype='float32',always_2d=True);x=x.mean(1)[:int(2.2*r)]
    if r!=SR:x=soxr.resample(x,r,SR,'MQ')
    return x
def choose(rng,a):return a[int(rng.integers(len(a)))]
def notes(path,t0,t1,stretch=1.):
    out=[];t=0
    for m in mido.MidiFile(path):
        t+=m.time
        if m.type=='note_on' and m.velocity>0 and m.note in NOTE and t0<=t<t1:out.append(((t-t0)*stretch,NOTE[m.note],m.velocity))
    return out
def acoustic(rng,kit,ev,n,brush,wide=False):
    """Multi-mic one-shots. One microphone balance and one drum of each type per
    scene. Wide passes choose the kit per drum and equalize every drum."""
    one=lambda k:(index(k),KITS[k]['brush'] if brush and 'brush' in KITS[k] else KITS[k]['stick'],{m:db(rng.uniform(-14,3)) for m in KITS[k]['mics']})
    idx,table,mics=one(kit);own={}
    fader={};cache={};out=np.zeros(n+3*SR,'f4');stems=[np.zeros(n+3*SR,'f4') for _ in range(4)];truth=[]
    pitch=2**(rng.normal(0,1.2)/12);art={}
    last=None
    for t,v,vel in ev:
        g=CLASS.get(v,3)
        if v not in art:
            if wide:
                f='hat' if v in('closed','pedal','open') else v
                if f not in own:own[f]=one(choose(rng,['rusty','unruly']))+([peak(np.exp(rng.uniform(np.log(70),np.log(12000))),rng.normal(0,5),rng.uniform(.5,2)) for _ in range(2)],2**(rng.normal(0,1.6)/12))
            w=own['hat' if v in('closed','pedal','open') else v] if wide else (idx,table,mics,[],pitch)
            art[v]=(choose(rng,[a for a in w[1][v] if a in w[0]]),w);fader[v]=db(rng.normal(0,3.5 if wide else 2.5))
        name,(idx_,_,mics_,eq,pitch_)=art[v];layers=idx_[name];L=sorted(layers);u=(vel/127)**.8
        vl=L[min(len(L)-1,int(u*len(L)))];rr=choose(rng,sorted(layers[vl])[:3]);key=(v,vl,rr)
        if key not in cache:
            x=0
            for m,p in layers[vl][rr].items():
                y=load(p)*mics_[m];x=y if np.isscalar(x) else _add(x,y)
            if v[:3]!='tom' and abs(pitch_-1)>.01:x=soxr.resample(x,SR,SR/pitch_,'QQ')
            for c in eq:x=lfilter(*c,x)
            cache[key]=(x.astype('f4'),onset(x))
        x,o=cache[key];i=int(t*SR);at=i-o
        if at<0:x=x[-at:];at=0
        if g==2 and v in('closed','pedal','open'):
            if last is not None and v!='open':
                a=int(t*SR)+240;s=stems[2][a:a+3*SR]
                last_tail=last
                if len(s)>1200 and last_tail[1]=='open':stems[2][a:a+1200]-=last_tail[2][a:a+1200]*np.linspace(0,1,1200);stems[2][a+1200:]-=last_tail[2][a+1200:]
            ho=np.zeros(0)
            if v=='open':
                ho=np.zeros(n+3*SR,'f4')
            last=(t,v,ho)
        gain=fader[v]*(.6+.6*vel/127)
        m=min(len(x),len(out)-at);stems[g][at:at+m]+=x[:m]*gain
        if v=='open':last[2][at:at+m]+=x[:m]*gain
        if g<3:truth.append((t,g,vel))
    lev=[db(rng.normal(0,3)) for _ in range(4)]
    return sum(s*l for s,l in zip(stems,lev))[:n],truth
def _add(a,b):
    if len(a)<len(b):a,b=b,a
    a=a.copy();a[:len(b)]+=b;return a
@njit(cache=True)
def voice(out,at,n,f0,kind,att,dec,sus,gain,cut,drive,phase,bend):
    """Band-limited enough for backing: a few partials with a moving filter."""
    lp=0.;lp2=0.;ph=phase
    for i in range(n):
        if at+i>=len(out):break
        t=i/48000.
        env=min(1.,t/att)*(sus+(1-sus)*np.exp(-t*dec))*min(1.,(n-i)/480.)
        ph+=f0*(1+bend*np.exp(-t*30))/48000.
        ph-=np.floor(ph)
        if kind==0:y=2*ph-1
        elif kind==1:y=1. if ph<.5 else -1.
        elif kind==2:y=np.sin(2*np.pi*ph)
        elif kind==3:y=np.sin(2*np.pi*ph+3*env*np.sin(4*np.pi*ph))
        else:y=np.sin(2*np.pi*ph)+.5*np.sin(4*np.pi*ph)*np.exp(-t*dec)+.33*np.sin(6*np.pi*ph)*np.exp(-2*t*dec)+.2*np.sin(8*np.pi*ph)*np.exp(-3*t*dec)
        c=min(.95,cut*(.35+.65*env)*6.2832/48000.)
        lp+=c*(y-lp);lp2+=c*(lp-lp2)
        out[at+i]+=gain*env*np.tanh(drive*lp2)/np.tanh(drive)
def band(rng,n,bpm,offset):
    """Original random parts on the drummer's grid. No sequence comes from a song."""
    beat=60/bpm;T=n/SR;root=rng.integers(28,41);scale=[0,2,3,5,7,8,10] if rng.random()<.5 else [0,2,4,5,7,9,11];out=np.zeros(n,'f4')
    prog=[int(rng.integers(0,7)) for _ in range(4)];midi=lambda m:440*2**((m-69)/12)
    deg=lambda d:scale[d%7]+12*(d//7)
    part=lambda:np.zeros(n,'f4')
    def grid(div,p,j=.008):
        for k in range(int((T-offset)/beat*div)+1):
            if rng.random()<p[k%len(p)]:
                t=offset+k*beat/div+rng.normal(0,j)
                if 0<=t<T-.05:yield k/div,t
    def noise(at,ln,g,hp):
        m=min(ln,n-at)
        if m>8:y=rng.standard_normal(m)*np.exp(-np.arange(m)/(ln/4));out[at:at+m]+=(y-lfilter([hp],[1,hp-1],y)).astype('f4')*g
    if rng.random()<.85: # bass
        b=part();k=int(rng.integers(0,5));cut=np.exp(rng.uniform(np.log(200),np.log(3500)));dec=rng.uniform(1,12);sus=rng.uniform(0,.8);dr=rng.uniform(.3,5);p=rng.random(16)*rng.uniform(.5,1.3);p[0]=1;pk=rng.random()<.5;bend=0 if rng.random()<.7 else rng.uniform(.1,1)
        for q,t in grid(choose(rng,[2,2,4]),p):
            m=root+deg(prog[int(q//4)%4])+choose(rng,[0,0,0,7,12]);voice(b,int(t*SR),int(rng.uniform(.3,1.1)*beat*SR),midi(m),k,rng.uniform(.0008,.008),dec,sus,rng.uniform(.6,1),cut,dr,rng.random(),bend)
            if pk:noise(int(t*SR),int(.006*SR),.12,.5)
        out+=b*db(rng.normal(-3,3))
    for _ in range(int(rng.integers(0,3))): # comping, strums, stabs
        b=part();k=int(rng.integers(0,5));cut=np.exp(rng.uniform(np.log(700),np.log(11000)));dec=rng.uniform(1.5,14);sus=rng.uniform(0,.5);p=rng.random(16)**2*1.2;sp=rng.uniform(0,.022);o=12*int(rng.integers(1,4));dr=rng.uniform(.3,6);ln=rng.uniform(.3,2)
        for q,t in grid(choose(rng,[1,2,2,4]),p):
            g=rng.uniform(.4,1)
            for j,d in enumerate((0,2,4,7)[:int(rng.integers(2,5))]):voice(b,int((t+j*sp)*SR),int(ln*beat*SR),midi(root+o+deg(prog[int(q//4)%4]+d)),k,rng.uniform(.0008,.01),dec,sus,g*.4,cut,dr,rng.random(),0.)
            if rng.random()<.3:noise(int(t*SR),int(rng.uniform(.003,.02)*SR),rng.uniform(.02,.15),.5)
        out+=b*db(rng.normal(-5,4))
    if rng.random()<.45: # pad
        b=part()
        for q in range(int(T/beat/4)+1):
            for d in (0,2,4):voice(b,int(max(0,offset+q*4*beat)*SR),int(4*beat*SR),midi(root+24+deg(prog[q%4]+d)),int(rng.integers(0,3)),rng.uniform(.05,.6),.3,.9,.3,rng.uniform(500,5000),1.,rng.random(),0.)
        out+=b*db(rng.normal(-8,3))
    if rng.random()<.5: # lead
        b=part();k=int(rng.integers(0,5));p=rng.random(16)**1.5;cut=rng.uniform(1500,12000);at=rng.uniform(.001,.03)
        for q,t in grid(choose(rng,[2,4]),p):voice(b,int(t*SR),int(rng.uniform(.2,1.2)*beat*SR),midi(root+36+deg(int(rng.integers(0,12)))),k,at,rng.uniform(1,12),rng.uniform(0,.7),rng.uniform(.4,1),cut,rng.uniform(.3,4),rng.random(),0.)
        out+=b*db(rng.normal(-6,3))
    if rng.random()<.35: # breath, sibilance and slow noise, never a hit
        for _ in range(int(T*rng.uniform(.3,2.5))):
            m=int(rng.uniform(.06,.5)*SR);a=int(rng.integers(0,max(1,n-m)))
            y=rng.standard_normal(m);f=np.exp(rng.uniform(np.log(1500),np.log(7000)));y=sosfilt(butter(2,[f,min(20000,f*rng.uniform(1.4,3))],'band',fs=SR,output='sos'),y)
            r=max(240,int(m*rng.uniform(.25,.6)));e=np.minimum(1,np.arange(m)/r)*np.minimum(1,(m-np.arange(m))/r);out[a:a+m]+=(y*e*db(rng.uniform(-20,-4))).astype('f4')
    return out
class Store:
    def __init__(s,root,fold):
        s.rows=json.load(open(f'{root}/data/neg-{fold}.json'));s.x=np.memmap(f'{root}/data/neg-{fold}.i16','<i2','r')
        s.by={}
        for r in s.rows:s.by.setdefault(r[0],[]).append(r)
        s.beds=[np.load(p,mmap_mode='r') for p in sorted(glob.glob(f'{root}/data/neuro/beds-{fold}/*.npy'))]
    def take(s,rng,n):
        k=rng.random()
        if s.beds and k<.18:b=choose(rng,s.beds);a=int(rng.integers(0,len(b)-n)) if len(b)>n else 0;y=np.asarray(b[a:a+n],'f4')/32768
        else:
            kind='openmic' if k<.72 or 'vocal' not in s.by else 'guitar' if k<.86 else 'vocal';y=np.zeros(0,'f4')
            while len(y)<n:
                r=choose(rng,s.by[kind]);z=np.asarray(s.x[r[2]:r[2]+r[3]],'f4')/32768;f=480;z[:f]*=np.linspace(0,1,f);z[-f:]*=np.linspace(1,0,f);y=np.concatenate([y,z])
            a=int(rng.integers(0,len(y)-n+1));y=y[a:a+n]
        y=np.pad(y,(0,n-len(y)))
        if rng.random()<.5:
            r=2**(rng.uniform(-3,3)/12);z=soxr.resample(y,SR,SR*r,'QQ')[:n];y=np.pad(z,(0,n-len(z)))
        return y
def rms(x):return float(np.sqrt((x*x).mean()+1e-12))
def room(rng,x):
    m=int(rng.uniform(.15,1.4)*SR);t=np.arange(m)/m;h=rng.standard_normal(m)*np.exp(-6.9*t);h[:int(rng.uniform(.002,.02)*SR)]*=.2
    h=lfilter([rng.uniform(.2,.9)],[1,-rng.uniform(.1,.7)],h);y=fftconvolve(x,h.astype('f4'))[:len(x)];return x+y*rms(x)/rms(y)*db(rng.uniform(-24,-6))
def peak(f,g,q):
    A=10**(g/40);w=2*np.pi*f/SR;a=np.sin(w)/(2*q);c=np.cos(w);d=1+a/A
    return np.array([1+a*A,-2*c,1-a*A])/d,np.array([d,-2*c,1-a/A])/d
@njit(cache=True)
def squash(x,th,ratio,at,re):
    g=0.;y=np.empty_like(x)
    for i in range(len(x)):
        a=abs(x[i]);g+=(a-g)*(at if a>g else re);y[i]=x[i]*(1. if g<th else (th/g)**(1-1/ratio))
    return y
def master(rng,x):
    for _ in range(int(rng.integers(0,4))):x=lfilter(*peak(np.exp(rng.uniform(np.log(50),np.log(15000))),rng.normal(0,4),rng.uniform(.4,2)),x)
    if rng.random()<.12:x=sosfilt(butter(4,rng.uniform(9000,17000),'low',fs=SR,output='sos'),x)
    x=x.astype('f4');p=np.abs(x).max()+1e-9;x/=p
    if rng.random()<.6:x=squash(x,rng.uniform(.08,.5),rng.uniform(1.5,8),rng.uniform(.002,.05),rng.uniform(.00005,.0008))
    if rng.random()<.45:d=rng.uniform(1,5);x=np.tanh(d*x/(np.abs(x).max()+1e-9))
    return (x/(np.abs(x).max()+1e-9)*db(rng.uniform(-12,-.2))).astype('f4')
def scene(rng,row,wav,mid,store,fold,wide=False,perc=False):
    """One performance, one treatment. Returns waveform and [time,class,velocity]."""
    dur=float(row['duration']);L=min(dur,rng.uniform(24,42) if fold=='train' else 40.);t0=0 if dur<=L+1 else float(rng.uniform(0,dur-L));n=int(L*SR)
    mode=rng.random();real=mode<dict(train=.45,dev=.3,blind=-1)[fold]
    if real:
        kit=choose(rng,['rusty','unruly']) if fold=='train' else 'gogodze'
        d,truth=acoustic(rng,kit,notes(mid,t0,t0+L),n,rng.random()<(.5 if row['style'].startswith('jazz') else .12),wide)
    else:
        kit=row['kit_name'];r=sf.info(wav).samplerate;x,_=sf.read(wav,start=int(t0*r),frames=int(L*r),dtype='float32',always_2d=True);x=x.mean(1)
        s=2**(rng.uniform(-2.5,2.5)/12) if fold=='train' and rng.random()<.6 else 1.
        d=soxr.resample(x,r,SR*s,'MQ')[:n];d=np.pad(d,(0,n-len(d)));truth=[(t,CLASS[v],vel) for t,v,vel in notes(mid,t0,t0+L,s) if v in CLASS and t<L]
    if rng.random()<.5:d=room(rng,d)
    if rng.random()<.35:d=squash(d.astype('f4')/(np.abs(d).max()+1e-9),rng.uniform(.1,.5),rng.uniform(2,8),rng.uniform(.002,.05),rng.uniform(.0001,.001))
    d=d/rms(d)
    # Later passes add hand percussion and note the toms: drums, but none of the three.
    more=[];o=[]
    if perc:
        import perc as P
        more=[(t,3,v) for t,k,v in notes(mid,t0,t0+L,s if not real else 1.) if k[:3]=='tom' and t<L];h=np.zeros(n,'f4')
        if rng.random()<.8:h,o=P.layer(rng,n,float(row['bpm']),(-t0)%(60/float(row['bpm'])),fold);h*=np.sort(np.abs(d))[int(.999*n)]
    # Sections without drums teach abstention inside music.
    if rng.random()<.25:
        a=int(rng.uniform(0,.7)*n);b=min(n,a+int(rng.uniform(.12,.3)*n));w=np.ones(n,'f4');w[a:b]=0;f=960;w[max(0,a-f):a]=np.linspace(1,0,min(f,a)) if a else 1;d=d*w
        truth,more=[[e for e in q if not(a-f<=e[0]*SR<b)] for q in (truth,more)]
    if perc:d=d+h
    k=rng.random();y=np.zeros(n,'f4');bpm=float(row['bpm'])
    if .08<k<.62 or k>.88:
        z=band(rng,n,bpm,(-t0)%(60/bpm));y+=z/rms(z) if rms(z)>1e-4 else 0
    if k>.55:
        z=store.take(rng,n);y+=z/rms(z) if rms(z)>1e-4 else 0
    if k>.08:d=d+y/max(rms(y),1e-6)*db(rng.normal(1.5 if wide else -1,5))
    return master(rng,d),truth+more+o,dict(kit=kit,mode='real' if real else 'egmd',backing=round(k,3),style=row['style'],id=row['id'])
def empty(rng,store,fold=None):
    n=int(rng.uniform(16,30)*SR);y=np.zeros(n,'f4');k=rng.random();o=[]
    if k<.55:z=store.take(rng,n);y+=z/max(rms(z),1e-6)
    if k>.45:z=band(rng,n,rng.uniform(65,185),rng.uniform(0,.5));y+=z/max(rms(z),1e-6)
    y=y if rms(y)>1e-5 else store.take(rng,n)
    if fold:
        import perc as P
        h,o=P.layer(rng,n,rng.uniform(65,185),rng.uniform(0,.5),fold);y=y+h*np.sort(np.abs(y))[int(.999*n)]*db(rng.uniform(-3,9))
    return master(rng,y),o,dict(kit='none',mode='drumless',backing=round(k,3))
# TEXTURE=1 repeats the same seeded scenes and stores band texture instead.
def pack(x):return lens.texture(x).astype('f2') if os.environ.get('TEXTURE') else np.log2(lens.bands(x)+2**-20).astype('f2')
def main():
    root,out,fold,ps,shard,shards=sys.argv[1:7];ps,shard,shards=int(ps),int(shard),int(shards);wave=len(sys.argv)>7
    store=Store(root,fold);files=sorted(glob.glob(f'{root}/data/egmd/{fold}/*.json'));jobs=[('scene',f) for f in files]+[('empty',i) for i in range(int(len(files)*.22))]
    feats,meta,waves=[],[],[];at=0
    for i,(kind,f) in enumerate(jobs):
        if i%shards!=shard:continue
        rng=np.random.default_rng([7707,ps,i,zlib.crc32(fold.encode())])
        if kind=='scene':x,t,m=scene(rng,json.load(open(f)),f[:-5]+'.wav',f[:-5]+'.mid',store,fold,4<=ps<10 or(ps>=10 and ps%2==1),ps>=10)
        else:x,t,m=empty(rng,store,fold if ps>=10 else None)
        z=pack(x);feats.append(z);meta.append(dict(m,set='mix' if kind=='scene' else 'drumless',at=at,n=len(z),samples=len(x),truth=[[round(float(a),5),int(b),int(c)] for a,b,c in sorted(t)]));at+=len(z)
        if wave:waves.append((np.clip(x,-1,1)*32767).astype('<i2'))
    np.concatenate(feats).tofile(f'{out}/mix-{fold}-{ps}-{shard}.f16');json.dump(meta,open(f'{out}/mix-{fold}-{ps}-{shard}.json','w'))
    if wave:np.concatenate(waves).tofile(f'{out}/mix-{fold}-{ps}-{shard}.i16')
    print(fold,ps,shard,len(meta),round(at/360000,2),'h')
if __name__=='__main__':main()
