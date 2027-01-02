"""Контрольные координаты из опубликованных описаний и символов.
В Эстонии EPSG:3301, здесь только EPSG:3067. Все ямы без функции оставлены вне обучения.
"""
from oj import *
from linked_ground import filink,fetch,las
import laspy,re
from scipy.spatial import cKDTree
# Номер по Т. Юссиле, номер в реестре, координаты, функция, страница, оговорка.
def skogby():
    base=[(6,353,292895,6649066),(7,354,292862,6649049),(8,355,292889,6649038),
          (9,356,292942,6649032),(10,357,292938,6649005),(18,366,292555,6648322),
          (19,367,292514,6648355),(21,368,292461,6648320),(22,369,292449,6648329),
          (23,370,292432,6648341),(24,371,292402,6648297),(25,372,292535,6648448),
          (26,373,292517,6648468),(27,374,292466,6648492)]
    for (n,key,x,y),pg in zip(base,[11,11,12,12,12,15,16,16,16,17,17,18,18,18]):
        note={18:'Стеновые брёвна на месте',19:'Сомнение автора, возможен незавершённый объект',24:'Отдельно указано дно'}.get(n,'')
        yield n,key,x,y,'возможно укрытие'if n==19 else 'землянка',pg,note
    for i,(x,y)in enumerate([(292637,6648965),(292643,6648961),(292652,6648959),(292645,6648969)]):
        yield '13'+'abcd'[i],360,x,y,'неясно',13,'Датировка пересмотрена после находки пуговиц'
    for i,(x,y)in enumerate([(292746,6648853),(292801,6648764),(292873,6648747),(293107,6648621),(292604,6648350),(292498,6648214),(292398,6648342),(292395,6648545)]):
        yield 28+i,None,x,y,'неясно',19+(i>2),'Назначение не определено авторами'
    for n,key,x,y,p in [(15,363,292722,6648731,14),(16,364,292686,6648720,15),('17a',365,293072,6648564,15),('17b',365,293061,6648587,15)]:
        yield n,key,x,y,'огневая',p,''
def fi():
    result=[]
    def add(i,t,txt,x,y,key='',pg='',note='',angle='',w='',old=''):
        result.append(dict(id=i,участок=t,функция=txt,E=x,N=y,реестр=key,страница=pg,примечание=note,вход_град=angle,ширина_входа_м=w,прежняя_строка=old))
    portal={int(c['survey_object_2017']):c for c in read(D/'storage/field.csv')if c['survey_object_2017']}
    old=read(I/'data/fikores.csv')
    for n,key,x,y,s,pg,h in skogby():
        f=portal.get(n,{})
        ang={'N':0,'NE':45,'NW':315,'E':90}.get(f.get('direction'),'')
        tag=next((str(idx+1)for idx,r in enumerate(old)if r['group']=='Skogby' and float(r['E'])==x and float(r['N'])==y),'')
        add('SK'+str(n),'Скогбю',s,x,y,1000031000+key if key else '',pg,h,ang,f.get('doorway_m',''),tag)
    # Отдельная регистрация нового участка. Общее положение для № 5 и 6 пропущено.
    for i,x,y in [(1,290081,6650172),(2,290081,6650104),(3,290076,6650114),(4,290045,6650123),
        (7,290058,6650070),(8,290083,6650059),(9,290095,6650056),(10,290162,6650346),('П',290238,6650382)]:
        add('BR'+str(i),'Скогбю брук','палатка'if i=='П'else 'землянка',x,y,1000095734,
            note='отдельно подписано в карточке 2026'if i=='П'else 'korsu, у 10 отмечен дверной проём'if i==10 else 'название подобъекта по реестру')
    for n,x,y in [(1,290460,6647748),(2,290479,6647768)]:
        add('KO'+str(n),'Кольчерр 4','землянка',x,y,1000095923,note='общая точка записи'if n==1 else 'центр подобъекта',angle=315)
    for n,x,y in [(1,288833,6648946),(2,288828,6648986)]:
        add('FA'+str(n),'Фалькбергет 2','возможно укрытие',x,y,1000096423,note='дно затоплено при проверке')
    # Коверхар. 10 ложных цветовых совпадений отсеяны по сканам, до измерения глубин.
    ids={}
    for r in getj(W/'catalog/ffiK')['features']:
        b=r['properties'];s=b['kohdenimi'].strip()
        if re.fullmatch('Koverhar [0-9]+',s):ids[int(s.split()[-1])]=b['mjtunnus']
    excluded={126,127,134,135,145,150,163,165,170,222}
    group=defaultdict(list)
    for r in dt('fi-mark'):
        v=int(r['номер'])
        if v in excluded:continue
        k=int(r['участок'])
        mark,note=r['знак'],'знак на плане'
        # Единственный центр на перекрытии участков 6 и 43. В описи дана точная пара координат.
        if v==125:k,note=43,'попадает и в 6. С. 71–72 прямо называет 43'
        if v in (176,177):
            mark,note='неразборчиво','красный цвет слился с линией траншеи, исключено'
        a='Коверхар '+str(k)
        add(f'KM{v:03d}',a,mark,float(r['E']),float(r['N']),ids[k],97+int(r['карта']),note)
        group[r['знак']].append(result[-1])
    for t,data in [('землянка',old),('машина',read(I/'data/vehicle.csv'))]:
        for idx,r in enumerate(data):
            if r['group']=='Skogby':continue
            p=np.array([float(r['E']),float(r['N'])])
            d,k=min((np.linalg.norm(p-[a['E'],a['N']]),j)for j,a in enumerate(group[t]))
            if d<2.5:
                item=group[t][k];assert not item['прежняя_строка']
                assert item['участок']=='Коверхар '+r['site']
                item['прежняя_строка']=idx+1
            else:
                q=int(r['site'])
                add(('KF'if t=='землянка'else 'KV')+str(idx+1),'Коверхар '+str(q),t,*p,ids[q],
                    97+int(r['map']),'центр прежней выборки, знак сверен визуально',old=idx+1)
    for r in read(D/'rh24-43/comparison/spacing.csv'):
        if r['group']=='Koverhar42':add('42'+r['id'],'Коверхар 42','неясно',float(r['easting_m']),float(r['northing_m']),1000030543,103,'оранжевый знак ямы')
    for i,r in enumerate(read(I/'data/fiagres.csv')):
        if r['group']=='Sikonummi':add(f'SI{i+1}','Сиконумми','картофель, район',float(r['E']),float(r['N']),1000013264,67,'минимум в полигоне',old=i+1)
        else:add(f'PE{i+1}','Поле','возможно погреб',float(r['E']),float(r['N']),1000013260,64,'приписывается хранению, не доказано',old=i+1)
    assert len(result)==len(set(r['id']for r in result))
    return result
