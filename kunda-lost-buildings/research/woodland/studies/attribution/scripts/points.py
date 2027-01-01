"""Классы и даты по исходным LAZ, с извлечением только необходимых окон. Maa- ja Ruumiamet, Эстония."""
from oj import *
import sys, datetime as d, laspy, requests
las=W/'laz'
las.mkdir(exist_ok=True,parents=True)
clusters=('597640','598640')
dates='2009_tava 2012_tava 2012_mets 2013_tava 2014_madal 2016_mets 2018_tava 2019_madal 2020_mets 2021_madal 2022_tava 2024_mets'.split()
endpoint='https://geoportaal.maaruum.ee/index.php?lang_id=1&plugin_act=otsing&kaardiruut={}&andmetyyp=lidar_laz_tava&dl=1&f={}&page_id=614'
def UTC(t,enc):
    if not(enc&1):return ''
    # С 2017 года в рассматриваемых съёмках GPS опережает UTC на 18 с.
    return (d.datetime(1980,1,6,tzinfo=d.timezone.utc)+d.timedelta(seconds=1e9+float(t)-18)).isoformat(timespec='seconds')
def fetch(url,file):
    with requests.get(url,stream=True,timeout=140)as res:
        res.raise_for_status()
        part=file.with_suffix('.tmp')
        with part.open('wb') as f:
            for b in res.iter_content(2**19):f.write(b)
        if part.open('rb').read(4)!=b'LASF':raise ValueError(url)
        part.rename(file)
def run(sheet,stamp):
    src=las/(sheet+'_'+stamp+'.laz')
    url=endpoint.format(sheet,src.name)
    if not src.is_file():fetch(url,src)
    sign=digest(src)
    raw=C/(src.stem+'.npz')
    target=names[:18] if sheet=='598640'else names[18:]
    x0,y0=np.array([xy[k]for k in target]).mean(axis=0).round(-1)
    if not raw.exists()or str(np.load(raw)['sign'])!=sign:
        pts=defaultdict(list)
        with laspy.open(src,laz_backend=laspy.LazBackend.Lazrs)as r:
            h=r.header
            for chunk in r.chunk_iterator(600000):
                x=np.array(chunk.x)-x0;y=np.array(chunk.y)-y0
                cl=np.asarray(chunk.classification)
                # Окна включают дорожный подход. Прочие классы оставлены для проверки A и лесного покрова.
                near=(abs(x)<239)&(abs(y)<225)
                ag=(abs(x+x0-xy['A'][0])<35)&(abs(y+y0-xy['A'][1])<35)
                keep=near&((cl==2)|(cl==8)|ag|(h.point_count<1e7))
                s=chunk[keep]
                for k,v in dict(x=x[keep].astype('f'),y=y[keep].astype('f'),z=np.asarray(s.z).astype('f'),
                                c=np.array(s.classification),t=np.asarray(s.gps_time),p=np.asarray(s.point_source_id),
                                rn=np.array(s.return_number),nr=np.array(s.number_of_returns)).items():
                    pts[k].append(v)
        np.savez(raw,**{k:np.concatenate(v) for k,v in pts.items()},x0=x0,y0=y0,sign=sign,enc=h.global_encoding.value,hcount=h.point_count)
    g=np.load(raw)
    c=g['c'];m=np.isin(c,[2,8]);t=g['t'][m];p=g['p'][m]
    print(src.name,len(t),UTC(t.min(),int(g['enc'])),flush=True)
    return dict(лист=sheet,серия=stamp,файл=src.name,байт=src.stat().st_size,sha256=sign,
        все_точки_листа=int(g['hcount']),окно_E=x0,окно_N=y0,класс_2=int((c==2).sum()),класс_8=int((c==8).sum()),
        кодировка=int(g['enc']),мин_GPS=float(t.min()),макс_GPS=float(t.max()),мин_UTC=UTC(t.min(),int(g['enc'])),макс_UTC=UTC(t.max(),int(g['enc'])),
        ID_источника=' '.join(map(str,np.unique(p))),ссылка=url)
def cloud(s,stamp):
    return dict(np.load(C/f'{s}_{stamp}.npz'))
def points(z,classes=(2,8)):
    m=np.isin(z['c'],classes)if classes else np.ones(len(z['x']),bool)
    return np.column_stack((z['x'][m].astype(float)+float(z['x0']),z['y'][m].astype(float)+float(z['y0']),z['z'][m]))
if __name__=='__main__':
    items=[]
    for stamp in dates:
        for s in clusters: items.append(run(s,stamp))
    out('source-laz.csv',items,nd=7)
