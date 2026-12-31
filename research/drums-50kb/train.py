"""Train one detector. Step one uses everything except MDB; step two adds the MDB songs of the training folds.
Scores always come from the saved INT8 bytes. usage: python train.py DATA EXPERIMENT SEED [key=value ...]"""
import os
for k in ("OPENBLAS_NUM_THREADS","OMP_NUM_THREADS","MKL_NUM_THREADS"):os.environ[k]="1"
import sys,json,time,copy,math
from pathlib import Path
import numpy as np,torch,torch.nn.functional as TF
from net import Net,save,load,T0
from pool import Shard,Mixer
import evalu
here=Path(__file__).parent;FOLDS=json.loads((here/'folds.json').read_text());FOLDS=FOLDS['folds'] if isinstance(FOLDS,dict) else FOLDS
CV=lambda a,b,c,d:[[a,5,3],[b,3,1],[c,4,2],[d,4,2]]
ARCH=dict(gru=dict(conv=CV(16,20,24,24),d=42,gru=[46]),gru2=dict(conv=CV(16,16,20,24),d=38,gru=[30,30]),
 hyb=dict(conv=CV(16,18,22,22),d=46,gru=[27],tcn=T0['past10']),   # GRU first, then the 1 s blocks
 tcn10=dict(conv=CV(16,20,24,24),d=67,tcn=T0['past10']),tcn06=dict(conv=CV(16,20,24,24),d=67,tcn=T0['past06']),tcn03=dict(conv=CV(16,20,24,24),d=67,tcn=T0['past03']))
# shares of each kind of training sound
CLIPS=dict(clips=.35,scenes=.65);KITS=dict(egmd=1.);MUSIC=dict(star=.6,stardrums=.12,slakh=.28)
def plan(D,share,out=()):
    """share: name -> weight. Songs in `out` never appear, neither as drums nor as music behind them."""
    mdb=lambda f:(lambda r:r['song'] not in out and r.get('backing') not in out and f(r));P=[]
    for k,w in share.items():
        if w<=0:continue
        if k=='clips':P.append((w,'short',Shard(D,'add-train')))
        elif k=='scenes':P.append((w,'full',Shard(D,'scenes-a')))
        elif k=='scenesb':P.append((w,'full',Shard(D,'scenes-b')))
        elif k=='scenesc':P.append((w,'full',Shard(D,'scenes-c')))
        elif k=='egmd':P.append((w,'drums',Shard(D,'egmd')))
        elif k in('star','slakh'):P.append((w,'full',Shard(D,k,lambda r:r['part']=='mix')))
        elif k=='neuro':   # the owner's neurofunk songs: hard bass without kicks, many quiet snares
            P+=[(w*.8,'full',Shard(D,'neuro',lambda r:r['part'] in('mix','remix'))),(w*.12,'drums',Shard(D,'neuro',lambda r:r['part']=='drums')),(w*.08,'full',Shard(D,'neuro',lambda r:r['part']=='none'))]
        elif k=='real':   # original recordings with real drummers, labels made by a program
            P+=[(w*.6,'full',Shard(D,'staro',lambda r:r['part']=='mix')),(w*.4,'drums',Shard(D,'staro',lambda r:r['part']=='drums'))]
        elif k in('stardrums','slakhdrums'):P.append((w,'drums',Shard(D,k[:-5],lambda r:r['part']=='drums')))
        elif k=='mdb':
            P+=[(w*.4,'full',Shard(D,'mdb',mdb(lambda r:r['mix']=='MIX'))),(w*.2,'full',Shard(D,'mdb',mdb(lambda r:r['mix']=='remix'))),(w*.4,'drums',Shard(D,'mdb',mdb(lambda r:r['mix'] in('Drum','solo'))))]
        elif k=='quiet':   # music without drums, as it is
            P+=[(w*.7,'full',Shard(D,'star',lambda r:r['part']=='none')),(w*.3,'full',Shard(D,'slakh',lambda r:r['part']=='none'))]
        elif k=='mdbquiet':P.append((w,'full',Shard(D,'mdb',mdb(lambda r:r['mix']=='none'))))
    return P
def backs(D,share,out=()):
    B=[]
    if share.get('star') or share.get('egmd') or share.get('backs'):B+=[(.5,Shard(D,'star',lambda r:r['part']=='none')),(.3,Shard(D,'slakh',lambda r:r['part']=='none'))]
    if share.get('neuro'):B.append((.12,Shard(D,'neuro',lambda r:r['part']=='none')))
    if share.get('mdb'):B.append((.4,Shard(D,'mdb',lambda r:r['mix']=='none' and r['song'] not in out)))
    return B
