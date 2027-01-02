"""Калька секторов батарей Marko Estland Ost от 17.07.1944, NARA T1022-2626, кадры 620 и 623. Знак KUNDA 7./532 и расстояния до 25 ям.
Пиксели сняты с копий шириной 2255 (кадр 620) и 2243 (кадр 623). Кресты кальки подписаны сеткой 1:100 000, зона 5.
Крестов на кадре мало, поэтому берётся подобие без перекоса. Сдвиг системы 1944 года проверен концом косы в заливе Кунда по ew_50T.
Запуск: python scripts/marko44.py"""
import csv
from pathlib import Path
import numpy as np
from pyproj import Transformer
T=Path(__file__).resolve().parents[1]/'tables'
c={r['id']:np.array([float(r['E_m']),float(r['N_m'])])for r in csv.DictReader(open(T/'index75.csv',encoding='utf-8-sig'))if r['main']=='1'}
k=lambda x,y:(560+x/5,350+y/5) # увеличенный фрагмент кадра 623
frames={
 620:([(615,974),(1137,986),(1924,1008)],[(70,16),(90,16),(120,16)],(707,1448),None),
 623:([(356.7,965),(883,1016),(1346,1024),(1505,1029),(1864.5,1042)],[(60,82),(80,80),(98,80),(104,80),(118,80)],k(778,956),k(590,771))}
spit=np.array([632000+1937*5,6604000-715*5]) # конец той же косы на ew_50T
tr=Transformer.from_crs(28405,3301,always_xy=True)
out=[]
for n,(a,b,bat,sp) in frames.items():
    a=np.array(a,float);b=np.array(b,float)
    if n==620:b[:,1]+=100 # 16 значит 6616 км, 80 и 82 значат 6580 и 6582
    z=a[:,0]-1j*a[:,1];w=b[:,0]+1j*b[:,1]
    A=np.c_[z,np.ones(len(z))];m,_,_,_=np.linalg.lstsq(A,w,rcond=None)
    e=abs(A@m-w)*1000
    f=lambda p:np.array(tr.transform(5400000+1000*(m[0]*(p[0]-1j*p[1])+m[1]).real,6500000+1000*(m[0]*(p[0]-1j*p[1])+m[1]).imag))
    q=f(bat);print(n,'м на пиксель',round(abs(m[0])*1000,1),'остатки крестов, м',e.round(),'знак батареи',q.round())
    ways=[('по крестам',q)]
    if sp:
        d=spit-f(sp);print('сдвиг по косе, м',d.round());ways.append(('со сдвигом по косе',q+d))
    for t,p in ways:
        for i,v in c.items():out.append([n,t,i,round(p[0]),round(p[1]),round(np.linalg.norm(v-p))])
with open(T/'marko44.csv','w',encoding='utf-8',newline='')as h:
    w=csv.writer(h,lineterminator='\n');w.writerow(['кадр','способ','ID','батарея_E','батарея_N','расстояние_м']);w.writerows(out)
for n,t in sorted({(r[0],r[1])for r in out}):
    for g in('N','L','ABCDEF','G'):
        d=[r[5]for r in out if r[0]==n and r[1]==t and r[2][0]in g];print(n,t,g,min(d),max(d))
