"""Кварталы, лесной край и дороги. Графика с погрешностями, без юридической реконструкции прав.
Цифровка по внешнему контуру окрашенного леса и номерным точкам, без сдвига по провалам.
"""
from wood import *
# За пределами фрагментов границы искусственно замкнуты, не использовать для площадей.
corn21=[[1136,1302],[1131,1000],[1133,675]]
g21=[[1430,1346],[1540,1450],[1690,1610],[1782,1681],[1820,1685],[1910,1695],[1972,1598]]
g31=[[1419,1842],[1511,2017],[1566,2117],[1656,2235],[1690,2254],[1867,2217]]
g40=[[529,681],[587,823],[638,866],[675,948],[746,1039],[805,1073],[933,1033]]
b76=[[1330,1130],[1259,1325],[1153,1645]]
# Двойная сплошная линия, парные штрихи, слабый штрих. Значение сигнатуры
# не переносится между авторами карт, слабые варианты проверяются отдельно.
routes={
1858:{'north':[[1719,1342],[1758,1556],[1861,2046]],'weak':[[1525,1746],[1615,1849],[1726,1965],[1823,2052]],
      'main':[[1485,1965],[1587,2011],[1861,2046],[1906,2144],[2314,2437]],
      'south':[[1861,2046],[1906,2144],[2016,2404],[2193,2765]]},
1921:{'north':[[1058,783],[1217,972],[1430,1220],[1474,1261]],'track':[[790,1066],[1005,1118],[1224,1171],[1431,1224]],
      'main':[[773,1065],[1136,1302],[1178,1320],[1474,1261],[1972,1309]],
      'south':[[1427,1214],[1630,1375],[1972,1598],[2155,1726]]},
1931:{'north':[[1275,1154],[1381,1440],[1459,1647],[1490,1723]],
      'track':[[831,1237],[1035,1386],[1219,1511],[1311,1574],[1459,1647]],
      'main':[[1106,1633],[1355,1674],[1469,1729],[1965,1923]],
      'south':[[1459,1647],[1684,1972],[1867,2217],[1940,2313]]},
'ew':{'north':[[428,62],[526,288],[614,517],[668,662]],
      'track':[[190,294],[302,372],[465,491],[650,619]],
      'main':[[218,583],[400,617],[689,671],[1090,845]],
      'south':[[712,701],[789,824],[930,1034],[1077,1227]]},
'kk':{'north':[[406,98],[503,283],[567,459],[624,618]],
      'track':[[175,280],[320,403],[424,472],[598,565]],
      'main':[[224,540],[369,580],[513,603],[672,646],[967,785]],
      'south':[[632,640],[798,859],[933,1033],[1060,1198]],
      'tiigi':[[716,1182],[811,1111],[933,1033]]},
'1948':{'north':[[484,115],[571,343],[660,628]],
        'main':[[266,600],[420,623],[660,681],[1060,860]],
        'south':[[650,674],[768,833],[932,1053],[1054,1216]],
        'tiigi':[[767,1222],[835,1130],[933,1052]]}
}
def projected(y,pp,m=None):return abs0(apply(pp,hs[y] if m is None else m))if y in hs else abs0(pp)
def lines(y,m=None):return {k:LineString(projected(y,pp,m))for k,pp in routes[y].items()}
def ensemble(y):
    d={'основа':hs[y]}
    for i in use[y]:d['без_'+str(i)]=reg(y,i)
    if y!=1858:d['все']=reg(y,more=True)
    return d
def feature(y,kind,pp,m=None):return kind(projected(y,pp,m))
def signed(p,g):
    return p.distance(g.boundary)*(1 if g.covers(p)else -1)
def borders(y,m=None):
    if y==1921:
        return {'71':feature(y,Polygon,g21+[[1972,1309],[1474,1261],[1370,1325]],m),
                '76':feature(y,Polygon,corn21+[[568,670],[846,1130]],m),
                '72':feature(y,Polygon,[[1132,1050],[1383,1050],[1381,1244],[1136,1302]],m),
                '75':feature(y,Polygon,[[1132,1050],[1383,1050],[1383,541],[1136,541]],m)}
    if y==1931:
        return {'79':feature(y,Polygon,g31+[[1965,1923],[1469,1729],[1380,1794]],m),
                '76':feature(y,Polygon,b76+[[837,1232],[675,902],[875,561],[1480,734]],m),
                '77':feature(y,Polygon,b76+[[1469,1729],[1652,1308],[1450,900]],m)}
    if y=='kk':
        return {'79':feature(y,Polygon,g40+[[1001,793],[635,636],[505,594]],m),
                '76':feature(y,Polygon,[[480,171],[380,374],[320,537],[207,374],[66,196],[60,-70],[590,-50]],m),
                '77':feature(y,Polygon,[[480,171],[380,374],[320,537],[344,564],[460,577],[678,633],[770,293],[510,0]],m)}