def fit(net,mixer,steps,lr,B=32,log=None,warm=.1,teach=()):
    """teach: other trained networks; the goal is then half the label and half their average answer"""
    ema=copy.deepcopy(net);o=torch.optim.AdamW(net.parameters(),lr=lr,weight_decay=.01,betas=(.9,.99));net.train();t0=time.time();tot=0
    for i in range(steps):
        u=i/steps;q=lr*(u/warm if u<warm else .5*(1+math.cos(math.pi*(u-warm)/(1-warm)))+.01)
        for g in o.param_groups:g['lr']=q
        x,y,w=mixer.batch(B)
        if teach:
            with torch.no_grad(),torch.autocast('cpu',torch.bfloat16):q=sum(torch.sigmoid(t(x).float()) for t in teach)/len(teach)
            y=torch.where(w>0,.5*y+.5*q,q);w=w.clamp(min=.3)
        with torch.autocast('cpu',torch.bfloat16):z=net(x)
        z=z.float();l=(TF.binary_cross_entropy_with_logits(z,y,reduction='none')*w*(1+y)).mean();l.backward();torch.nn.utils.clip_grad_norm_(net.parameters(),1.);o.step();o.zero_grad(set_to_none=True);tot+=l.item()
        d=min(.996,(i+1)/(i+10))
        with torch.no_grad():
            for a,b in zip(ema.state_dict().values(),net.state_dict().values()):
                if a.dtype.is_floating_point:a.lerp_(b,1-d)
                else:a.copy_(b)
        if log and (i+1)%log==0:print(i+1,'loss',round(tot/log,4),round(time.time()-t0),'s',flush=True);tot=0
    return ema.eval()
