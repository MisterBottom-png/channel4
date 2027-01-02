"""Проверка итогового комплекта: 25 ID, числа, координаты, статусы, местные ссылки. Запуск: python scripts/final_check.py."""
import csv,json,math,re
from pathlib import Path
from urllib.parse import unquote
from pyproj import Transformer
H=Path(__file__).resolve().parents[1]
rd=lambda p:list(csv.DictReader(open(H/p,encoding='utf-8-sig')))
R=rd('objects.csv');ids=[r['id']for r in R]
want=[f'N{i}'for i in range(1,10)]+[f'L{i}'for i in range(1,10)]+list('ABCDEFG')
assert ids==want and len(set(ids))==25
T=Transformer.from_crs(3301,4326,always_xy=True);J=json.load(open(H/'objects.geojson',encoding='utf-8'))['features']
assert [f['id']for f in J]==want
S={'Установлено','Вероятно','Не установлено','Исключено'};far=0
B={r['id']:r for r in rd('tables/baseline.csv')if r['year']=='2021'};dl=dw=dd=0
for r,f in zip(R,J):
    e,n,lo,la=(float(r[k])for k in('E_LEST97_м','N_LEST97_м','долгота_WGS84','широта_WGS84'))
    assert 640000<e<641500 and 6597000<n<6599000 and f['geometry']['coordinates']==[lo,la] and 26<lo<27 and 59<la<60
    x,y=T.transform(e,n);far=max(far,math.hypot((x-lo)*56600,(y-la)*111400))
    st=[k for k in r if k.startswith('статус_')];assert len(st)==7 and all(r[k]in S for k in st),r['id']
    assert all(f['properties'][k]==r[k]for k in st)
    a,b,d=(float(r[k])for k in('длина_м_2021','ширина_м_2021','глубина_м_2021'));assert 20>a>=b>1 and .3<d<3
    q=B[r['id']];dl=max(dl,abs(a-float(q['length_m'])));dw=max(dw,abs(b-float(q['width_m'])));dd=max(dd,abs(d-float(q['depth_m'])))
    for p in r['записки'].split('; '):assert (H/p).is_file(),p
assert far<.15,far
E=list(csv.reader(open(H/'evidence.csv',encoding='utf-8')));assert {len(x)for x in E}=={12}
codes=[x[0]for x in E[1:]];assert len(codes)==len(set(codes)),[c for c in codes if codes.count(c)>1][:9]
bad=[];cnt=0
for m in H.glob('*.md'):
    for u in re.findall(r'\]\(([^)\s]+)\)',m.read_text(encoding='utf-8')):
        if u.startswith(('http','#','mailto')):continue
        cnt+=1
        if not (m.parent/unquote(u.split('#')[0])).exists():bad.append((m.name,u))
print('25 ID, координаты до',round(far*100,1),'см; статусов',25*7)
print('расхождение двух моделей рельефа, м: длина',round(dl,2),'ширина',round(dw,2),'глубина',round(dd,2))
print('источников',len(codes),'местных ссылок',cnt,'битых',len(bad),*bad[:20],sep=' | ')
assert not bad
