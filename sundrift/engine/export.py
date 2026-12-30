"""Pack the published Beat This! small0 checkpoint for our local WASM kernel.
The kernel uses T,F,C storage, matrices packed in 8-column stripes, and folded batch norm.
Call: python engine/export.py /path/to/small0.ckpt engine/small0.bin --split
Requires torch and numpy. The game has no build-time Python dependency.
"""
from pathlib import Path
import numpy as np, torch, sys, hashlib
torch.set_num_threads(1)
src=Path(sys.argv[1])
print('source',hashlib.sha256(src.read_bytes()).hexdigest())
state=torch.load(src,map_location='cpu',weights_only=True)['state_dict']
parts=[]
def weight(k):return state['model.'+k].numpy()
def emit(*vals):parts.extend(v.astype('<f4').ravel() for v in vals)
def pack(x):
    channels=x.shape[-1]
    assert channels%8==0
    return x.reshape(-1,channels//8,8).transpose(1,0,2)
def norm(key):
    scale=weight(key+'.weight')/np.sqrt(weight(key+'.running_var')+1e-5)
    return scale, weight(key+'.bias')-scale*weight(key+'.running_mean')
def conv(key,n):
    scale,bias=norm(key+n)
    kernel=weight(key+'conv2d.weight').transpose(3,2,1,0)
    emit(pack(kernel*scale),bias)
def transformer(a,f):
    emit(weight(a+'.norm.gamma'),pack(weight(a+'.to_qkv.weight').T),
         weight(a+'.to_gates.weight'),weight(a+'.to_gates.bias'),
         pack(weight(a+'.to_out.0.weight').T),weight(f+'.net.0.gamma'))
    for i in ['1','4']:
        emit(pack(weight(f+'.net.'+i+'.weight').T),weight(f+'.net.'+i+'.bias'))
emit(weight('frontend.blocks.0.partial.attnF.rotary_embed.freqs'))
emit(*norm('frontend.stem.bn1d'))
conv('frontend.stem.','bn2d')
for i in range(3):
    key=f'frontend.blocks.{i}.'
    for axis in ['F','T']:transformer(key+'partial.attn'+axis,key+'partial.ff'+axis)
    conv(key,'norm')
emit(pack(weight('frontend.linear.weight').reshape(128,256,4).transpose(2,1,0)),weight('frontend.linear.bias'))
for i in range(6):
    key=f'transformer_blocks.layers.{i}.'
    transformer(key+'0',key+'1')
emit(weight('transformer_blocks.norm.gamma'),weight('task_heads.beat_downbeat_lin.weight'),
     weight('task_heads.beat_downbeat_lin.bias'))
params=np.concatenate(parts)
assert np.all(np.isfinite(params))
print('weights',len(params),'maximum',np.max(np.abs(params)))
packed=params.astype('<f4' if '--fp32' in sys.argv else '<f2')
output=Path(sys.argv[2])
if '--split' in sys.argv:
    for label,part in zip('ab',np.split(packed,2)):
        part.tofile(output.with_name(output.stem+'-'+label+output.suffix))
else:packed.tofile(output)
