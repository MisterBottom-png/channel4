"""Beat This! published checkpoint inference. No Sundrift analysis or labels.
Use from a research directory containing models/ and pcm/. See RESEARCH.md."""
import sys,json,time,os
from pathlib import Path
import numpy as np
import torch
from beat_this.inference import Audio2Frames
from beat_this.model.postprocessor import Postprocessor
torch.set_num_threads(2)
source=Path(os.environ.get('PCM','pcm'))
out=Path(os.environ.get('PREDICTIONS','predictions'))
out.mkdir(exist_ok=True)
post=Postprocessor(type='minimal')
for name in sys.argv[1:] or ['small0','final0']:
    path=Path('models')/(name+'.ckpt')
    detector=Audio2Frames(str(path),'cpu')
    for f in sorted(source.glob('*.f32')):
        dst=out/(f.stem+'-'+name+'.json')
        if dst.exists() and abs(json.loads(dst.read_text())['duration']-f.stat().st_size/384000)<.00001:continue
        samples=np.fromfile(f,'<f4').reshape(-1,2)
        start=time.perf_counter()
        spec=detector.signal2spect(samples,48000)
        beat,downbeat=detector.spect2frames(spec)
        b,d=post(beat,downbeat)
        ms=round(1000*(time.perf_counter()-start))
        result=dict(model=name,duration=len(samples)/48000,ms=ms,beats=b.tolist(),downbeats=d.tolist())
        dst.write_text(json.dumps(result,indent=2)+'\n')
        np.stack([beat.numpy(),downbeat.numpy()]).astype('<f4').tofile(dst.with_suffix('.logits'))
        if f.stem=='afterglow' and name=='small0':
            spec.numpy().astype('<f4').tofile('example.mel')
        print(name,f.stem,len(b),len(d),ms,flush=True)
