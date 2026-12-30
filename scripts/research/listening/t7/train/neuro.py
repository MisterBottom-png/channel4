"""Neurofunk songs: exact stem rebuild, drumless beds, matched remixes.
Uses N01-N12 for training and N13-N14 for development. N15-N16 are refused."""
import sys,os,json
import numpy as np,soundfile as sf
sys.path.insert(0,os.path.dirname(__file__))
import lens
from scenes import pack,db,master,soxr,SR
def recover(base,track):
    if track in('N15','N16'):raise SystemExit('Reserve songs stay closed until the frozen test')
    m=json.load(open(f'{base}/annotations/{track}/labels.json'));mix=sf.read(f'{base}/songs/{track}.flac',dtype='int16')[0].astype('i4')
    bank=np.load(f'{base}/kits/{track}.npz',allow_pickle=False);d=np.zeros((3,)+mix.shape,'i4')
    for e in m['actors']:
        y=((bank[e['voice']].astype('i8')[:,None]*np.array(e['gain_q15'],'i8')+16384)//32768).astype('i4');d[e['kind'],e['sample']:e['sample']+len(y)]+=y
    return m,bank,mix,d,mix-d.sum(0)
def main():
    root,out=sys.argv[1:3];shard,shards=int(sys.argv[3]),int(sys.argv[4]);base=root+'/data/neuro/x/Sundrift-Neurofunk';split=json.load(open(base+'/splits.json'))
    for j,(fold,t) in enumerate([(f,t) for f in('train','validation') for t in split[f]]):
        if j%shards!=shard:continue
        m,bank,mix,d,bed=recover(base,t);name='train' if fold=='train' else 'dev';os.makedirs(f'{root}/data/neuro/beds-{name}',exist_ok=True)
        np.save(f'{root}/data/neuro/beds-{name}/{t}.npy',np.clip(bed.mean(1),-32768,32767).astype('<i2'))
        feats,meta=[],[];at=0;n=len(mix)
        truth=[(e['sample'],e['kind'],40 if e['weak'] else 100) for e in m['actors']]
        def add(x,tr,tag):
            nonlocal at
            z=pack(x);feats.append(z);meta.append(dict(set='neuro' if tag=='original' else 'neuro-remix',kit=t,mode=tag,at=at,n=len(z),samples=len(x),truth=[[a/SR,b,c] for a,b,c in sorted(tr)]));at+=len(z)
        add(mix/32768,truth,'original')
        if fold=='train':
            for v in range(5):
                rng=np.random.default_rng([99,int(t[1:]),v]);on=rng.random(len(truth))<(1 if v<2 else .75);x=bed*db(rng.normal(0,3));x=x.astype('f8')
                g=[db(rng.normal(0,4)) for _ in range(3)];sh=[2**(rng.normal(0,2)/12) for _ in range(3)];cache={};tr=[]
                # Removing individual strikes keeps every other sample fixed: matched counterfactuals.
                for e,k in zip(m['actors'],on):
                    if not k:continue
                    if e['voice'] not in cache:cache[e['voice']]=soxr.resample(bank[e['voice']].astype('f4'),SR,SR/sh[e['kind']],'MQ')
                    y=cache[e['voice']][:,None]*np.array(e['gain_q15'])/32768*g[e['kind']]*db(rng.normal(0,1.5));a=e['sample'];b=min(n,a+len(y));x[a:b]+=y[:b-a];tr.append((a,e['kind'],40 if e['weak'] else 100))
                add(master(rng,x.mean(1).astype('f4')),tr,'remix')
            add(master(np.random.default_rng([98,int(t[1:])]),bed.mean(1).astype('f4')),[],'bed')
        else:mix.astype('<i2').tofile(f'{out}/neuro-dev-{t}.i16')
        np.concatenate(feats).tofile(f'{out}/neuro-{name}-{t}.f16');json.dump(meta,open(f'{out}/neuro-{name}-{t}.json','w'));print(t,len(meta))
if __name__=='__main__':main()
