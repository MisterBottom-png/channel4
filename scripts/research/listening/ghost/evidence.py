"""Candidate-relative full-band evidence. No dependence on source identity,
absolute position, tuning, file duration or a musical prior."""
import numpy as np
from panels import B,F,home
from local import rows
D=16
# A frequency channel is a [low,high) range of the 512-bin 48 kHz DFT.
# At high frequencies an isolated bright partial should not be mistaken
# for a band of new broadband energy.
def positive(x):return np.maximum(0,x)
def mass(x):return np.sqrt((x*x).sum(axis=-1,keepdims=True)+1e-14)
def unit(x):return x/mass(x)
def share(x,y,f):return x/(x+y+f)
def channel(z):
    p,n,f=z[:,0],z[:,1],z[:,2]
    # Reference estimated over scales from 15 to 75 ms before the event.
    past=.39*p[:,0]+.61*p[:,1]
    onset=.23*p[:,2]+.45*p[:,3]+.32*p[:,4]
    early=(p[:,3]+p[:,4])*.5
    later=.68*p[:,5]+.32*p[:,6]
    fall=.60*p[:,6]+.40*p[:,7]
    flat=.23*n[:,2]+.45*n[:,3]+.32*n[:,4]
    prevflat=.39*n[:,0]+.61*n[:,1]
    surge=.25*f[:,2]+.48*f[:,3]+.27*f[:,4]
    ref=.39*f[:,0]+.61*f[:,1]
    tail=.4*f[:,5]+.6*f[:,6]
    eps=.00046*mass(onset+past+later)+1e-7
    delta=positive(onset-past)
    excess=positive(flat-prevflat)
    # Ratios of local measurements. Energy concentrations summarize
    # spectra, while ratios within a band describe onset and decay.
    a=[np.sqrt(onset/(mass(onset)+eps)),
       np.sqrt(delta/(mass(delta)+.01*mass(onset)+eps)),
       np.sqrt(excess/(mass(excess)+.01*mass(flat)+eps)),
       share(onset,past,eps),share(flat,prevflat,eps),
       share(p[:,3],p[:,2],eps),share(p[:,4],p[:,3],eps),
       share(later,early,eps),share(fall,early,eps),share(p[:,7],p[:,5],eps),
       np.minimum(1,flat/(onset+eps)),
       np.minimum(1,surge/(onset+eps)),share(surge,ref,eps),share(surge,tail,eps),
       share(delta,past+fall,eps),
       share(excess,prevflat+n[:,6],eps)]
    return np.stack(a,axis=1).reshape(len(p),D*B)
# Ordered time-frequency atoms. Subtract the same local bed for all
# candidate templates before normalizing for velocity. No separated audio.
def atoms(z):
    power,noise,flux=z[:,0],z[:,1],z[:,2]
    m=.51*power+.49*noise
    before=.34*m[:,0]+.66*m[:,1]
    shape=positive(m[:,2:7]-before[:,None,:])
    prior=.42*flux[:,0]+.58*flux[:,1]
    rise=positive(flux[:,2:7]-prior[:,None,:])
    area=.6*shape+.4*rise
    return unit(np.sqrt(area).reshape(len(power),5*B))
def chunks(x,n=4000):
    for i in range(0,len(x),n):yield slice(i,i+n)
def batch(x,fn):
    first=fn(x[:1].astype('f8'))
    result=np.empty((len(x),first.shape[1]),dtype='f4')
    for s in chunks(x):result[s]=fn(x[s].astype('f8'))
    assert np.isfinite(result).all()
    return result

def subset(key):
    # All tested column combinations are explicitly encoded in the wire.
    # No score from a reserved kit enters selection.
    choices={
       'classic':rows('frozen,core,ratio'),
       'short':rows('legacy,central,sub'),
       'body':rows('legacy,central,sub,white,pcen,mask,trend'),
       'broad':rows('legacy,central,sub,fastmask,fastsuper,faststay,fasttrend,fastharm'),
       'melodic':rows('legacy,core,sub,lite'),
       'slim':rows('legacy,sub,fastmask,stay'),
       'bare':rows('legacy'),
       'frozen':rows('frozen')}
    # Subbands dominated by low pitched tones or above the source
    # bandwidth may be uninformative. Keep the controls as separate runs.
    fields={
       'all':(range(D),range(B)),
       'noise':([0,2,4,6,7,10,11,13],range(3,B)),
       'shape':([0,1,3,5,6,7,8,11,13],range(B)),
       'edge':([1,4,5,6,7,10,11,13,15],range(2,12)),
       'tone':([1,3,4,6,7,10,11],[1,3,4,6,7,8,9,10,11,12]),
       'air':([0,1,3,4,6,7,9,10,11,12],range(6,B)),
       'snare':([0,2,4,6,7,10,11,13,15],[2,3,5,7,9,11]),
       'tiny':([1,3,6,7,10,11],[1,3,5,7,8,10,11]),
       'time':([3,5,6,7,8,9],range(1,B)),
       'minimal':([0,1,6,7,10,11],[3,5,7,9,11])}
    parts=key.split('+')
    if parts[0] not in choices:raise ValueError(key)
    keep=set(choices[parts[0]])
    for tag in parts[1:]:
        a,b=fields[tag]
        keep.update(F+i*B+j for i in a for j in b)
    return np.array(sorted(keep))

def menu(x,v,columns):
    split=np.searchsorted(columns,F)
    if split==len(columns):return np.ascontiguousarray(x[:,columns])
    a=np.empty((len(x),len(columns)),dtype='f4')
    a[:,:split]=x[:,columns[:split]]
    for s in chunks(v):
        a[s,split:]=channel(v[s].astype('f8'))[:,columns[split:]-F]
    return a
