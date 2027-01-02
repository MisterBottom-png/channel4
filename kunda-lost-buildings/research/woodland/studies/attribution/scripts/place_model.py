"""Независимое размещение двух групп при фиксированных условиях. Полные отклонённые конфигурации не используются."""
from along_roads import *
def pools(R,mode='same'):
    z=dict(np.load(C/'pools.npz'))
    out0=[]
    for i,k in enumerate(wn):
        w=z[k]
        m=(w[:,4]<=R)&(w[:,-2]==1)
        if mode!='both':m&=w[:,-1]==1
        q=w[m]
        assert len(q)>40 and np.max(abs(q[:,2]-r0[i,0]))<.05001
        out0.append(q[:,[0,1,3]])
    return out0
def random_group(ps,n,rmin,rng):
    # Равномерная мера вдоль допустимых отрезков. Целая независимая девятка или ничто.
    rows=[];got=0;rolled=0
    j,k=np.triu_indices(9,1)
    while got<n:
        count=min(48000,max(4000,(n-got)*10))
        a=np.array([p[rng.integers(len(p),size=count)]for p in ps]).transpose(1,0,2)
        d=a[:,j,:2]-a[:,k,:2]
        keep=np.min((d**2).sum(axis=2),axis=1)>=rmin*rmin
        rows.append(a[keep]);got+=keep.sum();rolled+=count
        if rolled>5e7:raise ValueError((n,rmin,got,rolled))
    return np.concatenate(rows)[:n],got/rolled
def random_model(opts,n,seed):
    R,mode,keep,dn,dl,dc=opts
    ps=pools(R,mode)
    rng=np.random.default_rng(seed)
    real=np.c_[basepts,r0[:,1]]
    rows=[];got=0;tested=0;effN=[];effL=[]
    while got<n:
        cnt=max(500,min(20000,int((n-got)*1.3)))
        gg=[]
        for l,fix,rmin,source in [(0,'N',dn,effN),(9,'L',dl,effL)]:
            if keep==fix:v=np.broadcast_to(real[None,l:l+9,:],(cnt,9,3))
            else:
                v,rate=random_group(ps[l:l+9],cnt,rmin,rng)
                source.append(rate)
            gg.append(v)
        delta=gg[0][:,:,None,:2]-gg[1][:,None,:,:2]
        ok=np.min((delta**2).sum(3),axis=(1,2))>=dc*dc
        n0=ok.sum();got+=n0;tested+=cnt
        rows.append(np.concatenate([g[ok]for g in gg],axis=1))
        if tested>100*n:raise ValueError((n,dc,got,tested))
    return np.concatenate(rows)[:n],[np.mean(v)if v else 1. for v in (effN,effL)]+[got/tested]
models={'главная':(132,'same','-',18,16,12),
        'тесно':(117,'same','-',18,16,12),'широко':(162,'same','-',18,16,12),
        'плотно':(132,'same','-',10,10,10),'интервалы':(132,'same','-',37,19,19),
        'при N':(132,'same','N',18,16,12),'при L':(132,'same','L',18,16,12),
        'две стороны':(132,'both','-',18,16,12)}
def generate(n=20000):
    rows=[]
    for i,(tag,spec)in enumerate(models.items()):
        seed=261944+i
        fn=C/f'nl{i}-{n}.npz'
        a,r=random_model(spec,n,seed)
        np.savez(fn,pos=a,seed=seed,params=spec)
        print(tag,n,np.round(r,4),flush=True)
        rows.append([tag,*spec,n,seed,*r])
    out('model-options.csv',rows,'variant R road_side fixed NN_min LL_min NL_min samples seed passN_approx passL_approx pass_both',nd=7)
if __name__=='__main__':generate()
