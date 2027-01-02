"""Проверка двух «серий ступеней» у L1, L3 исходными точками и линейным пандусом.
Конкурент без ступеней — наклонная плоскость. Измеряем на фактической полосе лазера.
"""
from rim import *
def run():
    # Только два направления, где мягкий поиск дал совпадающие тройки.
    rec=[];bins=[]
    with np.load(I/'data/slot-ground.npz')as f:
        for k,ray in [('L1',79),('L3',70)]:
            center=centres(getgrid(k,2021)['g'])[-1]
            for y in years:
                g=f[f'{k}_{y}']
                s=(g[:,:2]-center)@unit(ray);r=(g[:,:2]-center)@unit(ray+90)
                sel=(s>=2.7)&(s<5.3)&(abs(r)<=.40)
                z=g[:,2][sel];q=s[sel];w=r[sel]
                XY=np.c_[q,w,np.ones(len(q))]
                plane=np.linalg.lstsq(XY,z,rcond=None)[0]
                res=z-XY@plane
                # Оптимальный сквозной ряд из 3 горизонтальных полок с двумя резкими подъёмами.
                # Разрешаем модели выбрать их места по данным каждого года, минимум 0,40 м полка.
                sols=[]
                for l in np.arange(3.1,4.51,.05):
                    for h in np.arange(l+.40,4.91,.05):
                        feat=np.c_[w,np.ones(len(q)),(q>l),(q>h)]
                        b=np.linalg.lstsq(feat,z,rcond=None)[0]
                        if np.min(b[2:])<.09:continue
                        sols.append([np.mean((z-feat@b)**2)**.5,l,h,b[2],b[3]])
                step=min(sols)if sols else [np.nan]*5
                prof=along(getgrid(k,y)['z'],*pos(ray,center,np.arange(27,54)[:,None]*.1,np.linspace(-.35,.35,9)[None,:]))
                med=np.median(ndi.gaussian_filter1d(prof,.8,axis=0),axis=1)
                up=med[2:]-med[:-2]
                rec.append([k,y,ray,len(z),*plane,np.mean(res**2)**.5,np.median(abs(res)),*step,up.max(),np.sum(up>=.10)])
                for i in np.arange(27,53,2):
                    mask=(q>=i*.1)&(q<(i+2)*.1)
                    base=z[mask]-plane[1]*w[mask]
                    bins.append([k,y,(i+1)*.1,len(base),np.median(base)if len(base)else np.nan,plane[0]*(i+1)*.1+plane[2]])
    out('rim-risers.csv',rec,'id year angle n grade cross z0 continuous_rms abs_med stair_rms step1_m step2_m rise1 rise2 largest20cm over10cm')
    out('rim-risers-bins.csv',bins,'id year r_m n z_med plane_m')
if __name__=='__main__':run()
