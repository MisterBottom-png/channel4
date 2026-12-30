"""Make music without drums from the development songs: every separate track except drums and percussion.
Never opens a locked song. usage: python drumless.py DATA"""
import json,sys
from pathlib import Path
import numpy as np,soundfile as sf,yaml
from decode import load48
D=Path(sys.argv[1]);R=D/'MDBDrums/MDB Drums/audio/multi-tracks'
bad=('drum','percussion','tambourine','shaker','cymbal','cowbell','conga','bongo','clap','snare','tabla','timpani','maracas','guiro','claps','triangle','beatbox','bell','gong')
out=D/'f32/drumless-dev';wav=D/'wav/drumless-dev';out.mkdir(parents=True,exist_ok=True);wav.mkdir(parents=True,exist_ok=True)
info={}
for s in json.loads(Path(__file__).with_name('locked-songs.json').read_text())['dev']:
    d=R/f'MusicDelta_{s}';m=yaml.safe_load(next(d.glob('*METADATA.yaml')).read_text())
    use=[];skip=[]
    for v in m['stems'].values():(skip if any(b in str(v['instrument']).lower() for b in bad) else use).append((v['instrument'],d/m['stem_dir']/v['filename']))
    x=0
    for _,f in use:
        y=load48(f);n=len(y) if np.isscalar(x) else min(len(x),len(y));x=y[:n]+(0 if np.isscalar(x) else x[:n])
    x=x/max(1,np.abs(x).max()/.98);(out/f'{s}.f32').write_bytes(x.astype('<f4').tobytes())
    sf.write(wav/f'{s}.wav',x,48000,subtype='PCM_16');np.save(D/'wav'/f'{s}-nodrums.npy',x.mean(1).astype('f4'))
    info[s]=dict(minutes=len(x)/48000/60,used=[a for a,_ in use],left_out=[a for a,_ in skip],bleed=m.get('has_bleed'))
    print(s,round(info[s]['minutes'],2),info[s]['used'],'| out:',info[s]['left_out'],'| bleed',m.get('has_bleed'))
json.dump(info,open(D/'out/drumless-dev.json','w'))
print('total minutes',sum(v['minutes'] for v in info.values()))
