"""Проверка 25 точек на фотосхемах. Изображения индексов нельзя использовать как аэрофотоснимки."""
from oj import *
import sys
sys.path.append(str(I/'scripts'))
import flight_index as fi
from shapely.geometry import Polygon
from shapely import wkt
from shapely.ops import transform
from functools import partial
from datetime import datetime
import requests
gx=[(88,175801082,'18581 SK','1941-07-02',[109,110,111]),
    (96,175792219,'1017 SK','1941-07-30',[57,58,59]),
    (93,175792129,'958 SG','1941-07-30',[119,120,121,122]),
    (94,175792130,'958 SK','1941-07-30',list(range(71,76))),
    (110,175796111,'4129 SD','1944-06-26',list(range(176,183)))]
kat=W/'catalog'
test=[(0,175798390,'10043 SK','',[])]
extra={(93,119):[(2037,2452),(2098,2486),(2060,2544),(2001,2509)],
       (93,122):[(2114,2288),(2179,2309),(2156,2376),(2092,2355)]}
# углы частично перекрыты соседним отпечатком. Дополнение параллелограммом по видимым рёбрам
part={(93,121):[(2116,2300),(2181,2329),(2153,2391),(2089,2363)],
      (88,110):[(2068,2177),(2271,2142),(2305,2345),(2101,2380)],
      (88,111):[(1988,2085),(2182,2155),(2112,2349),(1918,2278)],
      (96,58):[(2056,2218),(2255,2196),(2280,2391),(2080,2411)],
      (96,59):[(1987,2123),(2152,2206),(2067,2381),(1898,2300)]}
marked=fi.frames|extra|part
def place(i,c=None):
    if c is None:c=fi.mat[i]
    def pix(x,y):
        u=x-26;v=60-y
        return np.array([(1-u)*(1-v),u*(1-v),(1-u)*v,u*v])@c
    return np.array([pix(*toLL.transform(*xy[k]))for k in names])
def gap(poly,x):
    return Polygon(poly).boundary.distance(Point(x))*(1 if Polygon(poly).covers(Point(x))else -1)
def alternatives(i,j):
    if (i,j)in marked:
        yield np.array(marked[i,j])
        return
    for mode in (0,2,3):
        for s in (1,.85,1.15):
            yield fi.hypoth(i,j,mode,s)
    if i==94:
        # при повороте камеры проверяем также соседние сопоставления вершин
        t=(j-71)/4
        for sign in (-1,1):
            yield (1-t)*np.array(marked[i,71])+t*np.roll(marked[i,75],sign,axis=0)
def plots():
    table=[];summary=[]
    for i,na,name,date,ids in gx:
        P=place(i)
        old=fi.plots(i)
        assert np.allclose(old,np.array([P[names.index(k)] for k in fi.pitall]),atol=1e-6)
        for j in ids:
            kind='частично закрыт' if (i,j) in part else 'нанесён' if (i,j)in marked else 'расчёт'
            polys=list(alternatives(i,j))
            d=np.array([[gap(poly,pt)for pt in P]for poly in polys])
            for z,k in enumerate(names):
                table.append([i,na,date,'02 или 21.07.1941' if i==88 else 'дата по схемам',name,j,kind,k,*P[z],d[0,z],d[:,z].min(),d[:,z].max()])
            c=(d>0).sum(axis=1)
            summary.append([i,name,j,kind,c[0],c.min(),c.max(),*[(d[0,[names.index(k)for k in g]]>0).sum()for g in (N,L,S,['G'])],d[0].min(),d[0].max(),(d[0]>10).sum(),(d[0]>-10).sum()])
    out('gx-points.csv',table,'лист naId дата_листа оговорка серия номер контур id x_px y_px запас_px мин_вариант_px макс_вариант_px',2)
    out('gx.csv',summary,'лист серия номер контур внутри мин макс N L A–F G мин_px макс_px внутри_с_запасом_10px в_пределах_плюс_10px',2)
def download():
    kat.mkdir(exist_ok=True,parents=True)
    for i,na,name,date,ids in gx+test:
        for suff,params in [('',dict(naId=na,limit=1)),('a',dict(ancestorNaId=na,limit=20)),('b',dict(ancestorNaId=na,availableOnline='true',limit=10)),('c',dict(q='"GX '+name+'"',limit=100))]:
            r=requests.get('https://catalog.archives.gov/proxy/records/search',params=params,headers={'Accept':'application/json'},timeout=45)
            r.raise_for_status();assert 'body'in r.json()
            (kat/f'nara{na}{suff}.json').write_bytes(r.content)
    for i,(a,b,c,d) in enumerate([(26.45,59.47,26.52,59.52),(26.,59.,27.,60.)]):
        for n in range(1,100):
            r=requests.post('https://airphotofinder.ncap.org/api/v1/image_search',params=dict(max_lat=d,min_lon=a,min_lat=b,max_lon=c,page_no=n),json={},timeout=45)
            r.raise_for_status()
            (kat/f'ncap-{i}-{n}.json').write_bytes(r.content)
            if n>=r.json()['pageCount']:break
    r=requests.get('https://kartoved.ru/aerofoto/data/frames.json?v=2026121601',timeout=90)
    r.raise_for_status();assert 'pts'in r.json()
    (kat/'kartoved.json').write_bytes(r.content)
