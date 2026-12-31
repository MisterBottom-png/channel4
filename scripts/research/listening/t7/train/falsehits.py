"""False hits against found hits on development panels, T7 beside T6.
usage: falsehits.py ROOT RUN[,RUN..]"""
import sys,os,itertools,numpy as np,torch
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
import choose
from develop import Dev,PANELS
torch.set_num_threads(int(os.environ.get('OMP_NUM_THREADS','2')));root=sys.argv[1];dev=None
choose.GRID=np.round(np.arange(-3,5.01,.25),3);names=('kick','snare','cymbal');G={'mix':(0,1),'neuro':(2,),'hist':(3,4,5)}
for name in sys.argv[2].split(','):
    net,A=choose.restore(root,name);dev=dev or Dev(root,A['pack'],A['planes']);acts=dev.activations(net,torch);C=choose.curves(dev,acts,[0,1,2])
    c6=dev.count([i['t6'] for i in dev.items]);w=np.array([next(j for j,p in enumerate(PANELS) if it['set'].startswith(p)) for it in dev.items])
    print('==',name)
    for g,ix in G.items():
        b=c6[np.isin(w,ix)].sum(0)
        for k in range(3):
            r=C[k][:,list(ix)].sum(1);fp=r[:,1]-r[:,0];q=next((i for i in range(len(fp)) if fp[i]<=b[k,1]-b[k,0]),len(fp)-1)
            print(f'{g:6}{names[k]:7} T6 false {int(b[k,1]-b[k,0]):4} found {100*b[k,0]/b[k,2]:.1f}% |',' '.join(f'{choose.GRID[i]:+.1f}:{int(fp[i])}/{100*r[i,0]/r[i,2]:.0f}%' for i in range(0,len(fp),3)),f'| equal false at {choose.GRID[q]:+.2f} found {100*r[q,0]/r[q,2]:.1f}%')
