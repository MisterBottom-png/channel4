"""Какие именно дороги ближе всего. По уже полученным контурам, без новой подгонки."""
from woodland import *
from cross31 import comb
from oj import roads,road_at,diff,dt

def tabulate():
    now=roads()
    selja=[(a,b)for a,b in now if a.get('tee')==17172]
    low={r['id']:float(r['low'])for r in dt('aim-layers')if r['layer']=='ETAK'and r['kind']=='дорога'}
    formed={r['id']:r for r in dt('bench-measure')if r['проба']=='осн'}
    rows=[]
    for k in names:
        z=xy[k];p=Point(z); a=low.get(k)
        nu,_,dist,az0,_=road_at(z,now)
        r,_,distance,az1,_=road_at(z,selja)
        u=formed[k+"_2021"]
        row=dict(id=k,group=group(k),closest=nu['etak_id'],road=nu['nimetus']or 'без названия',
                 distance_m=dist,low_deg=a if a is not None else '',nearest_error=diff(a,az0) if a is not None else '',
                 selja_m=distance,selja_az=az1,selja_error=diff(a,az1)if a is not None else '',
                 from_plane_m3=u['выемка'],above_plane_m3=u['насыпь'])
        for y in [1858,1921,1931,'ew','1948']:
            g=lines(y)['main'];f=g.project(p)
            row['az_'+str(y)]=az(*(np.asarray(g.interpolate(f).coords[0])-z))
            row['m_'+str(y)]=g.distance(p)
            row['end_'+str(y)]=f==0 or abs(f-g.length)<1e-4
        gap=min((g.distance(p),name)for name,g in comb())
        row['dist31_m'],row['road31']=gap
        rows.append(row)
    out('roadwork.csv',rows)
    from itertools import permutations
    test=[]
    for group0 in ['N','L','A–F']:
        small=[r for r in rows if r['group']==group0]
        lo=[r['low_deg']for r in small];perm=np.array(list(permutations(lo)))
        for layer in ['selja_az','az_1858','az_1921','az_1931','az_ew','az_1948']:
            goal=np.array([r[layer]for r in small])
            degrees=np.abs((perm-goal+180)%360-180)
            mae=degrees.mean(axis=1)
            c=np.cos(np.deg2rad(degrees)).mean(axis=1)
            test.append([group0,layer,len(small),np.mean(goal),np.ptp(goal),np.median(degrees[0]),mae[0],np.mean(mae),np.sum(mae<=mae[0]+1e-8),c[0],np.sum(c>=c[0]-1e-8),len(mae)])
    out('roadwork-test.csv',test,'group layer n mean_deg span_deg median_error mae mae_perm n_mae cos n_cos total')
if __name__=='__main__':tabulate()
