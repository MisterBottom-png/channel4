"""Reference notes of the song tests, all with the keys of WHOLE.md. No detector is read.
usage: refs.py ROOT OUT.json"""
import sys,os,json,glob,numpy as np,soundfile as sf
sys.path.insert(0,os.path.join(os.path.dirname(os.path.abspath(__file__)),'../train'))
import scenes,songs
from notes import kit,drums,STD
from star_get import TEST
root,out=sys.argv[1:3];NOTES=json.load(open(root+'/songs/notes.json'));R=[];left=[]
def add(set_,clip,path,T,n):
    T=[e for e in T if 0<=e[0]<n];R.append(dict(set=set_,clip=clip,file=path,seconds=n,truth=[sorted({round(t,5) for t,k,v in T if k==c and v>=12}) for c in range(3)],soft=[sorted({round(t,5) for t,k,v in T if k==c and v<12}) for c in range(3)],other=sorted({round(t,5) for t,k,v in T if k==3})))
def fits(x,r,T):
    import soxr
    return songs.lag(scenes.pack(soxr.resample(x,r,48000) if r!=48000 else x),T)
for p in sorted(glob.glob(root+'/fresh/startest/*.flac')):
    K=p.split('_mix_')[1][:-5];add('songs-new-kit' if K in TEST else 'songs-known-kit',os.path.basename(p)[:-5],p,songs.star_truth(p[:-5]+'.txt'),sf.info(p).duration)
for p in sorted(glob.glob(root+'/songs/test/*.json')):
    s=os.path.basename(p)[:-5]
    if kit(s)!=songs.TESTKIT:continue
    t0=json.load(open(p))['t0'];x,r=sf.read(p[:-5]+'.flac',dtype='float32');T=[(t-t0,k,v) for t,k,v in songs.slakh_truth(s,NOTES,drums,kit,STD)];l=fits(x,r,[e for e in T if 0<=e[0]<len(x)/r])
    if l[1]<.8:left.append((s,l));continue
    add('slakh-new-kit',s,p[:-5]+'.flac',T,len(x)/r)
for d in('slakh30','slakh60'):
    for s in sorted(json.load(open(f'{root}/fresh/{d}/refs.json'))):
        p=f'{root}/fresh/{d}/{s}.wav';x,r=sf.read(p,dtype='float32');T=songs.slakh_truth(s,NOTES,drums,kit,STD);l=fits(x,r,T)
        if l[1]<.8:left.append((s,l));continue
        add('slakh-60',s,p,T,len(x)/r)
json.dump(R,open(out,'w'));import collections
for q in dict.fromkeys(r['set'] for r in R):
    v=[r for r in R if r['set']==q];print(q,len(v),'songs',round(sum(r['seconds'] for r in v)/60,1),'min, wanted',[sum(len(r['truth'][k]) for r in v) for k in range(3)],'ignored',[sum(len(r['soft'][k]) for r in v) for k in range(3)],'other drums',sum(len(r['other']) for r in v))
print('left out for shifted notes',left)
