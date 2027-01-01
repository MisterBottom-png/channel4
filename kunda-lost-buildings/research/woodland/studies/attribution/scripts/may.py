"""Калька 5 мая, оперативные карты 6 и 17 мая, довоенный берег. Включая L.
Регистрации по контрольным точкам соседних проектов выполнены заново."""
from oj import *
from shapely.geometry import LineString
from PIL import Image,ImageOps
import sys
sea_url='https://kaart.maaamet.ee/wms/ajalooline?service=WMS&version=1.1.1&request=GetMap&srs=EPSG%3A3301&layers=ew_25T&styles=&format=image%2Fpng&bbox=634000%2C6595000%2C650000%2C6611000&width=4000&height=4000'
aru_url='https://kaart.maaamet.ee/wms/ajalooline?service=WMS&version=1.1.1&request=GetMap&srs=EPSG%3A3301&layers=ew_50T&styles=&format=image%2Fjpeg&bbox=634000%2C6582000%2C654000%2C6602000&width=3200&height=3200'
# По видимой береговой черте, вручную, пиксели относительно фрагмента 740×410 +1390+2460.
coast=np.array([[164,0],[166,29],[181,57],[206,90],[253,133],[280,144],[300,159],[362,184],[403,204],[407,212],[402,242],[403,259],[398,267],[405,273],[412,286],[427,302],[451,309],[465,320],[489,327],[513,340],[536,347],[592,360],[608,373],[638,374],[659,370],[664,321],[679,303],[688,264],[663,239],[600,226],[580,204],[555,199],[527,183],[530,174],[555,173],[560,188],[607,180],[650,155],[740,144]])+[1390,2460]
shore=LineString(coast*[4,-4]+[634000,6611000])
# Вторая топографическая серия. Слой nltopo_vanem_25T, оконные координаты как выше.
coast48=np.array([[156,0],[161,27],[175,52],[204,89],[237,112],[254,128],[281,141],[319,161],[374,187],[400,205],[396,259],[411,293],[428,295],[440,302],[459,321],[511,341],[558,340],[579,357],[594,352],[614,365],[624,372],[621,333],[650,317],[659,304],[646,293],[656,267],[667,260],[631,237],[596,232],[560,206],[519,181],[509,157]])+[1390,2460]
shore48=LineString(coast48*[4,-4]+[634000,6611000])
# Карта оперативной обстановки 17 мая, привязана по той же печатной основе ew_50T, не новая съёмка.
coast85=np.array([[208,118],[222,145],[238,169],[242,200],[264,234],[285,253],[331,274],[338,281],[337,307],[341,317],[354,327],[377,336],[394,348],[418,351],[442,352],[451,347],[450,326],[467,318],[459,310],[434,299],[413,282],[404,273]])+[4370,1940]
aru=np.array([1155,1128])*[6.25,-6.25]+[634000,6602000] # ж.д. пункт, не координата орудия
kdata=D/'kaiser/data'
a65=D/'113-690/data'
base79=D/'may-1944/data'
def cols(rows,kk):return np.array([[float(r[j])for j in kk.split()]for r in rows])
def fit(x,y):return np.c_[np.linalg.lstsq(np.c_[x,np.ones(len(x))],y,rcond=None)[0],[0,0,1]]
def apply(x,h):return np.asarray(x)@h[:2,:2]+h[2,:2]
def inv(x,h):return apply(x,np.linalg.inv(h))
def disp(x,y):return np.linalg.norm(x-y,axis=-1)
def setup(n):
    if n==65:
        a=read(a65/'tie65.csv'); x=cols(a,'ax ay')
        y=(cols(a,'ewx ewy')+.5)*[8,-8]+[632000,6606000]
        M=fit(x,y)
        err=[disp(apply(p,fit(x[b],y[b])),q)for p,q in zip(x,y) for b in [disp(x,p)>0]]
        l=read(a65/'lines65.csv')
        paths={z:LineString(apply(cols([r for r in l if r['feature']==z],'x y'),M))for z in ('a_path','a_road')}
    else:
        if n==79:
            a=read(base79/'anchors.csv'); x=cols(a,'ew25_x ew25_y'); y=cols(a,'nara79_x nara79_y')
            l=read(base79/'border.csv')
        else:
            a=read(kdata/'ties85.csv'); x=cols(a,'ref_px ref_py');y=cols(a,'nara_px nara_py')
            l=read(kdata/'line85.csv')
        # В матрице между исходными пикселями и метрами применяем те же соглашения, что у авторов опор.
        P=fit(x,y)
        M=np.linalg.inv(P)@np.array([[8,0,0],[0,-8,0],[632000,6606000,1]])
        err=[disp(apply(apply(p,fit(x[b],y[b])),M),apply(q,M)) for p,q in zip(x,y)for b in [disp(x,p)>(72 if n==85 else 0)]]
        if n==85:
            err=[disp(inv(q,fit(x[b],y[b])),p)*8 for p,q in zip(x,y) for b in [disp(x,p)>72]]
        paths={z:LineString(apply(cols([r for r in l if r['branch']==z],'x_px y_px'),M))for z in ('outer','inner')}
    return M,paths,err
def lineoffset(p,l):
    foot=np.array(l.interpolate(l.project(Point(p))).coords[0])
    return np.sign(foot[1]-p[1])*disp(foot,p) # положительно к югу
