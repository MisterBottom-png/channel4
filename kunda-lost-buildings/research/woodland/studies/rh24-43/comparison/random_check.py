"""Exploratory check for the 'best of 126' effect. Radii from N6 are held fixed.
The conditional simulations are artificial geometric controls, not models of land use.
"""
from shapes import fit,write,np,combinations
from spacing import north
fixed_side=70*.9144
ids=[k for k in north if k!='N6']+['N6']
a=np.array([north[k]-north['N6']for k in ids])
comb=np.array(list(combinations(range(9),4)))
pairs=np.array(list(combinations(range(9),2)))
def score(z):
    rm=fit(z[...,comb],4,fixed_side)[0]
    gaps=np.abs(z[...,pairs[:,0]]-z[...,pairs[:,1]])
    return rm.min(axis=-1),gaps.min(axis=-1)
def main():
    rng=np.random.default_rng(20210517)
    real,spacing=score(a)
    out=[]
    for i in range(120):
        z=abs(a)*np.exp(2j*np.pi*rng.random((500,9)))
        out.append(np.column_stack(score(z)))
    values=np.vstack(out)
    rows=[['min_spacing_m','trials_kept','as_close_or_closer','fraction','median_best_error_m','real_error_m']]
    for s in [0,30,spacing]:
        w=values[values[:,1]>=s,0]
        rows.append([round(s,3),len(w),int((w<=real).sum()),round((w<=real).mean(),4),round(np.median(w),3),round(real,3)])
        print(*rows[-1])
    write('random_check.csv',rows)
if __name__=='__main__':main()
