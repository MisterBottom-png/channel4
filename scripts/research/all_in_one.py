"""Run unmodified eight-fold Harmonix inference on all separated tracks.
The compatibility block allows madmom 0.16.1 on current Python, NumPy and SciPy."""
import sys,json,time,collections,collections.abc
from pathlib import Path
from os import getenv
import numpy as np
from scipy import signal
import torch
if not hasattr(torch.cuda,'_device_t'):torch.cuda._device_t=torch.device  # NATTEN 0.17 type alias
for key,typ in (('float',float),('int',int),('complex',complex),('bool',bool),('object',object)):
    if key not in np.__dict__:setattr(np,key,typ)
collections.MutableSequence=collections.abc.MutableSequence
collections.MutableMapping=collections.abc.MutableMapping
for key in ('hann','hamming','kaiser','blackman'):
    if not hasattr(signal,key):setattr(signal,key,getattr(signal.windows,key))
# NATTEN's testing utility asks a CPU-only PyTorch for the CUDA version
# at import. Report no device for that capability check.
from unittest.mock import patch
with patch.object(torch.cuda,'get_device_capability',return_value=(0,0)):
    import natten.functional as ops
# Same relative-bias and AV kernels. Keyword moved in NATTEN 0.17.
if not hasattr(ops,'natten1dav'):
    ops.natten1dav,ops.natten2dav=ops.na1d_av,ops.na2d_av
    ops.natten1dqkrpb=lambda q,k,b,w,d:ops.na1d_qk(q,k,w,d,rpb=b)
    ops.natten2dqkrpb=lambda q,k,b,w,d:ops.na2d_qk(q,k,w,d,rpb=b)
import allin1
from allin1.spectrogram import extract_spectrograms
from allin1.models import loaders
from allin1.helpers import run_inference
torch.set_num_threads(2)
# The standard checkpoint loader expects a Hugging Face cache. Use local files.
loaders.hf_hub_download=lambda repo_id,filename,cache_dir:str(Path('models')/filename)
model=loaders.load_pretrained_model('harmonix-all',device='cpu')
out=Path(getenv('PREDICTIONS','predictions'))
out.mkdir(exist_ok=True)
for path in sorted(Path(getenv('DEMIX','demix')).glob('*')):
    if sys.argv[1:] and path.name not in sys.argv[1:]:continue
    if not (path/'timing.json').exists():continue
    dest=out/(path.name+'-allin1.json')
    if dest.exists():continue
    sep=json.loads((path/'timing.json').read_text())
    start=time.perf_counter()
    spec=extract_spectrograms([path],Path(getenv('SPEC','spec')),multiprocess=False)[0]
    with torch.inference_mode():
        pred=run_inference(path,spec,model,'cpu',False,False)
    ms=round(1000*(time.perf_counter()-start))+sep['separationMs']
    data={'model':'harmonix-all',**sep,'ms':ms,'beats':pred.beats,'downbeats':pred.downbeats,
        'sections':[float(s.start) for s in pred.segments],'form':[s.label for s in pred.segments]}
    dest.write_text(json.dumps(data,indent=2)+'\n')
    print(path.name,len(data['beats']),len(data['downbeats']),data['sections'],ms,flush=True)
