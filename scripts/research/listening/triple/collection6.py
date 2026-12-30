"""Only the explicit development and training splits. Feature generation
does not read these targets, or compare other members of the same group.
"""
from pathlib import Path
import numpy as np
import sys,base64
home=Path(__file__).parent
sys.path.insert(0,str(home.parent/'ghost'))
from panels import read,store,sha,train,validation,mapped
from decision import setup

fit=train+['add-train']
dev=validation+['add-dev','kit-dev']
nomination=home.parent/'ghost'/'NOMINATION.json'
locked='26a24762ef601329a6e82e8f9ce624e5539487ab7fef538a47548d283217ad06'
assert sha(nomination.read_bytes())==locked
cuts=np.frombuffer(base64.b64decode(read(nomination)['candidate']['data'])[-12:],'<f4').astype('f8')

class Panel:
    def __init__(self,root,cache,key,training=False):
        if key not in (fit if training else dev):raise ValueError('Panel is outside the permitted fold')
        prefix=key.split('-')[0]
        self.name=key
        self.training=training
        new=prefix in ('kit','add')
        mdir=root if new else root.parent/('ghost' if prefix=='wire' else 'quiet/features')
        rawdir=cache if new else cache.parent/'ghost' if prefix=='wire' else cache.parent
        source=mdir/(key+'.json')
        a=self.meta=read(source)
        vectors=root/(key+'-vectors.json')
        v=read(vectors)
        assert v['lock']==locked and v['width']==192
        assert all(sha((home/i).read_bytes())==d for i,d in v['code'].items())
        assert a['fold']==v['fold']==('train' if training else 'validation')
        assert a['name']==key and v['source']==sha(source.read_bytes())
        self.source=v['source']
        n=self.n=a['count']
        assert n==v['n']
        m=mapped(rawdir/(key+'.f32'),a['digest'],(n,362))
        self.frames=m[:,0].astype('i4')
        self.x=m[:,1:]
        self.times=self.frames.astype('f8')/200
        self.z=mapped(cache/(key+'.vectors'),v['digest'],(n,v['width']))
        self.p=mapped(cache/(key+'.prior'),v['probability'],(n,3),'<f8')
        self.bounds=np.array([[r['offset'],r['offset']+r['n']] for r in a['rows']],dtype='i8')
        assert np.all(self.bounds[:-1,1]==self.bounds[1:,0]) and self.bounds[0,0]==0 and self.bounds[-1,1]==n
        self.digest=dict(vectors=sha(vectors.read_bytes()))
        self.targets=mdir/(key+'-target.json')
        if training:self.annotate()
    def annotate(self):
        if hasattr(self,'rows'):return self
        t=read(self.targets)
        self.digest['target']=sha(self.targets.read_bytes())
        assert t['fold']==self.meta['fold'] and t['source']==self.source
        self.rows=rows=t['labels']
        assert len(rows)==len(self.bounds)
        if not self.training:return setup(self)
        d=np.full((self.n,3),np.inf)
        one=np.zeros_like(d,dtype=bool)
        ringing=np.zeros_like(d,dtype=bool)
        weak=np.zeros_like(d,dtype=bool)
        nodrum=np.zeros(len(d),dtype=bool)
        levels=np.ones(len(d),'f4')
        counter=[]
        soft=0
        for row,(lo,hi),info in zip(rows,self.bounds,self.meta['rows'],strict=True):
            assert row['seed']==info['seed']
            times=self.times[lo:hi]
            if not row['truth']:nodrum[lo:hi]=True
            if 'group' in row and self.name in ('exchange-train','repeat-train'):
                levels[lo:hi]={'room':.9,'matched':.5,'ongoing':.1}[row['group']]
            for k,at in row['truth']:
                dist=times-at
                gap=np.abs(dist)
                d[lo:hi,k]=np.minimum(d[lo:hi,k],gap)
                if len(gap) and gap.min()<.023:one[lo+gap.argmin(),k]=True
                ringing[lo:hi,k]|=(dist>.052)&(dist<(.445 if k==2 else .278))
            for a in row.get('actors',[]):
                k=a['kind']
                if k>=3:continue
                if a.get('weak') or a.get('level',10)<.145:
                    weak[lo:hi,k]|=np.abs(times-a['time'])<.023
                if k==0 and a.get('source') in ('dirty','dirtiest'):
                    ringing[lo:hi,1]|=np.abs(times-a['time'])<.046
            if self.name=='add-train':
                mask=row['mask']
                assert mask==len(counter)%8
                if mask==0:
                    first=row
                    soft+=int(first['added'][1]['weak'])
                else:
                    for m in ['parts','digest','added','gain','distort','seed']:assert row[m]==first[m]
                sample=[]
                for a in row['added']:
                    distance=np.abs(times-a['time'])
                    sample.append(lo+distance.argmin() if len(distance) and distance.min()<.023 else -1)
                counter.append(sample)
        y=d<.023
        pairs=[]
        if counter:
            assert len(counter)==1120*8 and soft==445
            for slots in np.array(counter,dtype='i8').reshape(-1,8,3):
                for k in range(3):
                    for m in range(8):
                        if m&(1<<k):continue
                        a=slots[m,k];b=slots[m|(1<<k),k]
                        if min(a,b)<0:continue
                        assert y[b,k] and not y[a,k]
                        pairs.append((a,b,k,m))
        self.one=one;self.d=d
        self.y=y;self.ring=ringing&~y;self.weak=weak
        self.nodrum=nodrum;self.levels=levels
        self.pairs=np.asarray(pairs,dtype='i8').reshape(-1,4)
        return self
