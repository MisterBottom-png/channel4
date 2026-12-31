"""More single hits for the second set of scenes: STAR Drums (20 sampled kits), Slakh (8 kits), toms from E-GMD, and the kits of the
owner's neurofunk training songs. Development and test kits are not touched. usage: python shots2.py DATA"""
import os
for k in ("OPENBLAS_NUM_THREADS","OMP_NUM_THREADS","MKL_NUM_THREADS"):os.environ[k]="1"
import sys,json,random,collections
from pathlib import Path
from multiprocessing import Pool
import numpy as np,soundfile as sf,soxr
import front
from align import notes,lag
from shots import trim
D=Path(sys.argv[1]) if len(sys.argv)>1 else Path('.');SR=48000;here=Path(__file__).parent
KIND=dict(BD='kick',SD='snare',CHH='cymbals',OHH='cymbals',CRC='cymbals',RD='cymbals',RB='cymbals',SPC='cymbals',CHC='cymbals',HT='tom',MT='tom',LT='tom',CL='other',TB='other',CB='other');LONG={'OHH','CRC','RD','RB','SPC','CHC'}
def cut(x,sr,v,bank,shift,easy=False):
    """v: rows (time, kind, long?, velocity), every note of the part. Keeps hits with nothing close before or after."""
    v=sorted(((t+shift,*r) for t,*r in v),key=lambda q:q[0]);out=[];end=len(x)/sr
    for i,(t,kind,long,vel) in enumerate(v):
        j=i+1;after=(v[j][0] if j<len(v) else end)-t;before=t-(v[i-1][0] if i else -9)
        if kind is None or before<(.15 if easy else .3) or after<(.2 if easy else .3 if kind in('kick','tom') else .2 if kind in('snare','other') else .3) or vel<8 or t<.02:continue
        a=int((t-.004)*sr);y=x[a:a+int(min(after-.012,3)*sr)];pre=x[max(0,a-int(.03*sr)):max(1,a-int(.004*sr))]
        if len(y)<.1*sr or np.abs(y).max()<.004 or np.abs(pre).max()>(.15 if easy else .06)*np.abs(y).max():continue
        out.append(dict(x=trim(soxr.resample(y,sr,SR)),bank=bank,kind=kind,cat=('long' if long else 'short') if kind=='cymbals' else '',vel='low' if vel<45 else 'high',s=int(vel)))
    return out
def star(m):
    m=Path(m);i,kit=m.stem.split('_mix_');x,sr=sf.read(m,dtype='float32');y,_=sf.read(m.parents[1]/f'non_drum/{i}_non_drum.flac',dtype='float32');x=front.mono(x);y=front.mono(y);L=min(len(x),len(y))//480*480;d=x[:L]-y[:L];v=[]
    for l in (m.parents[2]/f'annotation/{m.stem}.txt').read_text().split('\n'):
        c=l.split('\t')
        if len(c)==3:v.append((float(c[0]),KIND.get(c[1]),c[1] in LONG,int(c[2])))
    if len(v)<9:return []
    s,p,_,_=lag(d,sr,[r[0] for r in v if r[3]>25]);return cut(d,sr,v,'star:'+kit,s,True) if p>.3 and abs(s)<.09 else []
def slakh(r):
    M=json.loads((here/'slakh-kits.json').read_text())['kits'].get(r['kits'][0] if len(r['kits'])==1 else '')
    if not M or len(r['events'])<9:return []
    d=front.mono(sf.read(D/f"slakh/drums/{r['name']}.flac",dtype='float32')[0]);s,p,_,_=lag(d,r['sr'],[t for t,n,v in r['events'] if v>25]);K={0:'kick',1:'snare',2:'cymbals'}
    return cut(d,r['sr'],[(t,K.get(M.get(str(n))),n in(46,49,51,53,55,57,52,59),v) for t,n,v in r['events']],'slakh:'+r['kits'][0],s) if p>.3 and abs(s)<.09 else []
def toms(r):
    A=json.loads((D/'egmd/align.json').read_text())[r['wav']];x,sr=sf.read(D/'egmd'/r['wav'],dtype='float32')
    return cut(front.mono(x),sr,[(t,'tom' if n in(41,43,45,47,48,50,58) else None,False,v) for t,n,v in notes(D/'egmd'/r['mid'])],'egmd:'+r['kit_name'],A['shift']) if A['peak']>.35 else []
def neuro():
    import neuro as N;out=[]
    for root,tag in [(N.R(D),'')]+[(D/f'neuro/v{v}',f'v{v}') for v in range(1,5)]:
        for s in json.loads((N.R(D)/'splits.json').read_text())['train']:
            with np.load(root/f'kits/{s}.npz',allow_pickle=False) as z:
                for k in z.files:out.append(dict(x=trim(z[k].astype('f4')/32768),bank=f'neuro:{s}{tag}',kind=dict(k='kick',s='snare').get(k[0],'cymbals'),cat=('long' if k[0] in 'orx' else 'short') if k[0] not in 'ks' else '',vel='low' if k in('s2','s3') else 'high'))
    return out
if __name__=='__main__':
    with Pool(3) as p:
        E=[y for z in p.imap(star,sorted(map(str,(D/'star/data/training').glob('*/audio/mix/*.flac'))),chunksize=4) for y in z];print('star',len(E),flush=True)
        E+=[y for z in p.imap(slakh,json.loads((D/'slakh/index.json').read_text()),chunksize=4) for y in z];print('+slakh',len(E),flush=True)
        E+=[y for z in p.imap(toms,json.loads((D/'egmd/pick.json').read_text()),chunksize=8) for y in z];print('+toms',len(E),flush=True)
    rng=random.Random(6);rng.shuffle(E);E.sort(key=lambda e:-min(len(e['x']),36000)//12000);cnt=collections.Counter();keep=[]   # longer tails first
    for e in E:
        c=(e['bank'],e['kind'],e['cat'],e['vel']);cnt[c]+=1
        if cnt[c]<=16:keep.append(e)
    keep+=neuro();old=json.loads((D/'clips/shots.json').read_text());X=np.memmap(D/'clips/shots.f32',dtype='<f4',mode='r');rows=[];off=0
    with open(D/'clips/shots2.f32','wb') as f:
        for s in old:f.write(X[s['offset']:s['offset']+s['n']].tobytes());rows.append(dict(s,offset=off));off+=s['n']
        for s in keep:x=s.pop('x');f.write(x.astype('<f4').tobytes());rows.append(dict(s,offset=off,n=len(x)));off+=len(x)
    (D/'clips/shots2.json').write_text(json.dumps(rows));print(len(rows),'hits',round(off/SR),'seconds')
    print(collections.Counter((r['bank'].split(':')[0],r['kind']) for r in rows));print('kits with all three',collections.Counter(b.split(':')[0] for b in {r['bank'] for r in rows} if all(any(r['bank']==b and r['kind']==k for r in rows) for k in('kick','snare','cymbals'))))
