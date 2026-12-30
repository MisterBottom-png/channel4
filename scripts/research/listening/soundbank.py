"""Evaluate single unmetered, isolated laboratory excitations only.
No playback, output recording, rhythm, composition, or saved synthesis.
All sources in a trial strike at the same clock instant, at most once.
First pipe independent trials to the blinded feature process. Recompute
labels only after sealing all selected forecasts and the sensor traces.
A preset is not evidence of human instrument or vocal accuracy.
"""
import ctypes as C
from pathlib import Path
import numpy as np
from timbre_eval import sha,store,open_seal
import os,json,sys
RATE=48000
T=76
N=T*(RATE//25)
bank_hash='c5378b62028c920cb11e4803327983fee2f2cdff5dc89c708e39da417e51c854'

class Probe:
    def __init__(self,path):
        if sha(path.read_bytes())!=bank_hash:raise ValueError('Different test bank')
        self.so=C.CDLL('libfluidsynth.so.3')
        def dll(k,ret,*args):
            f=getattr(self.so,k)
            f.argtypes=args;f.restype=ret
            return f
        ptr=C.c_void_p;num=C.c_int;txt=C.c_char_p
        self.config=dll('new_fluid_settings',ptr)()
        floating=dll('fluid_settings_setnum',num,ptr,txt,C.c_double)
        integer=dll('fluid_settings_setint',num,ptr,txt,num)
        for k,v in [(b'synth.sample-rate',RATE),(b'synth.gain',.4)]:floating(self.config,k,v)
        for k in (b'synth.reverb.active',b'synth.chorus.active',b'synth.lock-memory'):
            integer(self.config,k,0)
        integer(self.config,b'synth.cpu-cores',1)
        self.synth=dll('new_fluid_synth',ptr,ptr)(self.config)
        self.bank=dll('fluid_synth_sfload',num,ptr,txt,num)(self.synth,os.fsencode(path),1)
        if self.bank<0:raise ValueError('No bank')
        self.program=dll('fluid_synth_program_select',num,ptr,num,num,num,num)
        self.note=dll('fluid_synth_noteon',num,ptr,num,num,num)
        self.end=dll('fluid_synth_noteoff',num,ptr,num,num)
        self.off=dll('fluid_synth_all_sounds_off',num,ptr,num)
        self.write=dll('fluid_synth_write_float',num,ptr,num,ptr,num,num,ptr,num,num)
        self.clear=dll('delete_fluid_synth',None,ptr)
        self.free=dll('delete_fluid_settings',None,ptr)
    def close(self):
        self.clear(self.synth)
        self.free(self.config)
    def one(self,drum,prog,key,v,duration):
        # Align the test to a full buffer boundary. Explicitly silence the
        # previous excitation and discard the internal buffer first.
        ch=9 if drum else 0
        self.off(self.synth,-1)
        drop=np.empty(128,np.float32)
        self.write(self.synth,64,drop.ctypes.data,0,2,drop.ctypes.data,1,2)
        if self.program(self.synth,ch,self.bank,128 if drum else 0,prog)!=0:raise ValueError('Invalid excitation')
        if self.note(self.synth,ch,key,v)!=0:raise ValueError('Invalid stimulus')
        m=(N+63)//64*64
        both=np.empty(2*m,np.float32)
        self.write(self.synth,duration,both.ctypes.data,0,2,both.ctypes.data,1,2)
        self.end(self.synth,ch,key)
        self.write(self.synth,m-duration,both.ctypes.data,duration*2,2,both.ctypes.data,duration*2+1,2)
        x=both[:N*2].reshape(-1,2).mean(axis=-1)
        level=np.max(np.abs(x))
        if level<1e-5:raise ValueError('Inaudible preset')
        return x/level

# Nine evaluated families and a fourth, strictly negative, group of
# acoustic or electric confusers. Zero-based GM codes.
groups=[
    ([32,33,34,35,36,37],[30,52]),
    ([24,25,26,27,28,29,30],[43,81]),
    ([0,1],[33,87]),
    ([80,81,82,83,84,86,87,88,89,90,91,92,93],[44,85]),
    ([40,41,42,44,48,49],[49,81]),
    # 5 and 6 are reserved for singing and speech. No sampled positives.
    None,None,
    ([16,19,21,56,64,65,66,71,73,74],[57,82]),
    ([0],[35,36]),([0],[38,40]),([0],[42,44,46,49,51,52,55,57])]
banks=[0,1,2,3,4,7,8,9,10]
def trials(s,repeat):
    for i in range(repeat):
        for j,k in enumerate(banks):
            g=np.random.default_rng(411711+31*i+j)
            delay=int(g.integers(13400,30600))
            others=g.choice([z for z in banks if z!=k],i%3,replace=False)
            mix=np.zeros(N,np.float32)
            truth=[]
            for l,idx in enumerate([k,*others]):
                idx=int(idx)
                pr,span=groups[idx]
                d=idx>=8
                choice=int(g.choice(pr))
                key=int(g.choice(span)) if d else int(g.integers(span[0],span[1]+1))
                vel=int(g.integers(61,121))
                length=int(g.integers(11000,88000))
                x=s.one(d,choice,key,vel,length)[:N-delay]
                gain=float(.12+.18*g.random())*(.22 if l==0 and i%6==5 else 1.)
                mix[delay:]+=x*gain
                # Estimate the first audible 5 ms window separately for
                # each unaccompanied source, before the simultaneous mix.
                rms=np.sqrt((x[:len(x)//240*240]**2).reshape(-1,240).mean(axis=1))
                start=int(np.argmax(rms>=.075*rms.max()))
                onset=delay/RATE+start*.005
                energy=np.zeros(N,np.float32)
                energy[delay:]=(x*gain)**2
                power=np.pad(energy,(960,0))[:N].reshape(T,-1).mean(axis=1)
                truth.append((idx,onset,power))
            yield i,j,mix,truth
def execute(mode,dest,bank,repeat,*proof):
    dest=Path(dest)
    repeat=int(repeat)
    if mode=='labels':
        if not proof:raise ValueError('Forecast required')
        obs=open_seal(dest/'input.json')
        for p in proof:
            prev=open_seal(p)
            if prev['input']!=sha((dest/'input.json').read_bytes()):raise ValueError('Unknown prediction')
    elif mode!='inputs':raise ValueError('Unknown operation')
    rows=[];values=[];levels=[]
    s=Probe(Path(bank))
    try:
        for i,k,x,truth in trials(s,repeat):
            if mode=='inputs':
                sys.stdout.buffer.write(x.tobytes());continue
            if sha(x)!=obs['rows'][len(rows)]['pcm']:raise ValueError('Nonidentical trials')
            flags=np.zeros((T,44),np.int8)
            flags[:,8:]=-1
            power=np.zeros((T,11))
            hits=[]
            for idx,onset,energy in truth:
                power[:,idx]=energy
                if idx<8:flags[:,idx]=energy>energy.max()*.028**2
                hits.append([idx,onset])
            scale=np.sqrt(power[:,:8]/np.maximum(power.sum(1,keepdims=True),1e-10))
            levels.append(np.rint(scale*255).astype(np.uint8));values.append(flags)
            scene='isolated' if i%3==0 else 'pair' if i%3==1 else 'soft' if i%6==5 else 'triple'
            rows.append(dict(kind=scene,seed=i,primary=banks[k],attacks=hits))
    finally:s.close()
    if mode=='labels':
        def write(k,y):
            b=np.stack(y).tobytes()
            (dest/(k+'.bin')).open('xb').write(b)
            return {'bytes':len(b),'sha':sha(b),'name':k}
        store(dest/'labels.json',dict(source=sha((dest/'input.json').read_bytes()),rows=rows,split='independent',
            bank=bank_hash,labels=write('targets',values),power=write('power',levels),code=sha(Path(__file__).read_bytes())))
if __name__=='__main__':execute(*sys.argv[1:])
