"""Paired phase/decay experiments. Use the same numerical trainer, sampler
and decision surface. Assign only three otherwise unused outer windows to
the new 102 inputs. A receipt binds each overlay to the original proposals.
Never reuse the provisional wire with the original field reader.
"""
from pathlib import Path
import numpy as np
import hashlib,sys,shlex
import torch
from local import F,read,sha,store,here,Lab,rows
from contrasts import Contrast
import grade,fit,distinguish,frontier,transport
from group import batch as regular
import argparse

newslots=np.r_[137:171,239:307]
RECIPE='phase-residual-v1'

def choose(names):
    mapping=dict(anchor=range(137),core=np.r_[171:239],ratio=rows('ratio'),sub=rows('sub'),
         legacy=range(41),sparse=rows('sparse'),sides=rows('sides'),spectrum=range(41,131),
         onlycore=np.r_[171:199,205:233],texture=np.r_[171:191,205:225],
         coherence=np.r_[191:205,225:239],late=np.r_[113:131],onlyone=np.r_[171:205],
         phaseall=newslots,first=newslots[:34],second=newslots[34:68],third=newslots[68:])
    for j,key in enumerate(['background','complex','excess','flat','spread','bright']):
        stop=(j+1)*6 if j<5 else 34
        for tag,p in [('long',range(3)),('',range(2)),('on',range(1))]:
            mapping[tag+key]=[newslots[34*r+k] for r in p for k in range(j*6,stop)]
    pick=set()
    for key in names.split(','):
        spec=mapping[key.lstrip('!')]
        if key.startswith('!'):pick-=set(spec)
        else:pick|=set(spec)
    assert set(newslots)&pick
    return np.asarray(sorted(pick))

def overlay(bank,dir,cache):
    key=bank.name
    path=dir/(key+'-residual.json')
    r=read(path)
    assert r['name']==key and r['source']==bank.source and r['fold']==bank.meta['fold']
    assert r['fold'] in ('train','validation')
    assert all(sha((here/n).read_bytes())==d for n,d in r['code'].items())
    assert r['count']==len(bank.x) and r['width']==len(newslots)
    raw=cache/(key+'.residual')
    with raw.open('rb') as f:assert hashlib.file_digest(f,'sha256').hexdigest()==r['digest']
    x=np.memmap(raw,mode='r',dtype='<f4').reshape(-1,len(newslots))
    assert np.isfinite(x).all()
    # Do not let the original model see modified inputs. Its own 137
    # indices are below the first changed slot.
    bank.x=np.array(bank.x,copy=True)
    bank.x[:,newslots]=x
    bank.source=sha(path.read_bytes())
    return bank

class ShiftLab(Lab):
    def __init__(self,dir,cache,*args):
        super().__init__(dir,cache,*args)
        overlay(self,dir,cache)

class ShiftPair(Contrast):
    def __init__(self,dir,cache,*args):
        super().__init__(dir,cache,*args)
        overlay(self,dir,cache)

def save(path,data):
    if 'code' in data:
        data['code'].update({x:sha((here/x).read_bytes()) for x in ('shift.py','residue.ts','residue-cache.mjs')})
    data['profile']=RECIPE
    store(path,data)

# These adapters are process-local. No file in the frozen training or
# inference pipelines is modified by this experiment.
def configure():
    fit.Lab=grade.Lab=ShiftLab
    fit.rows=choose
    distinguish.Contrast=ShiftPair
    fit.store=distinguish.store=frontier.store=grade.store=save

def paired(root,cache,group,commands):
    torch.set_num_threads(1)
    torch.use_deterministic_algorithms(True)
    fixed=distinguish.sources(root,cache)
    ids=[]
    previous=None
    for cmd in commands:
        parent=shlex.split(cmd)[1]
        assert read(root/(parent+'-net.json'))['profile']==RECIPE
        if previous!=parent:
            previous=parent
            data=distinguish.prepare(root,fixed,parent)
        ids.append(distinguish.optimize(cmd,data,root))
    del fixed,data
    sys.argv=['grade.py',str(root),str(cache),group+'-dev',*ids]
    grade.main()

def main(root,cache,op,name,items):
    configure()
    if op=='fit':
        for s in items:
            cfg=fit.args([str(root),str(cache),*shlex.split(s)])
            count=len(choose(cfg.columns))
            print(cfg.label,count,flush=True)
            # One layer, SDQ4 header and bit mask, f32 per-output scales/biases,
            # 6 calibration scalars plus three thresholds, then actual text size.
            payload=115+(count+11)*int(cfg.hidden)
            assert grade.envelope(bytes(payload))[2]<=10000
        regular(str(root),str(cache),name,items)
    elif op=='pair':paired(root,cache,name,items)
    elif op=='table':
        for k in items:assert read(root/(k+'-net.json'))['profile']==RECIPE
        args=argparse.Namespace(root=root,cache=cache,output=name,keys=items,scaling='platt,natural',
            resolution=100,curves=True)
        frontier.assess(args)
    elif op=='curve':
        sys.argv=['grade.py',str(root),str(cache),name,*items,'--precision','i8,f16,f32','--curves']
        grade.main()
    else:raise ValueError(op)
if __name__=='__main__':main(Path(sys.argv[1]),Path(sys.argv[2]),sys.argv[3],sys.argv[4],sys.argv[5:])