def calc():
    global h,paths,rms
    h={};paths={};rms={}
    stats=[]
    for n in (65,79,85):
        h[n],paths[n],z=setup(n)
        rms[n]=np.sqrt(np.mean(np.square(z)))
        stats.append([n,len(z),*np.linalg.norm(h[n][:2,:2],axis=1),rms[n],max(z)])
    print(stats)
    out('may-fit.csv',stats,'sheet n sx_m_px sy_m_px rms_m max_m')
    targets={'company1':apply([4669,2641],h[85]),'company4':apply([4457,2396],h[85]),
             'battalion1':apply([4718,2820],h[85]),'aru':aru}
    res=[]
    for k in names:
        p=xy[k];r=dict(id=k,shore_m=shore.distance(Point(p)),shore48_m=shore48.distance(Point(p)),shore85_m=LineString(apply(coast85,h[85])).distance(Point(p)))
        r.update({t+'_m':disp(p,v)for t,v in targets.items()})
        for n,M in h.items():
            r['x'+str(n)],r['y'+str(n)]=inv(p,M)
            r.update({z+str(n)+'_m':v.distance(Point(p)) if n==65 else lineoffset(p,v)for z,v in paths[n].items()})
        res.append(r)
    for r in res:
        k=r['id']
        if k not in L:
            v=next(a for a in read(kdata/'sites85.csv') if a['id']==k)
            assert abs(float(v['inward_from_inner_m'])-r['inner85_m'])<1.01
            v=next(a for a in read(base79/'locations.csv') if a['site']==k)
            assert abs(float(v['outer_m'])+r['outer79_m'])<1.01
            v=next(a for a in read(a65/'sites65.csv') if a['id']==k)
            assert abs(float(v['a_path'])-r['a_path65_m'])<.01
    out('may-sites.csv',res,nd=2)
    for keys in [N,L,S,['G']]:
        print(keys[0],*(f'{key} {min(z):.0f}–{max(z):.0f}' for key in ('shore_m','shore48_m','shore85_m','company1_m','company4_m','aru_m','battalion1_m','a_path65_m','a_road65_m','outer79_m','outer85_m','inner85_m')for z in [[r[key] for r in res if r['id']in keys]]))
    return res
def plot():
    import matplotlib.pyplot as plt
    from matplotlib.patches import Circle
    plt.rcParams.update({'font.family':'DejaVu Sans','font.size':11})
    fig,ax=plt.subplots(2,2,figsize=(11,12),facecolor='#f6f5f0')
    ink='#122e36'
    fig.subplots_adjust(left=.035,right=.965,wspace=.024,hspace=.145,bottom=.064,top=.9)
    fig.text(.035,.95,'Где числилась 1-я рота и где находятся ямы',color=ink,size=21,weight='bold')
    fig.text(.035,.924,'Оригинал слева. Справа те же фрагменты с 25 точками. Север вверху, длины приблизительные.',color=ink,size=11)
    for j,(n,box) in enumerate([(65,(576,1160,1110,1660)),(85,(4420,2310,5040,2890))]):
        if n==65:img=Image.open(D/'113-690/docs/T314-1018_0065_3030.jpg').transpose(Image.Transpose.ROTATE_270)
        else:img=Image.open(D/'may-1944/maps/T312-1627_0085_0.jpg')
        tile=ImageOps.autocontrast(img.crop(box).convert('L'),cutoff=(1,1))
        s=np.linalg.norm(h[n][0,:2])
        for i in [0,1]:
            a=ax[j,i]
            a.imshow(tile,cmap='gray',vmin=0,vmax=255)
            a.set_xlim(0,tile.width);a.set_ylim(tile.height,0);a.axis('off')
            label=['5 мая 1944  ·  Калька полка 113','17 мая 1944  ·  Обстановка'][j]
            if i:label=f'Ошибка на контрольных точках  ·  {rms[n]:.0f} м, СКО'
            a.set_title(label,loc='left',size=12,color=ink,weight='bold',pad=8)
            a.plot([18,18+500/s],[tile.height-26]*2,lw=6,color='w')
            a.plot([18,18+500/s],[tile.height-26]*2,lw=2,color=ink)
            a.text(18,tile.height-39,'500 м',fontsize=9,bbox=dict(color='white',pad=1))
            if not i:continue
            for ids,c in [(N,'#163dc2'),(L,'#c55900'),(S,'#068676'),(['G'],'#ae1240')]:
                points=inv([xy[k] for k in ids],h[n])-box[:2]
                for p in points:a.add_patch(Circle(p,rms[n]/s,color=c,alpha=.19,edgecolor=None))
                a.scatter(*points.T,c=c,s=14,edgecolor='white',linewidth=.45)
            if n==85:
                for t,p,q in [('1./113',(4669,2641),(4815,2590)),('4./113',(4457,2396),(4585,2334)),('I./113',(4718,2820),(4865,2814))]:
                    a.annotate(t,np.array(p)-box[:2],np.array(q)-box[:2],color='white',size=11,weight='bold',bbox=dict(facecolor=ink,edgecolor=ink,pad=3),arrowprops=dict(arrowstyle='->',color=ink,lw=1.6))
            for ix,(lab,c) in enumerate(zip(['N','L','A–F','G'],['#163dc2','#c55900','#068676','#ae1240'])):
                a.text(tile.width*(.62+ix*.09),tile.height*.95,lab,color='white',bbox=dict(facecolor=c,edgecolor=c,pad=3),fontsize=10,weight='bold',ha='center')
    fig.text(.035,.028,'NARA · T314-1018 № 65 и T312-1627 № 85. Круги показывают масштаб ошибки привязки. Знак роты условный.',fontsize=10,color=ink)
    fig.savefig(F/'may.jpg',dpi=151,pil_kwargs={'quality':91})
    plt.close(fig)
if __name__=='__main__':
    calc()
    if '--fig' in sys.argv:plot()
