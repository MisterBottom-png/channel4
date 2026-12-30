"""Audit uncertainty around selected cutoffs on development only.
Compare false calls on positive trials separately from pure negatives.
Do not count errors moved between classes as corrected drumless calls.
"""
from pathlib import Path
import numpy as np
from local import read,store,sha,here
import sys,re
from numba import njit

@njit(cache=False)
def surface(e,base):
    N=e.shape[2]
    # N x N x N booleans. Check macro gates before six other calculations.
    available=np.zeros((N,N,N),np.bool_)
    gap=np.full((N,N,N),2147483647,np.int32)
    for i in range(N):
        for j in range(N):
            for k in range(N):
                ok=True
                excess=0
                for b in range(7):
                    y=0;n=0;t=0;f=0;ab=0.
                    for a in range(3):
                        h=i if a==0 else j if a==1 else k
                        z=e[b,a,h]
                        y+=z[0];n+=z[1];t+=z[2];f+=z[4]
                        ab+=2.*z[2]/max(1,z[0]+z[1])
                    if f>base[b,4] or n-t>base[b,1]-base[b,2]:
                        ok=False
                        break
                    if ((b==0 and ab/3<.93) or (b==1 and ab/3<.90)
                        or (b==2 and 2*t/max(1,n+y)<.85)
                        or (b==3 and (2*t/max(1,n+y)<.5 or t/max(1,y)<.4))):
                        ok=False
                        break
                    excess+=max(0,(n-t-f)-(base[b,1]-base[b,2]-base[b,4]))
                if ok:
                    available[i,j,k]=True
                    gap[i,j,k]=excess
    return available,gap

def report(row,base):
    grid=np.array(row['grid'])
    d=np.array(row['pr'],dtype='i4')
    assert d.shape==(7,3,len(grid),5)
    valid,gap=surface(d,base)
    selected=np.argmin(abs(grid[None]-np.array(row['cuts'])[:,None]),axis=1)
    assert valid[tuple(selected)] and np.array_equal(grid[selected],row['cuts'])
    chosen=d[:,np.arange(3),selected]
    assert np.array_equal(chosen,np.array([b['counts'] for b in row['sets'].values()]))
    touch={}
    for pct in (.01,.02,.05):
        axis=[np.abs(grid-z)<=pct+.0000001 for z in row['cuts']]
        local=valid[np.ix_(*axis)]
        touch[str(int(pct*100))]=[int(local.sum()),int(local.size)]
    q=chosen.sum(1)
    fp=q[:,1]-q[:,2]
    diff=fp-q[:,4]-(base[:,1]-base[:,2]-base[:,4])
    return dict(passing=int(valid.sum()),cleanPositive=int((gap==0).sum()),minimumPositiveIncrease=int(gap.min()),
            extra=fp.tolist(),onNegative=q[:,4].tolist(),changeOnPositive=diff.tolist(),region=touch)

def inspect(root,out,groups):
    control=read(root/'audit.json')['sets']
    base=np.array([v['counts'] for v in control.values()],dtype='i4').sum(1)
    stats={'sources':{},'script':sha((here/'margins.py').read_bytes()),'sets':list(control),'models':{}}
    for name in groups:
        assert re.fullmatch('front-[A-Za-z0-9-]+',name)
        path=root/(name+'.json')
        stats['sources'][name]=sha(path.read_bytes())
        observed=read(path)
        for key,row in observed['models'].items():
            if not (row['extra'] and 'grid' in row and key.endswith('strict')):continue
            assert list(row['sets'])==list(control)
            r=report(row,base)
            stats['models'][name+'/'+key]=r
            print(name,key,r['passing'],r['cleanPositive'],r['minimumPositiveIncrease'],
                    r['changeOnPositive'],r['region']['1'],flush=True)
    store(root/(out+'.json'),stats)

if __name__=='__main__':inspect(Path(sys.argv[1]),sys.argv[2],sys.argv[3:])
