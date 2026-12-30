"""Kick correction ablation replacing 64 envelope slots with low
motion and stability. The original columns, prior, quantizer, guards
and paired supervision stay unchanged. No historical or reserved data.
"""
from pathlib import Path
import numpy as np
import sys,time
from collection6 import Panel,home,read,sha,store,locked,mapped
from envelope6 import options,discover,enrich

def add_pitch(root,cache,b):
    path=root/(b.name+'-low.json')
    z=read(path)
    assert z['source']==b.source and z['count']==b.n and z['width']==64
    assert z['name']==b.name and z['fold']==('train' if b.training else 'validation')
    assert all(sha((home/key).read_bytes())==d for key,d in z['code'].items())
    motion=mapped(cache/(b.name+'.low'),z['digest'],(b.n,64))
    b.digest['low']=sha(path.read_bytes())
    b.z=np.column_stack([b.z[:,:192],motion]).astype('f4',copy=False)
    return b

def low(root,cache,bank):
    for b in bank:
        enrich(b,Panel(root,cache,b.name,True))
        add_pitch(root,cache,b)
    return discover(bank)

def candidates(columns):
    # Compare data-driven selection with predeclared views of a
    # descending transient and pitch stability after the attack.
    slots={
      'slide':[0,1,2,6,15,19,24,136,137,158,192+11,192+45,192+46,192+48,192+50,192+53,192+60,192+61,192+62],
      'comb':[0,1,2,6,15,38,158,169,192+9,192+11,192+13,192+20,192+21,192+27,192+46,192+48,192+50,192+60,192+62],
      'body':[0,1,2,6,9,15,158,169,192+10,192+11,192+18,192+19,192+26,192+45,192+47,192+48,192+55,192+61,192+62]}
    records={}
    for key,c in options().items():
        if c['width']!=6:continue
        model=dict(c,columns=columns[c['fields']],lowPitch=True)
        records['motion_'+key]=model
        if key.startswith('focus19_'):
            for tag,where in slots.items():records[tag+'_'+key.split('_')[1]]=dict(model,columns=where)
    return records

def train(root,cache,out,names):
    from learn6 import run,data
    bank=data(root,cache)
    columns=low(root,cache,bank)
    pool=candidates(columns)
    for name in names:
        z=pool[name].copy()
        z['featureCode']=sha((home/'pitch6.py').read_bytes())
        z['task']=sha((home/'envelope6.py').read_bytes())
        assert len(z['columns'])==len(set(z['columns']))==19
        for b in bank:
            y=b.d[:,0]<.025
            p=b.p[:,0]
            levels=b.original.copy()
            levels*=1.+z['weight']*(b.bass&(b.d[:,0]>.05))
            levels*=1.+z['background']*b.nodrum
            levels[y]*=z['balance']
            levels*=1.-z['reserve']*(p<.115)
            levels*=1.+z['margin']*((p>.28)&(p<.84))
            b.levels=levels
        print(name,z['columns'],flush=True)
        run(bank,z,out,name)

def evaluate_heads(root,cache,folder,mode,names):
    from scan6 import network,evaluate,grid
    from measure6 import develop,ALL,CLEAN,BASS
    begin=time.monotonic()
    banks,allsets=develop(root,cache)
    for b in banks:add_pitch(root,cache,b)
    sources={k:sha((home/k).read_bytes()) for k in ['collection6.py','measure6.py','scan6.py','learn6.py',
             'envelope6.py','pitch6.py','low-cache.mjs','low-pitch.ts']}
    proof=sha((root/'prior-dev-results.json').read_bytes())
    for name in names:
        modelpath=root/(name+'-head.json')
        net=read(modelpath)
        assert net['config']['featureCode']==sources['pitch6.py']
        assert net['config']['task']==sources['envelope6.py']
        assert net['config']['outputs']==[0] and net['config']['lowPitch']
        q=[network(net,b)[:,0] for b in banks]
        t=evaluate(allsets[0],q,0,grid(mode))
        v=np.array(t['points'])[:,0]
        print(name,t['passCounts'][-1][-1],t['distinct'],t['eligible'],'triples',v[:,10:,ALL].sum(1).max(),
              'true',v[:,10:,CLEAN].sum(1).max(),'low',v[:,6,BASS].min(), round(time.monotonic()-begin,2),flush=True)
        doc=dict(name=name,verify=proof,lock=locked,grid=mode,model=sha(modelpath.read_bytes()),code=sources,
            candidates={'0':t})
        store(folder/(name+'-'+mode+'.json'),doc)

if __name__=='__main__':
    args=list(map(Path,sys.argv[1:4]))
    if sys.argv[4]=='--fit':train(*args,sys.argv[5:])
    else:evaluate_heads(*args,sys.argv[4],sys.argv[5:])
