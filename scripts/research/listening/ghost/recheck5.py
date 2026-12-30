"""Only augment the snare logit of the complete paired detector.
The specialist cannot change a different family's probabilities.
Measure held-class recall and both negative rates separately."""
from pathlib import Path
import numpy as np
from scipy.special import expit
import sys
from panels import read,store,sha,home,Session,validation
from balance5 import base,quiet,catalog,weights
from duet import combine,mix
from family import params
from screen import evaluate,tensor
from special5 import design,unpack
from conditional import clamp
from learn import stamp

def recheck(z,cues,x,head):
    scale,bias=unpack(head)
    snare=x@scale+bias
    conf=expit(z)
    p=conf[:,1]
    rival=np.maximum(conf[:,0],conf[:,2])
    quiet=1.-clamp(rival*2.7)
    unsure=clamp(1.63*(1.-p))
    weak=np.minimum(4.,np.maximum(0.,snare+.1))
    alt=np.minimum(3.75,np.maximum(0.,snare+1.6))
    reject=np.minimum(3.5,np.maximum(0.,-snare-1.))
    # Agreement on a new attack has greatest effect in a quieter
    # context. Disagreement during a clear competing transient has the
    # opposite effect. Never force suppression of a simultaneous attack.
    cols=np.zeros((len(z),11,3),'f8')
    cols[:,:7]=cues[:,:7]
    cols[:,7,1]=weak*quiet*unsure
    cols[:,8,1]=alt*clamp(cues[:,7,1]+cues[:,8,1])
    cols[:,9,1]=-reject*rival*unsure
    cols[:,10,1]=np.clip(snare,-3.,3.)*unsure
    return cols
def recipes(style):
    cuts=params(base,quiet)
    extension=np.zeros((len(cuts),3,4))
    if style=='mid':
        extension[:,1,:]=[
          (0,0,0,0),(.66,0,.4,0),(0,.93,.35,0),
          (.44,.59,.56,0),(.87,.64,.85,.16),(0,0,.46,.54),
          (1.42,.97,1.,0)]
    elif style=='focus':
        cuts=cuts.copy()
        cuts[:,1,:]=cuts[[0,1,1,3,3,4,0],1,:]
        cuts[[2,4,6],1,3]*=.55
        extension[:,1,:]=[
          (0,.4,.3,0),(1.2,0,1.,0),(0,1.35,.2,.08),
          (.56,.92,1.,0),(.8,1.3,1.25,0),(.47,.68,.26,.33),
          (1.5,1.38,.68,0)]
    elif style=='conservative':
        cuts=cuts.copy()
        cuts[:,1,:]=cuts[[0,1,1,3,3,4,5],1,:]
        extension[:,1,:]=[
          (.12,.24,.21,0),(0,0,.43,0),(.21,.32,.49,0),
          (0,0,.69,0),(.12,.22,.28,.05),(.58,.12,.43,0),
          (.32,0,.15,.06)]
    else:raise KeyError(style)
    return tensor(np.concatenate([cuts,extension],axis=2))
def pilot(root,cache,parents,tag,width,sets,styles):
    panels=[Session(root,cache,key) for key in validation]
    for name in parents:
        nets,alpha,origin,total=combine(root,catalog[name],weights[name],'smooth')
        state=[design(b,nets,alpha) for b in panels]
        for kind in sets:
           source=name+'-'+kind+'-special'
           path=root/(source+'.json')
           head=read(path)
           assert head['origin']=={**origin,'names':list(origin['names'])}
           n=6+sum(len(mix(row)) for row in nets)+12+84+36+16+len(bytes.fromhex(head['raw']))
           cost=88+4*((n+2)//3)
           if cost>10000:
               print(name,'over cap',cost)
               continue
           inputs=[(z,recheck(z,cues,x,head)) for z,cues,x in state]
           proof={**origin,'expert':source,'digest':sha(path.read_bytes()),
                  'context':stamp(['recheck5.py','special5.py'])}
           for style in styles:
              key=name+'_'+kind+'_'+style
              evaluate(root,panels,inputs,recipes(style),tag,key,proof,width,cost)
if __name__=='__main__':
    root,cache=map(Path,sys.argv[1:3])
    pilot(root,cache,sys.argv[7:],sys.argv[3],int(sys.argv[4]),sys.argv[5].split(','),sys.argv[6].split(','))
