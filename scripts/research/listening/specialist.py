"""One pinned, independent CPU reference. No training or reported real
transfer on MusicNet, which occurs in JIT-MPE's training data. Requires
a local source tree (Frieve-A/jit-mpe 08bbd5acbb223962895f847a86c2d47a36179896)
and model directory (HF 00940a9dd2aeeec362d2e0a467d846ae54f6dfca).
Only the verified numerical modules are staged in a temporary directory.
The external project's own scorers are not loaded. All outputs are sealed
before the independent scoring process. No game runtime dependencies."""
from pathlib import Path
import tempfile,hashlib,time,sys,json,types
import torch,numpy as np,soxr
def sha(x):return hashlib.sha256(x).hexdigest()
SOURCE={
    'frontend.py':'88a0dde916af3d6a1394f67cefde4a3250f41ce35af5e7d325d9b00efd901bcd',
    'models.py':'5532357a89c113fc2896ba4a1800d38c048e1e0b3503667f5d037ace25f3dd5a',
    'eval/deadline.py':'3f5fc387bf23e7505c27cc6ee64dfcd1b6cf81792716608cd1592a4e2d41aeca'
}
WEIGHTS={
    'S-s1.safetensors':'54c053610496ccc757551f718de97f70438b7c81044e71bba6e3e1be52cf4ae8',
    'S-s1.calibration.json':'13375e7be57c5e7fe26e22fb6829daa101fdc013645a9bc1fdade95bd069b749',
    'head-selection-s1.json':'ddaf44d54ec17c502ba10a12e1ab16e691741f504c3d628a4e139e6add67cee9'
}
def read(p,h):
    b=p.read_bytes()
    if sha(b)!=h:raise ValueError('Digest mismatch '+p.name)
    return b
def build(tree,weights,folder):
    base=folder/'jit_mpe'
    (base/'eval').mkdir(parents=True)
    (base/'__init__.py').touch()
    (base/'eval'/'__init__.py').touch()
    for path,h in SOURCE.items():
        b=read(tree/'jit_mpe'/path,h)
        (base/path).write_bytes(b.replace(b'from . import scoring, semitone',b''))
    sys.path.insert(0,str(folder))
    from jit_mpe.models import build as make_model
    from jit_mpe.frontend import Frontend
    from jit_mpe.eval import deadline
    raw,calib,config=[read(weights/f,h) for f,h in WEIGHTS.items()]
    model=make_model('S')
    size=int.from_bytes(raw[:8],'little')
    state={}
    for k,v in json.loads(raw[8:8+size]).items():
        if v['dtype']!='F32':raise ValueError('F32 only')
        lo,hi=v['data_offsets']
        state[k]=torch.frombuffer(bytearray(raw[8+size+lo:8+size+hi]),dtype=torch.float32).reshape(v['shape'])
    model.load_state_dict(state,strict=True)
    model.eval()
    cal=json.loads(calib)
    bias=[]
    for k in range(21,109):
        reg='21-47' if k<=47 else '48-71' if k<=71 else '72-91' if k<=91 else ''
        bias.append(cal['registers'].get(reg,cal['global']))
    bias=torch.tensor(bias,dtype=torch.float64)
    system=types.SimpleNamespace(model=model,active=lambda z:z.double()+bias>=0)
    head=json.loads(config)['systems']['S']['full']
    if head!=8 or tuple(cal['delays'])!=model.delays:raise ValueError('Unexpected head')
    return system,deadline,Frontend(),head

@torch.inference_mode()
def measure(folder,tree,weights,root,output):
    torch.set_num_threads(1)
    torch.manual_seed(0)
    torch.use_deterministic_algorithms(True)
    t=time.perf_counter()
    system,deadline,frontend,head=build(tree,weights,folder)
    init=time.perf_counter()-t
    manifest=read(root/'input.json',(root/'input.json.seal').read_text().strip())
    inputs=json.loads(manifest)
    results=[]
    for info in inputs['files']:
        x=np.frombuffer(read(root/(str(info['index'])+'.f32'),info['pcm']),np.float32)
        t=time.perf_counter()
        y=soxr.resample(x,inputs['rate'],44100)
        data=deadline.analyse(y,frontend)
        t1=time.perf_counter()
        frames=deadline.system_frames(system,*data)
        y=deadline.full_length(frames[head],np.arange(info['frames'])/25.)
        t2=time.perf_counter()
        pitch=[(69+12*np.log2(row[row>0]/440)).tolist() for row in y]
        results.append({**info,'ms':(t2-t)*1e3,'front':(t1-t)*1e3,'pitches':pitch})
        if len(results)%50==1:print(len(results),round((t2-t)*1e3,1),flush=True)
    report=dict(source=SOURCE,weights=WEIGHTS,script=sha(Path(__file__).read_bytes()),torch=torch.__version__,numpy=np.__version__,soxr=soxr.__version__,init=init,inputs=sha(manifest),head=head,results=results)
    raw=(json.dumps(report,separators=(',',':'))+'\n').encode()
    output.open('xb').write(raw)
    Path(str(output)+'.seal').open('x').write(sha(raw)+'\n')

if __name__=='__main__':
    with tempfile.TemporaryDirectory() as d:measure(Path(d),*map(Path,sys.argv[1:]))
