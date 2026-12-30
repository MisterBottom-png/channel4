"""One code for 14 extended corrections per family and a compact soft
contact classifier. Trainable multipliers use an explicit fixed grid;
requantize the operating point before scoring instead of rounding later."""
from pathlib import Path
import numpy as np
from scipy.special import expit
import sys
from panels import read,store,sha,home,Session,validation
from balance5 import catalog,weights
from duet import combine,mix
from family import params
from screen import evaluate,tensor,factors
from special5 import design
from recheck5 import recheck,recipes
from calfit import presets
from learn import stamp

def narrow(x):return np.rint(x*32).clip(-128,127).astype('i1').astype('f8')/32.
def combine_features(z,cues,x,head):
    return np.concatenate([cues,recheck(z,cues,x,head)[:,7:]],axis=1)
def mix_rules(learned,style):
    # Fixed interpolation with the bounded calibration control on
    # kick and cymbal. The snare head tests graduated rescue strengths.
    c=presets(learned,'glue')
    m=presets(learned,'mix')
    f=presets(learned,'side')
    t=np.zeros((7,3,18))
    r=recipes('mid')
    if style=='all':
        t[:,:,:14]=c
        t[:,1,:7]=r[:,1,:7]
        t[:,1,14:]=r[:,1,7:]
    elif style=='accent':
        t[:,:,:14]=m
        t[:,1,:7]=r[:,1,:7]
        t[:,1,14:]=recipes('conservative')[:,1,7:]
    elif style=='select':
        t[:,:,:14]=c
        t[1::2,:,:14]=m[1::2]
        t[:,1,:14]=factors('gentle')[[0,0,1,1,2,2,4],1,:]
        t[:,1,14:]=[
           (0,0,0,0),(.62,.44,.58,0),(.45,.2,.3,.06),(.45,.73,.6,.16),
           (0,.25,.6,0),(.25,.42,.55,.13),(.65,0,.4,.05)]
    elif style=='uniform':
        t[:,:,:14]=c
        t[3:,:,:14]=m[3:]
        t[:,1,:14]=factors('gentle')[0,1,:]
        t[:,1,14:]=[
           (0,.16,.3,0),(0,.48,.42,0),(0,.8,.67,0),(.29,.39,.5,0),
           (.45,.34,.65,.08),(.44,.67,.84,.05),(.12,.22,.33,.15)]
    elif style=='edge':
        t[:,:,:14]=f
        t[1::2,:,:14]=c[1::2]
        t[:,1,:14]=factors('gentle')[[0,0,1,1,2,2,4],1,:]
        t[:,1,14:]=recipes('focus')[:,1,7:]
    else:raise KeyError(style)
    return narrow(t)
def pilot(root,cache,parents,tag,width,sets,styles):
    panels=[Session(root,cache,key) for key in validation]
    for name in parents:
        nets,alpha,origin,total=combine(root,catalog[name],weights[name],'smooth')
        state=[design(b,nets,alpha) for b in panels]
        reg=root/('risk1-'+name+'-cal.json')
        cal=read(reg)
        assert cal['origin']=={**origin,'names':list(origin['names'])}
        for kind in sets:
           source=name+'-'+kind+'-special'
           path=root/(source+'.json')
           head=read(path)
           assert head['origin']==cal['origin']
           n=6+sum(len(mix(row)) for row in nets)+12+46+36+len(bytes.fromhex(head['raw']))
           cost=88+4*((n+2)//3)
           if cost>10000:
               print(name,'over cap',cost)
               continue
           inputs=[(z,combine_features(z,cues,x,head)) for z,cues,x in state]
           proof={**origin,'expert':source,'digest':sha(path.read_bytes()),'calibration':sha(reg.read_bytes()),
                  'context':stamp(['recheck5.py','special5.py','calfit.py','joint5.py'])}
           for style in styles:
              key=name+'_'+kind+'_'+style
              evaluate(root,panels,inputs,mix_rules(cal,style),tag,key,proof,width,cost)
if __name__=='__main__':
    root,cache=map(Path,sys.argv[1:3])
    pilot(root,cache,sys.argv[7:],sys.argv[3],int(sys.argv[4]),sys.argv[5].split(','),sys.argv[6].split(','))
