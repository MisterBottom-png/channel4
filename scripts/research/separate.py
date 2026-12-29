"""Reproduce All-In-One 1.1.0 HTDemucs separation locally on the Web Audio samples.
A fixed random seed makes the default single shift deterministic."""
import sys,json,time,random,hashlib
from pathlib import Path
from os import getenv
from fractions import Fraction
import numpy as np
import soxr,torch,soundfile
from demucs.htdemucs import HTDemucs
from demucs.states import load_model
from demucs.apply import apply_model
torch.set_num_threads(2)
weights=Path('models/955717e8-8726e21a.th')
assert hashlib.sha256(weights.read_bytes()).hexdigest()=='8726e21a993978c7ba086d3872e7608d7d5bfca646ca4aca459ffda844faa8b4'
safe=[HTDemucs,Fraction,np.dtype,(np._core.multiarray.scalar,'numpy.core.multiarray.scalar'),np.dtypes.Float64DType,np.dtypes.Float32DType]
with torch.serialization.safe_globals(safe):
    state=torch.load(weights,map_location='cpu',weights_only=True)
    model=load_model(state).eval()
out=Path(getenv('DEMIX','demix'))
tracks=sorted(Path(getenv('PCM','pcm')).glob('*.f32'))
for f in tracks:
    if sys.argv[1:] and f.stem not in sys.argv[1:]: continue
    path=out/f.stem
    path.mkdir(exist_ok=True,parents=True)
    log=path/'timing.json'
    if log.exists():continue
    random.seed(81406)
    torch.manual_seed(81406)
    start=time.perf_counter()
    wav=np.fromfile(f,'<f4').reshape(-1,2)
    x=torch.from_numpy(soxr.resample(wav,48000,model.samplerate).T.copy())
    ref=x.mean(0)
    x=(x-ref.mean())/ref.std()
    with torch.inference_mode():
        stems=apply_model(model,x[None],device='cpu',shifts=1,split=True,overlap=.25,progress=False)[0]
        stems=stems*ref.std()+ref.mean()
    for sig,name in zip(stems,model.sources):
        volume=max(1.,1.01*float(sig.abs().max()))
        soundfile.write(path/(name+'.wav'),(sig/volume).T.numpy(),model.samplerate,subtype='PCM_16')
    ms=round(1000*(time.perf_counter()-start))
    log.write_text(json.dumps({'separationMs':ms,'duration':len(wav)/48000}))
    print(f.stem,ms,flush=True)
