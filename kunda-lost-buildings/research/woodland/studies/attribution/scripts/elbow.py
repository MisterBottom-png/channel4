"""Насколько узка чаша для помещения и *бокового* тамбура ПФ-43, рис. 75.
Подбираем в пользу совпадения. Идеализированный прямоугольник, нет наружных стен, нет самого хода.
"""
from ground import *
def tryplan(g):
    # x — вдоль, y — поперёк, шаг 5 см. Интерполяция не меняет точности исходных точек.
    v,u=np.meshgrid(np.arange(-157,158)*.05,np.arange(-157,158)*.05,indexing='ij')
    a,b=np.where(u*u+v*v<=2.47**2)
    kernels={(w,h):np.ones((h,w),np.uint8)for w,h in [(116,33),(15,53),(15,73)]}
    best={2.6:(1e9,),3.6:(1e9,)}
    for t in range(0,180,5):
        e,n=unit(t)
        x=u*e+v*n; y=u*n-v*e
        view=cv.remap(g.astype('f'),(x*10+145).astype('f'),(y*10+145).astype('f'),cv.INTER_LINEAR)
        m=cv.dilate(view,kernels[116,33])[a,b]
        for ell in best:
            h=int(ell/.05+.5)
            side=cv.dilate(view,kernels[15,h+1])
            for s in [-1,1]:
                sy=a+s*(16+h//2)
                for i in [-44,-39,-34,34,39,44]:
                    levels=np.maximum(m,side[sy,b+i])
                    j=levels.argmin()
                    if levels[j]<best[ell][0]:
                        best[ell]=(levels[j],t,u[a[j],b[j]]-.025,v[a[j],b[j]],i*.05+.025,s)
    return best
if __name__=='__main__':
    entries=[]
    for y in years:
        for k in names:
            g=getgrid(k,y)['g']
            for ell,(level,theta,u,v,side,sign)in tryplan(g).items():
                entries.append(dict(id=k,year=y,branch_m=ell,highest_m=level,within20=int(level<=-.2),
                                    within10=int(level<=-.1),angle=theta,u_m=u,v_m=v,shift_m=side,side=sign))
    out('elbow.csv',entries)
    for ell in [2.6,3.6]:
        for test in ('within20','within10'):
            a,b=[set(r['id']for r in entries if r['year']==y and r['branch_m']==ell and r[test])for y in years]
            print(ell,test,sorted(a&b))
