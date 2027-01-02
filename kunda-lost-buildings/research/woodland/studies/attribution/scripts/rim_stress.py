"""Устойчивость сравнения N и L при изменении модели фона и оси луча.
При всех 58 параметризациях поиск лучшей полосы возобновляется с нуля.
"""
from rim import *
def exposure(f):
    azs=np.arange(0,360,4)
    centres0=centres(f['g'])
    # 3 центра × три масштаба × 3 расстояния, плюс две другие опоры.
    for sm in [.08,.15,.3]:
        z=ndi.gaussian_filter(f['z'],sm/step)
        for ic,c in enumerate(centres0):
            e,n=pos(azs[:,None,None],c,np.arange(51)[None,:,None]*.2,np.arange(-6,7)[None,None,:]*.2)
            heights=along(z,e,n)
            for i,b in enumerate(f['planes']):
                if i and (sm!=.15 or ic!=2):continue
                q=heights-b[2]
                for det in [1,0]:
                    if not det and i:continue
                    a=q-e*b[0]-n*b[1] if det else q
                    for w in [1.2,2.,2.4]:
                        t=round(w/.4)
                        p=np.quantile(a[:,:,6-t:7+t],.90,axis=2)
                        for j in [35,43,50]:
                            if i and j!=43:continue
                            m=p[:,:j+1].max(1); ix=m.argmin();h=azs[ix]
                            yield [sm,ic,i,det,w,round(j*.2,1),h,m[ix],np.median(m),m[diff(azs,h+180)<40].min()-m[ix]]
def build():
    rows=[];sum0=[]
    for k in fullids:
        for y in years:
            f=getgrid(k,y)
            rows.extend([k,y,*q]for q in exposure(f))
        for mode in [1,0]:
            for w in [1.2,2.,2.4]:
                a=np.array([r[8:] for r in rows if r[5]==mode and r[0]==k and r[6]==w])
                h=a[:,0];p=a[:,1]
                vec=unit(h).mean(1)
                sum0.append([k,mode,w,len(a),az(*vec),np.linalg.norm(vec),int((diff(h,180)<=45).sum()),int((diff(h,best[k])<=45).sum()),
                    *np.quantile(p,(0,.1,.5,.9,1)),*np.quantile(a[:,3],(.1,.5,.9))])
    out('rim-stress.csv',rows,'id year smooth centre plane slope_removed width_m range_m angle best median opposite_minus_best')
    out('rim-band.csv',sum0,'id slope_removed width_m n angle stability south90 near90 min p10 med p90 max d10 d50 d90')
    # Попарно, без подбора границы высоты по типу объекта.
    from itertools import groupby
    def key(r):return tuple(r[1:8])
    trials=[]
    for tag,a in groupby(sorted(rows,key=key),key=key):
        f={r[0]:r[9]for r in a}
        for gr1,gr2,u,v in [('N','L',N,L),('N','A–F',N,S),('A–F','L',S,L)]:
            p=np.array([f[k]for k in u]);q=np.array([f[k]for k in v])
            pairs=p[:,None]-q[None,:]
            trials.append([*tag,gr1,gr2,np.median(p),np.median(q),np.median(p)-np.median(q),int((pairs>0).sum()),pairs.size,np.min(pairs)])
    out('rim-bands-test.csv',trials,'year smooth centre plane slope_removed width_m range_m gr1 gr2 med1 med2 d positive pairs min_separation')
if __name__=='__main__':build()
