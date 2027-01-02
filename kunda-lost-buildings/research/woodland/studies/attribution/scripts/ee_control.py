"""Независимый контроль. Карточка объекта, границы запроса и подлинные отметки класса 2.
OJ_WORK хранит только вырезки. Листы до разрезания проверяются по SHA256.
"""
from oj import *
from points import endpoint
from concurrent.futures import ThreadPoolExecutor
import requests,laspy,time,re,io,sys
# Назначение записано у участка. У отдельных углублений оно может не совпадать.
sets={
 'погреб':'900:KEL:001 758:KEL:009 282:KEL:001 353:KEL:002 918:KEL:004 865:KEL:005 702:KEL:001 292:KEL:001 314:KEL:001 392:KEL:002 192:KEL:002',
 'склад после подрыва':'389:MMS:002 403:MMS:003 702:MMS:003',
 'для дорог':'126:KAR:002 386:KAR:007 758:KAR:007 865:KAR:002 892:KAR:003 454:KAR:001 707:KAR:003',
 'добыча':'285:KAR:004 460:KAR:001',
 'оборона':'887:MIL:002 550:MMS:001',
 'силос':'662:MOA:001 634:PNL:007 105:PNL:001 373:PNL:001 858:TAK:006',
 'воронки':'611:OKU:002'}
def titles():
    return {k:name for name,a in sets.items()for k in a.split()}
def allre():
    m={}
    fav=titles()
    for f in ['refK0','refK2','refK3','refK5','refK6','rground','rshoot','rcombat','rstorage','rpotato']:
        for a in getj(W/'catalog'/f)['features']:
            b=a['properties'];k=b['kood']
            if k not in fav or k in m:continue
            u=int(b['ulatus']or 0)
            r=min(165,max(36,u+22))
            if k in ('702:MMS:003','403:MMS:003','389:MMS:002'):r=80
            x,y=shape(a['geometry']).centroid.coords[0]
            m[k]=dict(тип=fav[k],источник=f,дата=b['invent_kpv'][:10],название=b['nimi'],деревня=b['kyla'],E=x,N=y,охват_м=u,окно_м=r,по=b['lahteandmed'],фото=b['foto'])
    assert sorted(m)==sorted(fav)
    return {k:m[k]for k in fav}
def sheets(m):
    q=defaultdict(list)
    for k,b in m.items():
        w=b['окно_м']
        a,c=np.floor((np.array([b['E'],b['N']])+np.array([[-w],[w]]))/1000).astype(int)
        for x in range(a[0],c[0]+1):
            for y in range(a[1],c[1]+1):
                q[f'{y-6000:03}{x:03}'].append(k)
    return q
def request(url):
    for j in range(3):
        try:
            r=requests.get(url,timeout=(22,145))
            r.raise_for_status()
            return r.content
        except requests.RequestException:
            if j==2:raise
            time.sleep(2**j)
def lookup(tile):
    f=C/('eesheet'+tile+'.txt')
    if not f.exists():
        t='https://geoportaal.maaruum.ee/index.php?lang_id=1&plugin_act=otsing&kaardiruut='+tile+'&andmetyyp=lidar_laz_tava&page_id=614'
        f.write_bytes(request(t))
    return sorted(set(re.findall(tile+r'_[0-9]{4}_tava.laz',f.read_text(errors='replace'))))
def plan():
    m=allre()
    out('ee-control-sites.csv',[dict(код=k,**v)for k,v in m.items()])
    q=sheets(m)
    with ThreadPoolExecutor(max_workers=3)as e:
        options=dict(zip(q,e.map(lookup,q)))
    def years(tile):return set(z[7:11]for z in options[tile])
    pieces=[]
    for tile in q:
        group=set(q[tile])
        available=set.intersection(*(years(a)for a in q if set(q[a])&group))
        era=sorted(y for y in available if '2019'<=y<='2024')
        year=era[-1] if era else sorted(available)[-1]
        fname=f'{tile}_{year}_tava.laz'
        assert fname in options[tile]
        pieces.append([tile,fname,' '.join(q[tile]),endpoint.format(tile,fname)])
    out(W/'ee-list.csv',pieces,'лист файл код ссылка')
    return read(W/'ee-list.csv')
def chunk(r):
    s=r['лист'];f=C/('eetest'+r['файл'][:-4]+'.npz')
    d={i['код']:i for i in dt('ee-control-sites')}
    if not f.exists():
        z=request(r['ссылка'])
        if z[:4]!=b'LASF':raise ValueError((s,z[:20]))
        sha=hashlib.sha256(z).hexdigest()
        if 'sha256'in r and sha!=r['sha256']:raise ValueError('Изменился исходный лист '+s)
        buf=defaultdict(list)
        with laspy.open(io.BytesIO(z))as a:
            for t in a.chunk_iterator(200000):
                good=np.asarray(t.classification)==2
                x,y,h=[np.asarray(b)[good]for b in (t.x,t.y,t.z)]
                for k in r['код'].split():
                    w=float(d[k]['окно_м'])
                    mask=(abs(x-float(d[k]['E']))<=w)&(abs(y-float(d[k]['N']))<=w)
                    if mask.any():buf[k].append(np.column_stack([x[mask],y[mask],h[mask]]))
        np.savez_compressed(f,sha=sha,**{k:np.vstack(a)for k,a in buf.items()})
    z=np.load(f)
    sha=z['sha'].item()
    if 'sha256'in r:assert sha==r['sha256']
    print(s,len(z.files)-1,flush=True)
    return dict(**r,sha256=sha)
def get(k):
    u=[]
    for b in dt('ee-control-tiles'):
        if k not in b['код'].split():continue
        z=np.load(C/('eetest'+b['файл'][:-4]+'.npz'))
        if k in z:u.append(z[k])
    return np.vstack(u) if u else np.empty((0,3))
if __name__=='__main__':
    a=plan() if '--list'in sys.argv else dt('ee-control-tiles')
    if '--check'in sys.argv:sys.exit()
    with ThreadPoolExecutor(max_workers=2)as e:g=list(e.map(chunk,a))
    out('ee-control-tiles.csv',g)
    print(len(g))
