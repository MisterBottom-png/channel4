"""Reference notes of the SNARE.md songs, and the earlier song sets beside them. Songs whose
notes do not line up with the sound are left out. No detector is read.
usage: refs.py ROOT OLD_REFS.json OUT.json"""
import sys,os,json,glob,soundfile as sf,soxr
sys.path.insert(0,os.path.join(os.path.dirname(os.path.abspath(__file__)),'../train'))
import scenes,songs
root,old,out=sys.argv[1:4];R=[];left=[]
for p in sorted(glob.glob(root+'/fresh/snaretest/*.flac')):
    c=os.path.basename(p)[:-5];x,r=sf.read(p,dtype='float32',always_2d=True);n=len(x)/r;T=[e for e in songs.star_truth(p[:-5]+'.txt') if 0<=e[0]<n];x=x.mean(1)
    if not T:left.append((c,'no notes'));continue
    l=songs.lag(scenes.pack(soxr.resample(x,r,48000) if r!=48000 else x),T)
    if l[1]<.8:left.append((c,l));continue
    R.append(dict(set='songs-new',clip=c,file=p,seconds=n,truth=[sorted({round(t,5) for t,k,v in T if k==q and v>=12}) for q in range(3)],soft=[sorted({round(t,5) for t,k,v in T if k==q and v<12}) for q in range(3)],other=sorted({round(t,5) for t,k,v in T if k==3})))
print(len(R),'songs',round(sum(r['seconds'] for r in R)/60,1),'min, wanted',[sum(len(r['truth'][k]) for r in R) for k in range(3)],'other drums',sum(len(r['other']) for r in R));print('left out',left)
json.dump(R+json.load(open(old)),open(out,'w'))
