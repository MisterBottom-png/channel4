"""Overlap details on the two development kits: all three drums at once, with and without something already ringing.
usage: python devclips.py DATA MODEL.bin kick,snare,cymbal ..."""
import sys,json
import numpy as np,torch
from net import load
from pool import Shard
from score import overlap,triples
from t6cut import decide,load as fload
import evalu
torch.set_num_threads(1);D=sys.argv[1];cl={n:Shard(D,n) for n in('add-dev','kit-dev')};rows={n:fload(f'{D}/feat/{n}') for n in cl}
def line(name,est):
    t=np.zeros((4,2),int);f=[]
    for n in cl:r,_=overlap(rows[n][0]['rows'],est[n]);t+=np.array([r['triples'],r['dry'],r['cymbal_ringing'],r['snare_ringing']]);f.append(round(r['f1'],1))
    print(f'{name:44s} F1 {f} all three {t[0,0]}/{t[0,1]} | dry {t[1,0]}/{t[1,1]} | cymbal ringing {t[2,0]}/{t[2,1]} | snare ringing {t[3,0]}/{t[3,1]}')
line('T6',{n:None for n in cl});line('T6, cymbal cutoff 0.06',{n:decide(*rows[n],(.51,.57,.06)) for n in cl})
for b,c in zip(sys.argv[2::2],sys.argv[3::2]):
    net,_,_=load(b);c=[float(v) for v in c.split(',')];e={}
    for n,h in cl.items():
        assert [r['tag'] is not None for r in rows[n][0]['rows']] and len(h.n)==len(rows[n][0]['rows'])
        e[n]=[[q[k][q[k][:,1]>=c[k],0].tolist() for k in range(3)] for q in map(evalu.peaks,evalu.run(net,[h.x[a:a+k] for a,k in zip(h.a,h.n)]))]
    line('/'.join(b.split('/')[-2:]),e)
