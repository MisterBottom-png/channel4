"""Проверка рассказа о сосняке. Положения опор и домов заданы без ям.
Сравниваем ближайший край имения, хутор и расстояние «3 км». Положение лагеря неизвестно.
"""
from wood import *
import math
# Низ KK (637000,6596500) верх 6604100, 2 м. EW 1 пиксель = 10/3 м.
# Координаты в окнах карты 1940 +850,+1180 и 1930-х +1078,+635.
# Альтернатива прямому чтению координат кадастра — местная поправка по топографической.
def kk(p):return np.array([637000,6604100])+(np.asarray(p)+[850,1180])*[2,-2]
def ew(p):return np.array([635000,6604000])+(np.asarray(p)+[1078,635])*[10/3,-10/3]
def ewpx(p):return (np.asarray(p)-[635000,6604000])*[.3,-.3]
anchors=np.array([
 [505,326,341,255],  # мост
 [528,384,354,293],  # развилка
 [469,423,314,321],  # поворот дороги к югу
 [360,48,243,92],    # угол дороги на северо-западе
 [217,747,175,524],  # строения Кильми
 [401,460,275,341],  # излучина южнее моста
 [270,446,201,333],  # излучина западнее
 [268,602,202,427],  # излучина юго-западная
 [669,57,446,96],    # мыс у устья
 [811,398,548,337],  # поворот берега на юго-востоке
 [448,399,313,311],  # независимая проверка на дворе
])
# Границы 1926 на kl125851hi.jpg (3350×4536), окно (1190,1760) шириной 1938,
# уменьшенное до 790. По обе стороны на отдельном плане 1934 видны границы.
plan26=np.array([[449,492,505,326],[461,550,528,384],[396,594,469,423],[303,315,382,146],
 [307,758,404,579],[494,745,574,562],[147,535,246,271],[80,617,185,440],
 [10,611,121,440],[575,224,619,105],[554,684,638,503],[352,553,442,399]])
# Только восточная, южная и юго-восточная кромки прибрежного участка, без замыкающей линии.
kkedge=[[404,579],[575,561],[638,503],[710,561],[816,398],[765,312],[750,208],[684,155],[660,106],[677,53]]
pedge=[[307,758],[493,745],[554,684],[635,751],[776,628],[698,524],[683,412],[676,348],[601,293],[625,228]]
support=[0,3,4,5,7,9]
support26=[0,3,4,5,7,9]
def models(cp,sel,src):
    h=[];rows=[]
    for ix in [sel,list(range(len(cp)))] + [[j for j in sel if j!=z]for z in sel]:
        m=fit(cp[ix]);h.append(m)
        if len(h)>1:continue
        miss=apply(cp[:,:2],m)-cp[:,2:]
        for j,(row,d) in enumerate(zip(cp,miss)):
            er=d if j not in sel else apply(row[:2],fit(cp[[q for q in sel if q!=j]]))-row[2:]
            rows.append([src,j,int(j in sel),*row,*d,np.linalg.norm(d),np.linalg.norm(er)])
    return h,rows
s=anchors.astype(float)
s[:,2:]=rel(ew(s[:,2:]))
v26=plan26.astype(float)
v26[:,2:]=rel(kk(v26[:,2:]))
mk,rowsk=models(s,support,'kk_EW');mp,rows26=models(v26,support26,'Esko_kk')
def tomap(p,m):
    return abs0(apply(np.array(p),m))
def esko(m=mk[0],r=mp[0]):
    k=(tomap(pedge,r)-[637000,6604100])*[.5,-.5]-[850,1180]
    return tomap(k,m)
def refs(m=mk[0]):
    return (tomap([448,399],m),tomap([228,746],m))
# Положение подписи не принимается за центр леса.
letter=[[982,840],[1635,840]]
# Западный перекрёсток у застроенной части, западная развилка у школы и площадь развилки под надписью KUNDA.
origin=ew(np.array([[2264,1540],[2376,1596],[2489,1572]])-[1078,635])
def make():
    out('kilmi-fit.csv',rowsk+rows26,'source number support x_px y_px u_m v_m errE_m errS_m err_m loo_m')
    shores={r['id']:float(r['shore_m'])for r in dt('may-sites')}
    a=[];c=[]
    # Граница в двух листах и её чувствительность к выбору опор.
    opts=[kk(kkedge)]+[tomap(kkedge,m) for m in mk]+[esko(m,r)for m in mk for r in mp]
    for j,w in enumerate(opts):
        for i,p in enumerate(w):c.append([j,i,*p])
    for k in names:
        p=Point(xy[k])
        ds=[p.distance(LineString(w)) for w in opts]
        a.append([k,*[p.distance(Point(q))for q in refs()],p.distance(LineString(tomap(letter,hs[1858]))),shores[k],ds[0],ds[1],ds[1+len(mk)],min(ds),max(ds),*[p.distance(Point(o))for o in origin]])
    out('kilmi-limits.csv',c,'variant vertex E_m N_m')
    out('kilmi.csv',a,'id yard_m kilmi_farm_m label_only_m shore_EW_m cadastral_edge_m edge_corrected_m Esko_edge_m edge_min_m edge_max_m west_m school_m junction_m')
if __name__=='__main__':make()
