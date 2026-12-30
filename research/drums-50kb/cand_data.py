"""T6 candidate features (996 columns) for the training sound of the T6-based detectors.
Takes a fixed random part of each training source. usage: python cand_data.py DATA"""
import sys,json,subprocess,shutil
from pathlib import Path
import numpy as np,soundfile as sf,soxr
D=Path(sys.argv[1]);here=Path(__file__).parent;r=np.random.default_rng(5);tmp=D/'f32/cand';out=D/'cand';out.mkdir(exist_ok=True)
def put(name,x,sr):
    x=x if x.ndim==1 else x.mean(1);x=x if sr==48000 else soxr.resample(x,sr,48000).astype('f4');x=x/max(1,np.abs(x).max()/.98);p=tmp/f'{name}.f32';np.repeat(x[:,None],2,1).astype('<f4').tofile(p);return str(p)
def run(tag,files,evs):
    """files -> features, stored as 16-bit floats with their labels"""
    subprocess.run(['node',str(here/'feats.mjs'),'files',str(tmp/tag),'wide',*files],check=True,stdout=subprocess.DEVNULL);m=json.loads((tmp/f'{tag}.json').read_text())
    x=np.fromfile(tmp/f'{tag}.f32','<f4').reshape(-1,m['width']);np.save(out/f'{tag}.npy',x.astype('f2'));rows=[dict(offset=q['offset'],n=q['n'],duration=q['duration'],ev=e) for q,e in zip(m['rows'],evs)]
    (out/f'{tag}.json').write_text(json.dumps(rows));[Path(f).unlink() for f in files];(tmp/f'{tag}.f32').unlink();print(tag,len(rows),'items',len(x),'candidates',flush=True)
def shard(n):return json.loads((D/f'shards/{n}.json').read_text())
want=sys.argv[2:] or ['egmd','star','slakh','scenes','clips']
tmp.mkdir(parents=True,exist_ok=True)
if 'egmd' in want:
    P={q['id']:q for q in json.loads((D/'egmd/pick.json').read_text())};R=shard('egmd');I=r.permutation(len(R))[:130];fs=[];es=[]
    for i in I:
        x,sr=sf.read(D/'egmd'/P[R[i]['id']]['wav'],dtype='float32',frames=44100*60);fs.append(put(f'e{i}',x,sr));es.append([e for e in R[i]['ev'] if e[0]<len(x)/sr])
    run('egmd',fs,es)
if 'star' in want:
    R=[q for q in shard('star') if q['part']=='mix'];I=r.permutation(len(R))[:130];S=D/'star/data/training';w={p.stem.split('_mix_')[0]:p for p in S.glob('*/audio/mix/*.flac')}
    fs=[];es=[]
    for i in I:x,sr=sf.read(w[R[i]['song']],dtype='float32');fs.append(put(f's{i}',x,sr));es.append(R[i]['ev'])
    run('star',fs,es)
if 'slakh' in want:
    R=[q for q in shard('slakh') if q['part']=='mix'];I=r.permutation(len(R))[:70];fs=[];es=[]
    for i in I:x,sr=sf.read(D/f"slakh/mix/{R[i]['song']}.flac",dtype='float32',frames=44100*60);fs.append(put(f'k{i}',x,sr));es.append([e for e in R[i]['ev'] if e[0]<60])
    run('slakh',fs,es)
if 'scenes' in want:
    R=json.loads((D/'clips/scenes-a.json').read_text());X=np.memmap(D/'clips/scenes-a.i16','<i2',mode='r')
    for j in range(2):
        fs=[];es=[]
        for i in range(j*900,j*900+900):q=R[i];fs.append(put(f'c{i}',X[q['offset']:q['offset']+q['n']].astype('f4')/32767,48000));es.append([[t,k,1 if g>.02 else .3] for t,k,g in q['events']])
        run(f'scenes{j}',fs,es)
if 'clips' in want:
    subprocess.run(['node',str(here/'feats.mjs'),'clips',str(tmp/'clips'),'wide',str(D),'add-train'],check=True);m=json.loads((tmp/'clips.json').read_text())
    x=np.memmap(tmp/'clips.f32','<f4',mode='r').reshape(-1,m['width']);np.save(out/'clips.npy',x.astype('f2'));(out/'clips.json').write_text(json.dumps([dict(offset=q['offset'],n=q['n'],duration=q['duration'],ev=[[t,k,1] for k,t in q['tag']['truth']]) for q in m['rows']]));(tmp/'clips.f32').unlink()
