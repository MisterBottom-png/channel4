"""Август 1941 года. Расстояния между местами из донесений Marbef. D. 1759 g и отчёта 20.08.1941 и 25 ямами.
Точки прочитаны на ведомственном слое ew_50T (5 м на пиксель, левый верхний угол E 632000, N 6604000) и, где указано, ew_25T.
Ошибка чтения условного знака до 20 м, ошибка старой карты десятки метров. Запуск: python scripts/selja41.py"""
import csv
from pathlib import Path
import numpy as np
from shapely.geometry import LineString,Point
T=Path(__file__).resolve().parents[1]/'tables'
c={r['id']:np.array([float(r['E_m']),float(r['N_m'])])for r in csv.DictReader(open(T/'index75.csv',encoding='utf-8-sig'))if r['main']=='1'}
assert len(c)==25
p=lambda x,y:np.array([632000+5*x,6604000-5*y],float)
# дорога Селья — Карепа с юга на север, ew_50T
road=LineString([p(*q)for q in [(878,1285),(855,1180),(838,1100),(836,990),(838,860),(905,805),(950,765),(985,715),(1000,672),(1025,640),(1090,600),(1150,555),(1185,510),(1183,455),(1150,405),(1100,375),(1000,352),(940,335),(905,312),(880,300),(862,270),(845,215),(815,155)]])
spots={
 'Тидрику, двор деревни (ew_50T)':p(858,803),
 'Таммику, хутор (ew_25T)':np.array([633000+1768*2.5,6603500-897*2.5]),
 'Карепа, хутор у моря':p(1085,190),
 'Карепа, надпись селения':p(955,220),
 'Оя, поворот дороги к Карепа':p(880,300),
 'Мюллая, мост восточнее Карепа':p(1100,375),
 'Развалины Тоолсе (ew_50T)':p(1535,355),
 'ESAP LV-0220, метка батареи':np.array([637920.96,6601690.71])}
g={'N':[k for k in c if k[0]=='N'],'L':[k for k in c if k[0]=='L'],'A–F':list('ABCDEF'),'G':['G']}
rows=[]
def add(name,q):
    r=[name,round(q[0]),round(q[1])]
    for k in g.values():
        d=[np.linalg.norm(c[i]-q)for i in k];r+=[round(min(d)),round(max(d))]
    rows.append(r)
for k,q in spots.items():add(k,q)
# вся дорога севернее Тидрику и Таммику: наименьшее расстояние до каждой группы
bat=Point(spots['ESAP LV-0220, метка батареи'])
s=lambda q:road.project(Point(q))
for a in ('Тидрику, двор деревни (ew_50T)','Таммику, хутор (ew_25T)'):
    seg=[road.interpolate(t)for t in np.arange(s(spots[a]),road.length,10)]
    r=['Любая точка дороги севернее, '+a.split(',')[0],'','']
    for k in g.values():
        d=[Point(c[i]).distance(q)for i in k for q in seg];r+=[round(min(d)),round(max(d))]
    rows.append(r)
# где лежат 700 м к востоку, по дороге
for a in ('Оя, поворот дороги к Карепа','Мюллая, мост восточнее Карепа','Карепа, надпись селения'):
    q=road.interpolate(s(spots[a])-700);add('700 м по дороге от: '+a,np.array(q.coords[0]))
    print(a,'до LV-0220 по прямой',round(Point(spots[a]).distance(bat)),'по дороге',round(s(spots[a])-s(bat.coords[0])),'м; метка от дороги',round(road.distance(bat)))
print('Карепа, хутор у моря, до LV-0220 по прямой',round(Point(spots['Карепа, хутор у моря']).distance(bat)))
with open(T/'selja41.csv','w',encoding='utf-8',newline='')as f:
    w=csv.writer(f,lineterminator='\n');w.writerow('место E N N_мин N_макс L_мин L_макс A–F_мин A–F_макс G_мин G_макс'.split());w.writerows(rows)
for r in rows:print(r)
