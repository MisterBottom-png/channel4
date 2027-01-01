"""Внешний ориентир к югу от N+L и проверка каталога без фильтра по месту."""
from tones import *
import requests
from urllib.parse import urlencode
def catalogue():
    d=W/'fot';d.mkdir(exist_ok=True)
    def search(y,num='',leaf=''):
        url='https://fotoladu.maaruum.ee/otsing_arhiiv.php?'+urlencode(dict(foto_nr=num,aasta=y,kaardileht=leaf,lennu_nr='',foto_tyyp='',allikas='',sailiku_nr='',w=1400,h=900,start=0,lkcount=1))
        p=d/(f'exp{y}_{num}'if num else f'c{y}_{leaf}')
        if not p.exists():
            r=requests.get(url,timeout=60);r.raise_for_status()
            p.write_bytes(r.content)
        return p.read_text(),url
    queries=[];ids0=[]
    for year in (1941,1944,1951):
        for leaf in ('','O3517','O3518'):
            page,url=search(year,leaf=leaf)
            m=re.search(r'Leitud fotosid: ([\d ]+)',page)
            queries.append([year,leaf or 'вся страна',m.group(1).replace(' ','') if m else 'ошибка',url])
    for k,num in zip(order,[8147,8146,8177,8178,8179,2419,2420,632,492,493,1109,1110,1111,494,26]):
        page,url=search(info(k),num)
        rows=[s.replace("'","").split(',')for s in re.findall(r'kuvapiltfuncarhiiv\((.+?)\)',page)]
        row=next(a for a in rows if a[0]==str(k))
        p=np.array(toEN.transform(float(row[3]),float(row[2])))
        src=next(s for s in supplied if int(s['item'])==k)
        ids0.append([k,*row[1:4],row[9],row[12],np.linalg.norm(p-xy['G'])/1000,src['sha256'],src['url'],url])
    out('fotoladu.csv',queries,'year map count url')
    out('photo-files.csv',ids0,'frame year cat_lat cat_lon name map from_G_km sha256 source card')
def roadway():
    # Север. Достаточно ровный участок дороги у южной опушки. Ищем светлую полосу без подгонки снимков.
    seg=[es(np.array(line.coords))for a,line in roads()if a['etak_id']in (5063422,5063421,5063420,5063419)]
    s=np.unique(np.vstack(seg),axis=0)
    x=np.arange(330,670,.5)
    y=np.interp(x,s[:,0],s[:,1])
    offsets=np.arange(-40,40.5,.5)
    p=np.c_[x,y][:,None,:]+offsets[None,:,None]*np.array([0,1])
    rows=[]
    for k in order:
        cov,sup=masks(k,mat(k,'H'),pos[:18])
        if sum(cov&sup)<9:continue
        v=cv.imread(str(folder/f'm{k}.png'),0)
        q=(proj(np.linalg.inv(mat(k)),p.reshape(-1,2))-box0[:2])/pix
        strip=ndi.map_coordinates(v.astype('f'),q[:,::-1].T,order=1).reshape(p.shape[:2])
        for a,b in [(330,670),(330,420),(420,500),(500,590),(590,670)]:
            v0=strip[(x>=a)&(x<b)]
            curve=ndi.gaussian_filter1d(np.median(v0,axis=0),3)
            peak=np.argmax(curve)
            h=curve[peak]-np.median(curve)
            th=curve[peak]-h/2
            jj=offsets[curve>th]
            rows.append([k,a,b,offsets[peak],h,np.ptp(jj) if len(jj) else '',np.mean(v0<5)])
    out('photo-road.csv',rows,'frame from_x to_x south_m excess span_m dark_fraction')
if __name__=='__main__':catalogue();roadway()