EXP=dict(
 # data comparison: same network, same number of steps
 all=dict(pre=dict(clips=.12,scenes=.2,egmd=.25,star=.22,stardrums=.04,slakh=.09,quiet=.08),ft=dict(clips=.1,scenes=.15,egmd=.12,star=.13,slakh=.05,mdb=.4,mdbquiet=.02,quiet=.03)),
 clips=dict(pre=dict(clips=.35,scenes=.65),ft=None),
 music=dict(pre=dict(star=.55,stardrums=.05,slakh=.25,quiet=.15),ft=dict(star=.3,slakh=.13,mdb=.5,quiet=.07)),
 mdb=dict(pre=None,ft=dict(mdb=.95,mdbquiet=.05)),
 real=dict(pre=dict(clips=.12,scenes=.18,egmd=.18,star=.13,stardrums=.04,slakh=.07,real=.2,quiet=.08),ft=dict(clips=.08,scenes=.14,egmd=.09,star=.08,slakh=.05,real=.14,mdb=.37,mdbquiet=.02,quiet=.03)),
 neuro=dict(pre=dict(clips=.11,scenes=.16,egmd=.16,star=.12,stardrums=.04,slakh=.06,real=.17,quiet=.08,neuro=.1),ft=dict(clips=.08,scenes=.13,egmd=.08,star=.07,slakh=.04,real=.12,mdb=.36,mdbquiet=.02,quiet=.02,neuro=.08)),
 allneuro=dict(pre=dict(clips=.12,scenes=.18,egmd=.22,star=.2,stardrums=.04,slakh=.08,quiet=.06,neuro=.1),ft=dict(clips=.1,scenes=.14,egmd=.1,star=.11,slakh=.05,mdb=.38,mdbquiet=.02,quiet=.02,neuro=.08)),
 # neuro + the second scene set: more kits, boomy kicks, toms
 kits=dict(pre=dict(clips=.1,scenes=.06,scenesb=.15,egmd=.14,star=.12,stardrums=.04,slakh=.06,real=.17,quiet=.07,neuro=.09),ft=dict(clips=.07,scenes=.05,scenesb=.12,egmd=.07,star=.07,slakh=.04,real=.12,mdb=.35,mdbquiet=.02,quiet=.02,neuro=.07)),
 # kits + high-tuned kicks, and more overlap clips in step two
 kits2=dict(pre=dict(clips=.1,scenes=.05,scenesb=.09,scenesc=.09,egmd=.14,star=.12,stardrums=.04,slakh=.06,real=.16,quiet=.07,neuro=.08),ft=dict(clips=.12,scenes=.06,scenesb=.1,scenesc=.07,egmd=.05,star=.05,slakh=.03,real=.09,mdb=.35,mdbquiet=.02,quiet=.02,neuro=.06)),
 nomdb=dict(pre=dict(clips=.12,scenes=.2,egmd=.25,star=.22,stardrums=.04,slakh=.09,quiet=.08),ft=None),
)
def main():
    D,exp,seed=Path(sys.argv[1]),sys.argv[2],int(sys.argv[3]);kv=dict(a.split('=') for a in sys.argv[4:]);arch=kv.get('arch','gru');S=int(kv.get('steps',2400));FS=int(kv.get('ft',600));T=300
    torch.set_num_threads(1);torch.manual_seed(seed);E=EXP[exp];tag=kv.get('tag',f'{exp}-{arch}');out=D/'runs'/tag;out.mkdir(parents=True,exist_ok=True);cfg=ARCH[arch] if arch in ARCH else json.loads(arch);dev=evalu.Dev(D);t0=time.time()
    net=Net(cfg);base=None;TE=[t.split(':') for t in kv['teach'].split(',')] if 'teach' in kv else []
    if TE:src=D/'runs'/f"{kv['from']}";out=D/'runs'/tag;import shutil;shutil.copy(src/f'pre-{seed}.pt',out/f'pre-{seed}.pt');kv['reuse']=1
    if kv.get('reuse') and (out/f'pre-{seed}.pt').exists():   # step one was already done by an earlier job
        net.load_state_dict(torch.load(out/f'pre-{seed}.pt',weights_only=True));base=net.eval();print('reused step one',flush=True)
    elif E['pre']:
        base=fit(net,Mixer(plan(D,E['pre']),backs(D,E['pre']),T,seed*7+1),S,float(kv.get('lr',.004)),log=200);torch.save(base.state_dict(),out/f'pre-{seed}.pt')
        b=save(base,out/f'pre-{seed}.bin');n,_,_=load(b);so=dev.mdb(n,sum(FOLDS,[]));co=[dev.clip(n)];tb=evalu.tables(so,co);np.savez(out/f'pre-{seed}.npz',**tb);r=evalu.report(tb);r.update(bytes=len(b),seconds=round(time.time()-t0),neuro=dev.neuro([n],r['cut']));json.dump(r,open(out/f'pre-{seed}.json','w'));print('PRE',json.dumps(r),flush=True)
    if E['ft'] and FS>0:
        so={};co=[];ns=[]
        for i,f in enumerate(FOLDS):
            torch.manual_seed(seed*100+i);n=copy.deepcopy(base) if base is not None else Net(cfg)
            m=fit(n,Mixer(plan(D,E['ft'],f),backs(D,E['ft'],f),T,seed*1000+i),FS if base is not None else S,float(kv.get('flr',.0015 if base is not None else .004)),teach=[load(D/f'runs/{t}/fold{i}-{q}.bin')[0] for t,q in TE])
            b=save(m,out/f'fold{i}-{seed}.bin');q,_,_=load(b);so.update(dev.mdb(q,f));co.append(dev.clip(q));ns.append(q)
        tb=evalu.tables(so,co);r=evalu.report(tb);r.update(bytes=len(b),seconds=round(time.time()-t0),neuro=dev.neuro(ns,r['cut']));json.dump(r,open(out/f'cv-{seed}.json','w'));np.savez(out/f'cv-{seed}.npz',**tb);print('CV',json.dumps(r),flush=True)
def final():
    """python train.py DATA EXP SEED final=k,s,c arch=.. tag=.. ft=..  : step two on all 15 development songs, from the saved step one of that run, cutoffs given"""
    D,exp,seed=Path(sys.argv[1]),sys.argv[2],int(sys.argv[3]);kv=dict(a.split('=') for a in sys.argv[4:]);arch=kv.get('arch','gru');out=D/'runs'/kv.get('tag',f'{exp}-{arch}');torch.set_num_threads(1);torch.manual_seed(seed*100+77)
    net=Net(ARCH[arch] if arch in ARCH else json.loads(arch));net.load_state_dict(torch.load(out/f'pre-{seed}.pt',weights_only=True));m=fit(net,Mixer(plan(D,EXP[exp]['ft']),backs(D,EXP[exp]['ft']),300,seed*1000+77),int(kv.get('ft',600)),float(kv.get('flr',.0015)),log=200,teach=[load(D/f"runs/{t.split(':')[0]}/final-{t.split(':')[1]}.bin")[0] for t in kv['teach'].split(',')] if 'teach' in kv else ())
    b=save(m,out/f'final-{seed}.bin',[float(v) for v in kv['final'].split(',')]);print('FINAL',out/f'final-{seed}.bin',len(b))
if __name__=='__main__':final() if any(a.startswith('final=') for a in sys.argv[4:]) else main()