def lis(tile):
    if tile=='L4143B2':return 'https://www.nic.funet.fi/index/geodata/mml/laserkeilaus/2008_latest/2008/L414/1/L4143B2.laz'
    return filink(tile)
def collect(a):
    p=np.array([[r['E'],r['N']]for r in a])
    dest=[];extent=29.
    for tile in ['K3443A1','K3443A2','K3443A3','K3443A4','K3443C2','K3443D1','K3443D3','K3443B3','L4143B2']:
        s=las/(tile+'.laz')
        if not s.is_file():fetch(lis(tile),s)
        with laspy.open(s,laz_backend=laspy.LazBackend.Lazrs)as fd:
            h=fd.header
            use=p[((p>=h.mins[:2]-extent)&(p<=h.maxs[:2]+extent)).all(1)]
            dtm=C/('fi-pts-'+tile+'.npz')
            if not len(use):continue
            if not dtm.exists()or not np.array_equal(np.load(dtm)['use'],use):
                t=cKDTree(use)
                lower,upper=use.min(0)-extent,use.max(0)+extent
                buf=[]
                for b in fd.chunk_iterator(450000):
                    x,y=np.asarray(b.x),np.asarray(b.y)
                    ok=(x>lower[0])&(x<upper[0])&(y>lower[1])&(y<upper[1])&(np.asarray(b.classification)==2)
                    if not ok.any():continue
                    xyz=np.column_stack([x[ok],y[ok],np.asarray(b.z)[ok]])
                    buf.append(xyz[t.query(xyz[:,:2],distance_upper_bound=extent)[0]<extent])
                np.savez_compressed(dtm,p=np.vstack(buf),use=use)
            print(tile,len(use),flush=True)
            dest.append([tile,h.point_count,*h.mins[:2],*h.maxs[:2],s.stat().st_size,digest(s),lis(tile)])
    out('fi-tiles.csv',dest,'лист всего E_min N_min E_max N_max байт sha256 ссылка')
def getfi():
    return np.vstack([np.load(C/('fi-pts-'+r['лист']+'.npz'))['p']for r in dt('fi-tiles')])
if __name__=='__main__':
    a=fi()
    out('fi-control.csv',a)
    collect(a)
