"""Run ADTOF-pytorch with its default cutoffs on audio files and save hits.
Hi-hat and cymbal outputs are merged. usage: python adtof.py ADTOF_DIR OUT.json a.wav ..."""
import sys,json,time
from pathlib import Path
from multiprocessing import Pool
def setup(root):
    global torch,A,model
    sys.path.insert(0,str(Path(root)/'src'))
    import torch as t;torch=t;torch.set_num_threads(1)
    import adtof_pytorch as a;A=a
    model=A.create_frame_rnn_model(A.calculate_n_bins());model.eval()
    model=A.load_pytorch_weights(model,str(A.get_default_weights_path()),strict=False)
def one(path):
    x=A.load_audio_for_model(path)
    with torch.no_grad():pred=model(x).numpy()
    peaks=A.PeakPicker(thresholds=A.FRAME_RNN_THRESHOLDS,fps=100).pick(pred,labels=A.LABELS_5,label_offset=0)[0]
    return dict(name=Path(path).name,duration=pred.shape[1]/100,hits={str(k):[float(t) for t in v] for k,v in peaks.items()})
if __name__=='__main__':
    root,out,*files=sys.argv[1:]
    with Pool(4,setup,(root,)) as p:rows=p.map(one,files,chunksize=1)
    Path(out).parent.mkdir(parents=True,exist_ok=True)
    Path(out).write_text(json.dumps(rows));print('saved',len(rows),out)
