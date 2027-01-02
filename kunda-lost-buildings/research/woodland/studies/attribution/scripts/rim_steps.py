"""Проверка больших ступенчатых полок. Отсутствие результата не исключает деревянную лестницу."""
from rim import *
def ledges(a,g,threshold,span):
    # 3 продольные полосы, в каждой медиана примерно 25 см поперёк.
    z=np.stack([np.median(w,axis=1)for w in np.array_split(a,3,axis=1)],axis=1)
    window=np.lib.stride_tricks.sliding_window_view(z,span+1,axis=0)
    relief=np.ptp(window,axis=2).max(1)
    # Отсечь дно и внешнюю поверхность. Сам край может осыпаться.
    v=np.median(g,axis=1)
    h=np.arange(len(relief))
    good=(relief<threshold)&(v[h+span//2]>np.min(v)+.15)&(v[h+span//2]<-.07)
    within=good&(np.ptp(z[h+span//2],axis=1)<.15)
    p=ndi.find_objects(ndi.label(within)[0])
    centres=np.array([(q[0].start+q[0].stop-1+span)//2 for q in p],int)
    elev=np.median(z[centres],axis=1)
    ii=[i for i in range(len(centres)-1)if .10<=elev[i+1]-elev[i]<=.35 and span<=centres[i+1]-centres[i]<=10]
    return set(centres.tolist()),set(centres[ii].tolist()),sum(j+1 in ii for j in ii)
def run0():
    rec=[]; prof={}
    r=dt('rim-detail')
    for k in fullids:
        f=getgrid(k,2021)
        c=centres(f['g'])[2]
        for y in years:
            e=getgrid(k,y);b=e['b']
            for mode in ['полоса','луч','подъём']:
                a0=float(next(v['angle']for v in r if v['id']==k and v['year']=='2021'and v['path']==mode))
                i,j=pos(a0,c,np.arange(86)[:,None]*.1,np.linspace(-.35,.35,9)[None,:])
                for sm in [.08,.15,.25]:
                    z=along(ndi.gaussian_filter(e['z'],sm/step),i,j)
                    g=z-i*b[0]-j*b[1]-b[2]
                    for tol,span in ((.05,4),(.08,3),(.06,3)):
                        a,t,u=ledges(z,g,tol,span)
                        key=(k,mode,sm,tol,span)
                        m=sum(any(abs(r1-r0)<=2 for r1 in prof[key])for r0 in t)if y==2021 else ''
                        rec.append([k,y,mode,a0,sm,tol,span*.1,len(a),len(t),u,m,' '.join(str(v/10)for v in sorted(a))])
                        if y==2019:prof[key]=t
    out('rim-steps.csv',rec,'id year mode angle smooth_m cutoff_m run_m ledges pairs triples starts_match ledge_dist_m')
if __name__=='__main__':run0()
