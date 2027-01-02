"""Могли ли наблюдать за самими причалами по приказу 1942 г.? Только исторические объекты.
Для вывода используется внутренняя полоса на плато. Ни современный берег, ни здания не нужны.
"""
from port import ref,obtain,pv
from oj import *
from scipy.ndimage import map_coordinates
from pathlib import Path
import rasterio,requests,os
root=Path(os.environ.get('OJ_DTM',W/'maps'))
samples=['dem_1m_2017-2020','dtm_1m']
piers={'P1':[688,104],'P2':[696,132],'P3':[652,190],'P4':[592,274],'P5':[472,291]}
# независимые от привязки Stadt und Hafen точки с довоенного листа. P4, P5 — контекст на суше.
targets={k:ref(p)for k,p in piers.items()}
mid=6599300
def info(f):
    return 'https://geoportaal.maaruum.ee/index.php?lang_id=1&plugin_act=otsing&kaardiruut='+f[:5]+'&andmetyyp=dem_1m_geotiff&dl=1&f='+f+'&page_id=614'
def grid(s,ledger):
    f='64943_'+s+'.tif';src=root/f
    if not src.is_file():
        root.mkdir(exist_ok=True,parents=True)
        with requests.get(info(f),timeout=280,stream=True)as resp:
            resp.raise_for_status()
            with (root/(f+'.part')).open('wb')as outp:
                for c in resp.iter_content(2**19):outp.write(c)
            (root/(f+'.part')).rename(src)
    sign=digest(src)
    if (T/'harbour-rasters.csv').exists():
        assert sign==next(r['sha256']for r in dt('harbour-rasters')if r['name']==f)
    with rasterio.open(src)as r:
        assert tuple(r.bounds)==(640000,6595000,645000,6600000)and r.res==(1.,1.)
        assert r.nodata==-9999
        g=r.read(1);g[g< -100]=np.nan
        ledger.append([f,sign,r.width,r.height,r.res[0],info(f)])
    return g
def h(g,p):
    z=map_coordinates(g,[6599999.5-p[...,1],p[...,0]-640000.5],order=1,mode='constant',cval=np.nan)
    assert np.isfinite(z).all()
    return z
def base(g,a):
    yy,xx=np.mgrid[-16:17,-16:17]
    m=(np.hypot(xx,yy)>=10)&(np.hypot(xx,yy)<=16)
    return np.median(h(g,a+np.stack([xx[m],yy[m]],axis=-1)))
def envelope(g,a,b):
    # Все сочетания начала и конца в квадратах с полусторонами 25 и 70 м.
    # Интервал доли пути получается по углам, затем все соответствующие E на сечении.
    corners=np.array([[-1,-1],[-1,1],[1,1],[1,-1]],float)
    u=a+25*corners[:,None];v=b+70*corners[None]
    t=(mid-u[...,1])/(v[...,1]-u[...,1])
    assert (t>0).all()and(t<1).all()
    e=(u[...,0]+t*(v[...,0]-u[...,0]))
    x0=int(np.floor(e.min()))-1;x1=int(np.ceil(e.max()))+1
    # нижняя граница линейной интерполяции по экстремумам ячеек плюс запас 1 м
    lo=float(g[6600000-mid-2:6600000-mid+2,x0-640000:x1-640000+1].min())
    assert np.isfinite(lo)
    xx=np.arange(int(a[0])-26,int(a[0])+28)-640000
    yy=np.arange(6600000-int(a[1])-27,6600000-int(a[1])+27)
    hi=float(g[np.ix_(yy,xx)].max())
    # заведомо благоприятный вариант. Самая высокая из всех локальных площадок + 3.5 м.
    # Конец на 5 м над уровнем моря, без поправок на выпуклость Земли и препятствия.
    top=(hi+3.5)*(1-t.min())+5*t.min()
    return [x0,x1,lo,hi,t.min(),t.max(),top,lo-top]
def run():
    ledger=[];tab=[];traces=[]
    out('harbour-targets.csv',[[k,*piers[k],*p]for k,p in targets.items()],'point EW_crop_x EW_crop_y E_m N_m')
    for s in samples:
        g=grid(s,ledger)
        for k,a in xy.items():
            z=base(g,a)
            for w,b in targets.items():
                t=(mid-a[1])/(b[1]-a[1])
                x=a+t*(b-a)
                ridge=h(g,x[None])[0]
                line=(z+1.7)*(1-t)+2*t
                d=np.linalg.norm(b-a)
                u=np.arange(100.,int(t*d)+160.,1.)
                pts=a+u[:,None]*(b-a)/d
                m=np.abs(pts[:,1]-mid)<=60
                terrain=h(g,pts)
                level=z+1.7-(z+1.7-2)*u/d
                tab.append([s,k,w,d,z,*x,ridge,line,ridge-line,(terrain-level)[m].min(),*envelope(g,a,b)])
                if k in ['N3','G']and w=='P1':
                    traces.append([s,k,z,d,u,terrain])
        del g
    out('harbour-rasters.csv',ledger,'name sha256 ncols nrows step_m download')
    out('harbour.csv',tab,'raster id point distance_m origin_ground_m section_E_m section_N_m ridge_m sightline_m blocked_m least_in_band_m E_lower E_upper min_ridge max_origin min_fraction max_fraction max_line min_blocked_m')
    for ks in (N,L,S,['G'],names):
        u=np.array([[r[4],r[7],r[9],r[10],r[-1]]for r in tab if r[1]in ks])
        print(ks[0],len(u),u.min(0).round(2),u.max(0).round(2))
    print('Минимум',min(tab,key=lambda r:r[-1])[:3],min(r[-1]for r in tab))
    return traces