def where(y,q,m=None):
    p=Point(q);d=borders(y,m)
    return max(((k,signed(p,g))for k,g in d.items()),key=lambda z:z[1])
def cadas():
    for src0 in ['fgky_kehtiv','fgeraldis','fgteatis','fgteatis_arhiiv','fgdataeraldis_element']:
        data=getj(W/'catalog'/src0)
        assert len(data['features'])==data['numberMatched']
        yield [(r['properties'],shape(r['geometry'])if r['geometry'] else None)for r in data['features']]
def plots():
    ky,forest,now,old,parts=cadas()
    def at(pl,p):
        ix=[(m,g)for m,g in pl if g.covers(p)]
        assert len(ix)==1
        return ix[0]
    rows=[]
    for k in names:
        e,n=xy[k];p=Point(e,n)
        a,g=at(ky,p);b,h=at(forest,p);els=[z for z,_ in parts if z['eraldis_id']==b['id']]
        trees=' '.join('%s.%s.%s.%s.%s'%(z['rinne_kood'],z['puuliik_kood'],z['sunniaasta'],z['osakaal'],z['paritolu'])for z in els)
        act=[]
        for items in (now,old):
            z,f=min(items,key=lambda q:q[1].distance(p));act.extend([f.distance(p),z['teatise_nr'],z['too_kood'],z['otsus'],z['otsus_kinnitatud_kp'][:10]])
        row=[k,a['tunnus'],a['l_aadress'],p.distance(g.boundary),b['id'],b['kvartali_nr'],b['eraldise_nr'],p.distance(h.boundary),b['invent_kp'][:10],b['omandivorm_kood'],b['kasvukoht_kood'],b['kuivendatud'],trees,*act]
        rows.append(row)
    out('parcels.csv',rows,'id parcel name edge_m forest_id block stand stand_edge_m inventory owner_code site_code drained trees near_current_m current_ref job decision day near_old_m old_ref old_job old_decision old_day')
def history():
    rows=[]; edges=[]; paths=[]; points=[]
    for y in routes:
        for route,v0 in routes[y].items():
            for i,(p,z)in enumerate(zip(v0,projected(y,v0))):
                points.append([y,route,i,*p,*z])
        for variant,m in (ensemble(y).items()if y in hs else [('основа',None)]):
            gg=lines(y,m)
            for k,q in xy.items():
                p=Point(q)
                if y in [1921,1931,'kk']:
                    z,r=where(y,q,m)
                    if y==1921 and k=='G' and r>=0:z='клин'
                    if k[0]in 'NL':
                        bd=feature(y,LineString,{1921:corn21,1931:b76,'kk':[[480,171],[380,374],[320,537]]}[y],m)
                    else:
                        bd=feature(y,LineString,{1921:g21,1931:g31,'kk':g40}[y],m)
                    edges.append([k,y,variant,z if r>=0 else 'вне',r,p.distance(bd)])
                for typ,j in gg.items():
                    foot=np.array(j.interpolate(j.project(p)).coords[0]);f=foot-q
                    paths.append([k,y,variant,typ,j.distance(p),az(*f),*foot])
    out('wood-routes.csv',points,'layer route vertex x_px y_px E_m N_m')
    out('wood-paths.csv',paths,'id layer variant route distance_m direction_deg E_on_m N_on_m')
    out('wood-zones.csv',edges,'id layer variant block clearance_m to_line_m')
    for y in [1921,1931,'kk']:
        print(y,' '.join('%s:%s/%d'%(k,z,round(r))for k,yy,v,z,r,d in edges if y==yy and v=='основа'))
    for y in routes:
        print(y,' '.join('%s=%d'%(k,round(r))for k,yy,v,z,r,*_ in paths if yy==y and v=='основа' and ((k in ('N1','N3','N6','L2','L4','L9')and z in ('weak','track')) or (k in S+['G']and z=='south'))))
if __name__=='__main__':history();plots()
