"""What does each Slakh kit really play for each drum note? Listens to drum-only
tracks at hits that stand alone. usage: notes.py ROOT -> ROOT/songs/notes.json"""
import sys,os,re,json,glob,collections,numpy as np,soundfile as sf,soxr,mido
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
import lens
root=sys.argv[1];STD={35:0,36:0,38:1,40:1,37:1,42:2,44:2,46:2,49:2,51:2,52:2,53:2,55:2,57:2,59:2}
midi={p.split('/')[-2]:p for p in glob.glob(root+'/fresh/midis/**/all_src.mid',recursive=True)}
def kit(song):
    for s,b in re.findall(r'^  (S\d+):\n((?:    .*\n?)+)',open(f'{root}/songs/meta/{song}.yaml').read(),re.M):
        if 'is_drum: true' in b:return re.search(r'plugin_name: (.*)\.nkm',b)[1]
def drums(song):
    t=0;o=[]
    for m in mido.MidiFile(midi[song]):
        t+=m.time
        if m.type=='note_on' and m.velocity and m.channel==9:o.append((t,m.note,m.velocity))
    return o
if __name__=='__main__':
    F=collections.defaultdict(list)
    for p in sorted(glob.glob(root+'/songs/stem/*.flac')):
        song=os.path.basename(p)[:-5]
        try:x,r=sf.read(p,dtype='float32')
        except Exception:continue
        x=x if x.ndim==1 else x.mean(1);x=soxr.resample(x,r,48000,'MQ');M=lens.bands(x);top=np.sort(M.max(1))[int(.99*len(M))];ev=drums(song);T=np.array([e[0] for e in ev]);K=kit(song);seen=collections.Counter()
        for i,(t,n,v) in enumerate(ev):
            if v<40 or seen[n]>=25 or (np.abs(np.delete(T,i)-t)<.11).any():continue
            a=int(round(t*100))
            if a<4 or a+12>=len(M):continue
            pre=M[a-4:a-1].mean(0);now=M[a-1:a+5].max(0);late=M[a+8:a+12].mean(0);seen[n]+=1
            F[K,n].append(np.concatenate([np.maximum(now-pre,0)/top,np.maximum(late-pre,0)/top]))
    TOM={41,43,45,47,48,50};out={}
    # Shape: loudness per band of the attack and of what is left 0.1 s later, without
    # the overall level. Two hits of one drum agree at .95 and more.
    def shape(V):
        m=np.log2(np.median(V,0)+3e-5);m=np.concatenate([m[:40]-m[:40].mean(),(m[40:]-m[:40]).clip(-6,1)*.5]);return m-m.mean()
    like=lambda a,b:float(a@b/np.linalg.norm(a)/np.linalg.norm(b))
    for K in sorted({k for k,_ in F}):
        G={n:np.array(V) for (k,n),V in F.items() if k==K and len(V)>=4};level={n:float(np.median(V[:,:40].max(1))) for n,V in G.items()};ref={n:shape(V) for n,V in G.items() if n in STD and level[n]>6e-4};o=out[K]={}
        for n,V in sorted(G.items()):
            d=dict(hits=len(V),level=round(level[n],4))
            if n in STD:d['use']='as named' if level[n]>6e-4 else 'silent'
            elif level[n]<=6e-4:d['use']='silent'
            else:
                c,m=max((like(shape(V),r),m) for m,r in ref.items()) if ref else (0,None);d.update(nearest=m,agree=round(c,3));d['use']='other' if c<(.97 if n in TOM else .8) else 'ignore '+('kick','snare','cymbal')[STD[m]]
            o[n]=d
    json.dump(out,open(root+'/songs/notes.json','w'),indent=1)
    for K,o in out.items():print(K,'; '.join(f"{n}{'*' if n in STD else ''} {v['use']} {v.get('nearest','')} {v.get('agree',v['level'])}" for n,v in o.items()))
