"""Independent PyTorch activations on validation only. Do not retain labels or audio."""
from hierarchy import soft_model,outputs,dataset,setup,save,digest,Path,sys
import base64

def forecast(root,base,src,dest):
    setup(756)
    model,meta=soft_model(src)
    data,_=dataset(root,base,'dev',{109:base/'detail',136:base/'timing'}.get(meta['config']['width']))
    pred=outputs(model,data)
    def packed(x):return base64.b64encode(x.numpy().astype('<f4').tobytes()).decode()
    rows={}
    for key,z in pred.items():
        rows[key]=[packed(z[0].sigmoid()),packed(z[4:].T.softmax(1))]
    save(dest,{'model':digest(src.read_bytes()),'rows':rows})
if __name__=='__main__':forecast(*map(Path,sys.argv[1:]))
