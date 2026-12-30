"""Candidate-level descriptions of missed weak contacts and competing
families. For diagnosis only. Event metrics still require full matching.
"""
from pathlib import Path
import numpy as np
from scipy.special import expit
import sys
from panels import read,Session,mapped
from evidence import batch,channel
from dictionary import score
def get(root,cache,key,id,precision='i8'):
    meta=read(root/(id+'-'+precision+'-observed.json'))
    file=cache/(id+'-'+precision+'.raw')
    m=meta['raw'][key]
    return mapped(file,meta['digest'],(-1,3),'<f8')[m['offset']:m['offset']+m['length']]
def test(root,cache,key,id):
    b=Session(root,cache,key)
    z=get(root,cache,key,id)
    p=expit(z)
    b.annotate()
    x=b.x
    anyrival=p[:,[0,2]].max(1)
    mass=x[:,40]
    body=x[:,[6,12,18,24,30]].max(1)
    mask=b.d[:,1]>.0500001
    other=(b.d[:,[0,2]]<.05).any(1)
    hi=batch(b.patch,channel).reshape(len(x),16,13)
    # Median per candidate and count by competing probabilities. These
    # descriptors do not use the historical or reserved label files.
    headings=['support','competitor','mass','rise','air','sharp','late','shape','floor','noise','broadband','flux','after','surprise']
    values=np.column_stack([p[:,1],anyrival,mass,body,x[:,30],x[:,37],x[:,39],
        x[:,307:312].mean(1),x[:,325:330].mean(1),hi[:,10,5:10].mean(1),hi[:,3,6:11].mean(1),
        hi[:,11,5:10].mean(1),hi[:,8,5:10].mean(1),hi[:,4,5:10].mean(1)])
    print(id,*headings,flush=True)
    for name,q in [('ghost',b.weak[:,1]),('soloGhost',b.weak[:,1]&~other),('strong',b.one[:,1]&~b.ghost),
            ('drumless',mask&b.none),('mixed',mask&~b.none&~other),('competing',mask&other)]:
        for t in (0.,.26,.62):
            y=values[q&(p[:,1]>=t)]
            if not len(y):continue
            print(name,t,len(y),*np.median(y,axis=0).round(2),'rival>=.5',np.sum(y[:,1]>=.5))
if __name__=='__main__':test(*map(Path,sys.argv[1:3]),*sys.argv[3:5])