def catalogue():
    rows=[]
    for i,na,name,date,ids in gx+test:
        def query(s):return getj(kat/f'nara{na}{s}.json')['body']['hits']
        rec=(query('')if (kat/f'nara{na}.json').exists()else query('c'))['hits']
        obj=next(h['_source']['record']for h in rec if int(h['_source']['record']['naId'])==na)
        assert obj['title']=='GX '+name
        rows.append([na,name,obj['accessRestriction']['status'],obj['physicalOccurrences'][0]['mediaOccurrences'][0]['specificMediaType'],len(obj.get('digitalObjects',[])),*[query(s)['total']['value']for s in ('a','b','c')]])
    out('gx-catalogue.csv',rows,'naId серия доступ носитель файлов_при_папке дочерних в_сети по_названию')
    tf=Transformer.from_crs(3857,3301,always_xy=True).transform
    rows=[]
    jp=getj(kat/'ncap-1-1.json')
    print('NCAP участок',getj(kat/'ncap-0-1.json')['hits'])
    for j in range(1,jp['pageCount']+1):
        for f in getj(kat/f'ncap-1-{j}.json')['images']:
            u=f['details']; poly=transform(tf,wkt.loads(u['image_coordinates']))
            d,k=min((poly.distance(Point(p)),k)for k,p in xy.items())
            rows.append([f['id'],u['sortie'],u['frame_id'],u['date'],k,d])
    assert len(rows)==jp['hits']==len({r[0]for r in rows})
    rows.sort(key=lambda r:r[-1])
    out('ncap.csv',rows,'id серия номер дата ближайшая расстояние_до_контура_м',1)
    print('NCAP ближайшие',rows[:2])
    z=getj(kat/'kartoved.json')
    print('Отобраны Картовед',len(z['pts']),z['built'],[f for f in z['flights']if f[0]in [q[1] for q in gx]])
    east,north=toEN.transform(*np.array([(p[2],p[1])for p in z['pts']]).T)
    array=np.array([np.hypot(east-p[0],north-p[1])for k,p in xy.items()])
    output=[]
    for j in np.argsort(array.min(0))[:25]:
        p=z['pts'][j]
        output.append([p[0],z['flights'][p[3]][1],p[4],p[5],names[np.argmin(array[:,j])],array[:,j].min()])
    out('kartoved-near.csv',output,'id серия номер дата ближайшая расстояние_до_центра_м',1)
    print('Ближайшие центры',output[:2])
def fig():
    import matplotlib.pyplot as plt
    from PIL import Image
    fig,ax=plt.subplots(2,3,figsize=(14,9.24))
    for ob,(i,na,name,date,ids)in zip(ax.flatten(),gx):
        a,b=2065,2390
        size=325 if i==94 else 193 if i in (88,96)else 141
        im=Image.open(B/'sources'/('m1765-306-%05d.jpg'%i)).crop((a-size,b-size,a+size,b+size))
        ob.imshow(im,cmap='gray',vmin=0,vmax=255,extent=(a-size,a+size,b+size,b-size))
        for j in ids:
            if (i,j)in marked:continue
            pl=next(alternatives(i,j))
            if i==110 and j not in (179,180):continue
            if i==94 and j not in (73,74):continue
            x,y=np.vstack([pl,pl[0]]).T
            ob.plot(x,y,'--',lw=1.5,color='#cc5d00')
            ob.text(x[0]-3,y[0]-6,str(j),ha='right',color='#903300',fontsize=10,weight='bold',bbox=dict(facecolor='white',linewidth=0,pad=1))
        for k,pos in zip(names,place(i)):
            ob.plot(*pos,'o',color='#0449af'if k in N+L else '#b00052',ms=2.2)
        ob.set_xlim(a-size,a+size);ob.set_ylim(b+size,b-size)
        day='02 или 21.07.1941' if i==88 else datetime.fromisoformat(date).strftime('%d.%m.%Y')
        ob.set_title(f'GX {name}   ·   {day}\nM1765  /  306  /  {i:05d}',fontsize=12,weight='bold')
        ob.axis('off')
    le=ax[1,2];le.axis('off')
    for j,(c,t)in enumerate([('#0449af','Север   N и L'),('#b00052','Юг   A–F и G'),('#111111','Чёрные линии   схема NARA'),('#aa4800','Пунктир   один из расчётов')]):
        le.text(.05,.87-j*.113,t,color=c,weight='bold',fontsize=12,transform=le.transAxes)
    le.text(.05,.32,'Даже маленький сдвиг меняет\\nпокрытие у края. Размеры фрагментов\\nразличаются. Положение и контуры ям\\nпо этим листам не датируются.\\n\\nИсточник   NARA, RG 373, 59N026E'.replace('\\n','\n'),transform=le.transAxes,va='top',fontsize=11,linespacing=1.41)
    fig.suptitle('Где искать кадры. Это схемы полётов, на них нет изображения земли',fontsize=17,weight='bold')
    fig.tight_layout(pad=1.33);fig.savefig(F/'flights.jpg',dpi=151)
    plt.close(fig)
if __name__=='__main__':
    if 'download'in sys.argv:download()
    plots();fig()
    if 'offline'not in sys.argv:catalogue()
