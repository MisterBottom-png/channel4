"""Float32 reference forward pass for development and final scoring.
Do not read target data or infer the split from any audio name."""
from pathlib import Path
import numpy as np
import sys,time,torch
import fit_timbre as base

def evaluate(directory,checkpoint,out):
    torch.use_deterministic_algorithms(True);torch.set_num_threads(1)
    inp=directory/'input.json'
    obj=base.verified(inp)
    x=base.block(directory,obj['data'])
    signals=torch.from_numpy(np.frombuffer(x,np.int8).copy().reshape(obj['count'],obj['frames'],184)).float()
    net=base.restore(base.verified(checkpoint))
    data=base.prepare(signals,net.mode)
    st=time.perf_counter()
    globalLogits,parts=base.infer(net,data)
    elapsed=time.perf_counter()-st
    combined=torch.cat([globalLogits,parts.permute(0,2,1,3).flatten(2)],-1).sigmoid().numpy()
    raw=np.rint(combined*255).astype(np.uint8).tobytes()
    Path(out+'.bin').open('xb').write(raw)
    base.store(Path(out+'.json'),{'input':base.digest(inp.read_bytes()),'checkpoint':base.digest(checkpoint.read_bytes()),
         'source':base.digest(Path(__file__).read_bytes()),'seconds':elapsed,'float32':True,
         'output':base.digest(raw),'count':obj['count'],'frames':obj['frames']})
    print(out.split('/')[-1],obj['count'],round(elapsed,3),flush=True)

if __name__=='__main__':
    root,folder,*pairs=sys.argv[1:]
    root=Path(root)
    for pair in pairs:
        src,out=pair.split(':')
        evaluate(root/folder,root/(src+'.json'),str(root/out))
