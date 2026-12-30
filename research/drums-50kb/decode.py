"""Decode audio to 48 kHz interleaved stereo float32 for the detector.
usage: python decode.py OUTDIR a.wav b.wav ...  (writes OUTDIR/<name>.f32)"""
import sys
from pathlib import Path
from concurrent.futures import ProcessPoolExecutor
import numpy as np,soundfile as sf,soxr
def load48(path):
    x,sr=sf.read(path,dtype='float32',always_2d=True)
    if x.shape[1]==1:x=np.repeat(x,2,1)
    x=x[:,:2]
    if sr!=48000:x=soxr.resample(x,sr,48000,quality='HQ')
    return x.astype('<f4')
def one(a):
    p,o=a;f=Path(o)/(Path(p).stem+'.f32')
    if not f.exists():f.write_bytes(np.ascontiguousarray(load48(p)).tobytes())
    return str(f)
if __name__=='__main__':
    o,*fs=sys.argv[1:];Path(o).mkdir(parents=True,exist_ok=True)
    with ProcessPoolExecutor(4) as ex:list(ex.map(one,[(f,o) for f in fs]))
    print('decoded',len(fs))
