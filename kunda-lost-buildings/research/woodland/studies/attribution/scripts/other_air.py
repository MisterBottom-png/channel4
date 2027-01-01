"""Дополнительная проверка индекса Discovera. Широта, долгота взяты из открытого указателя."""
from oj import *
import re,gzip,sys,requests
from pyproj import Geod
url='https://mydiscovera.app/data/nara-store-index-v1.json'
sha='997931f917971a2ac600d80a6e3cea755543af7a69aaa16b57969b0d8000bf5f'
dest=W/'catalog'/'discovera.json.gz'
def run():
    if not dest.exists() and '--download' in sys.argv:
        dest.parent.mkdir(parents=True,exist_ok=True)
        r=requests.get(url,timeout=90);r.raise_for_status()
        with gzip.open(dest,'wb')as f:f.write(r.content)
    b=gzip.open(dest,'rb').read()
    if hashlib.sha256(b).hexdigest()!=sha:print('Другая редакция указателя')
    doc=json.loads(b)
    rows=doc['rows']
    assert len(rows)==doc['count']
    ok=[v for v in rows if v.get('lat') and v.get('lng')]
    live=[v for v in rows if re.search(r'(?i)\b(?:TU)?GX[ /-]*0*(?:18581|1017|958|4129)\b',v['t'])]
    n=len(ok);a=np.array([[v['lng'],v['lat']]for v in ok]).T
    print(doc['generatedAt'],len(rows),n,len(live))
    gg=Geod(ellps='WGS84');res=[]
    for k in names:
        lo,la=toLL.transform(*xy[k])
        ds=gg.inv(np.full(n,lo),np.full(n,la),a[0],a[1])[2]
        i=ds.argmin()
        v=ok[i]
        res.append([k,v['i'],v['t'],v['y'],v['lng'],v['lat'],round(ds[i]/1000,3)])
    out('discovera.csv',res,'id naId title year lon lat km',8)
    print('Ближайшая запись',min(res,key=lambda v:v[-1]))
if __name__=='__main__':run()