def figure(traces):
    import matplotlib.pyplot as plt
    from shore import ink,terra,paper
    from matplotlib.patches import Rectangle
    fig=plt.figure(figsize=(13,9.8),facecolor=paper)
    def tx(x,y,s,c=ink,sz=11,b=False):
        fig.text(x,y,s,ha='left',va='top',color=c,fontsize=sz,weight='bold'if b else 'normal',linespacing=1.36)
    tx(.032,.974,'Закрывает ли плато вид на старые причалы?',sz=21,b=True)
    tx(.032,.925,'Проверка одной из задач обороны порта Кунда в 1942 году. Лес и здания убраны. Для верхней границы достаточно одного сечения.')
    a=fig.add_axes((.035,.307,.914,.563))
    a.set_anchor('NW')
    raster=obtain('p42ew_25T.png').convert('RGB')
    a.imshow(raster,extent=(640000,645000,6597000,6602000),alpha=.66)
    a.set_xlim(640098,644425);a.set_ylim(6597440,6601370);a.axis('off')
    a.add_patch(Rectangle((641070,mid-60),1680,120,fc='#ffe091',ec='none',alpha=.8))
    a.plot([641070,642750],[mid]*2,c=terra,lw=2.2)
    a.text(641030,mid,'Сечение',color=terra,ha='right',va='center',weight='bold')
    for k in ('N3','G'):
        a.plot(*np.array([xy[k],targets['P1']]).T,color='#192f45',lw=1,ls=(0,(4,2)))
    for keys,c,t,delta in [(N+L,terra,'N и L',210),(S,'#126256','A–F',72),(['G'],'#126256','G',-101)]:
        pts=np.array([xy[k]for k in keys])
        a.scatter(*pts.T,s=18,fc=c,ec='white',lw=.6,zorder=6)
        a.text(*(pts.mean(0)+[0,delta]),t,ha='center',va='center',size=10,weight='bold',bbox=dict(fc=paper,ec='none',pad=1.8),color=c)
    for (w,b),off in zip(targets.items(),[(140,20),(180,-70),(105,-100),(77,-181),(-145,144)]):
        a.scatter(*b,s=30,fc=ink,ec='white',lw=.7,zorder=6)
        a.annotate(w,b,xytext=b+off,fontsize=8,ha='center',color='white',bbox=dict(fc=ink,ec='none',pad=2),arrowprops=dict(arrowstyle='-',lw=.8,color=ink))
    a.plot([642760,643760],[6597590]*2,c=ink,lw=2.3)
    a.text(643260,6597636,'1 км',ha='center',bbox=dict(fc=paper,ec='none',pad=1),color=ink)
    tx(.535,.859,'P1–P3    Причалы',sz=14,b=True)
    tx(.535,.821,'Две оконечности и развилка на довоенной карте.\nЕщё две точки для сравнения у складов и устья реки.\nПунктиром показаны два примера для P1.')
    tx(.535,.72,'Что измерено',sz=14,b=True)
    tx(.535,.682,'На поперечной линии между ямами и берегом\nсравнили высоту земли с высотой прямой от\nнаблюдателя до цели. Если земля выше, увидеть\nточку с такого уровня невозможно.')
    tx(.535,.554,'Что видно на профилях',sz=14,b=True)
    tx(.535,.515,'Показана только первая часть пути до порта.\nРезультат не зависит от того, как потом изменились\nпричалы или проходил берег. Новые насыпи рядом\nс портом в расчёт не входят.')
    tx(.535,.411,'Рельеф по двум моделям, высоты в метрах.',sz=10,b=True)
    tx(.535,.38,'Сверху карта Эстонии 1:25 000, север вверху.\nВнизу высота глаз 1,7 м, цель на 2 м над морем.',sz=10)
    for j,k in enumerate(['N3','G']):
        ax=fig.add_axes((.059+j*.489,.106,.402,.172),facecolor=paper)
        for s,q,z,d,u,terrain in [row for row in traces if row[1]==k]:
            line=(z+1.7)*(1-u/d)+2*u/d
            if s==samples[0]:
                ax.fill_between(u,20,terrain,color='#c2d3bb',alpha=.8)
                ax.plot(u,line,c=ink,lw=1.7,ls='--')
            ax.plot(u,terrain,lw=.9,c='#386c5a'if s==samples[0]else'#648e72')
        u0=(mid-xy[k][1])/(targets['P1'][1]-xy[k][1])*d
        ax.axvline(u0,c=terra,lw=1.9)
        ax.set_ylim(20,62);ax.set_xlim(80,max(u)+25)
        ax.text(.018,.85,k+'  →  P1',transform=ax.transAxes,color=ink,weight='bold')
        ax.set_ylabel('Высота, м',fontsize=9)
        ax.set_xlabel('От выемки, м',fontsize=9)
        ax.tick_params(labelsize=8,colors=ink)
        for side in ['top','right']:ax.spines[side].set_visible(False)
    tx(.035,.029,'Maa- ja Ruumiamet, лист 64943. Показаны профили земной поверхности и прямая видимости. Расчёт не описывает высотные цели и огонь с закрытых позиций.',sz=9)
    fig.savefig(F/'harbour.jpg',dpi=182,pil_kwargs={'quality':91,'optimize':True})
    plt.close(fig)
if __name__=='__main__':figure(run())
