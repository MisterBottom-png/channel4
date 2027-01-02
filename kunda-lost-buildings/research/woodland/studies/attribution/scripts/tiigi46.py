"""Наложение лесных рубежей и фото. Локальные x,y — восток и юг, метры от (640000,6598800).
Проверяем положение относительно участка и подъезд, не определяем, кому принадлежала земля в 1959 г.
"""
from woodland import *
import tones as t
from scipy import ndimage as ndi
from shapely import contains_xy
from shapely.geometry import LineString
# Северо-западная часть A46. Межи с лесом, Вахтрамяэ и Хаукалда, затем поворот у Ану-Яагу.
# Условное замыкание на востоке между 3 и 4. Для проверки G важны только запад и север.
cp=np.array([[805,1073,822.35,1122.8],[933,1033,984.73,1105.35],[1001,1108,1033.65,1167.96],
    [1107,1137,1164.86,1210.08],[1129,1216,1222.63,1281.65],[860,1259,907,1332.39],
    [746,1039,807.6,1123.6],[675,948,726.2,1016.2],[638,866,682.1,932.8]])
ti=next(g for r,g in next(cadas())if r['tunnus']=='90201:001:0037')
lot=Polygon(rel(list(ti.exterior.coords)))
g=rel(xy['G'])
redtop=[[1820,1685],[1963,1604]]
redbase=[[1820,1685],[1910,1695],[1972,1598]]
def opts():
    yield 'нет',np.eye(3)
    for subset in [list(range(9)), [0,1,2,3,4,5], [1,3,5,7,8]]:
        yield 'по_'+'_'.join(map(str,subset)),fit(cp[subset])
    for j in range(len(cp)):yield 'без_'+str(j),fit(np.delete(cp,j,axis=0))
def kktest():
    rows=[];pts=[]
    for name,m in opts():
        r=apply(cp[:,:2],m);res=np.linalg.norm(r-cp[:,2:],axis=1)
        p=Polygon(r[:6])
        for i,row in enumerate(cp):pts.append([name,i,*row,*r[i],res[i]])
        assert p.is_valid
        for k in S+['G']:
            x=rel(xy[k])
            rows.append([k,name,signed(Point(x),p),np.mean(res**2)**.5,np.max(res),np.linalg.norm(m[0,:2]),''])
    out('tiigi-kk-points.csv',pts,'variant i x_map y_map x_now y_now x_fit y_fit residual_m')
    out('tiigi-kk.csv',[r[:-1]for r in rows],'id variant inside_m rms_m max_error_m scale')
    print('G, F kk',np.round([r[2]for r in rows if r[0]=='G'],1),np.round([r[2]for r in rows if r[0]=='F'],1))
def southside(p,a,b):
    v=b-a
    return (p-a)@np.array([-v[1],v[0]])/np.linalg.norm(v)
def edges():
    for y,pp in [(1921,redtop),(1931,g31[-2:])]:
        for opt,m in ensemble(y).items():
            yield str(y),opt,apply(pp,m)
    yield 'kk','по_9',apply(cp[:2,:2],fit(cp))
    yield 'Tiigi','сейчас',cp[:2,2:]
def mask(k,s=2,ratio=.5):
    im,x,y=t.imgrid(k,g,83)
    c=np.median(im[(abs(y)<8)&(abs(x)<10)])
    edge=np.median(im[(abs(y)<8)&(abs(x)>19)&(abs(x)<32)])
    rr=np.hypot(x,y)
    ls,_=ndi.label((ndi.gaussian_filter(im,s/t.pix)>edge+(c-edge)*ratio)&(rr<32))
    lbl=ls.flat[rr.argmin()]
    assert lbl>0
    return x,y,ls==lbl
def overlap():
    rows=[];br=[];area=[]
    for year,opt,ab in edges():
        a,b=ab
        d=southside(g,a,b)
        br.append([year,opt,*a,*b,d,az(*(b-a)*[1,-1]),*[(southside(rel(xy[k]),a,b))for k in ['F','A','D']]])
    out('tiigi-edge.csv',br,'line variant x1 y1 x2 y2 G_south_m az_deg F_south_m A_south_m D_south_m')
    for k in [141950,141951]:
        for s in [1,2,3]:
            for ratio in [.35,.5,.65]:
                x,y,m=mask(k,s,ratio);q=g+np.c_[x[m],y[m]]
                z=next(r for r in dt('spot-contour')if int(r['frame'])==k and float(r['smooth'])==s and float(r['threshold'])==ratio)
                assert abs(float(z['area'])-len(q)*t.pix**2)<1
                for r0 in dt('tiigi-road'):
                    if int(r0['frame'])!=k:continue
                    r=float(r0['slope'])
                    dr=(r*x[m]+float(r0['south_at_E_m'])-y[m])/np.hypot(1,r)
                    area.append([k,s,ratio,r0['start_m'],r0['end_m'],dr.min(),dr.mean(),dr.max()])
                for year,opt,ab in edges():
                    ds=southside(q,*ab)
                    r=np.mean(ds>=0)
                    if year=='Tiigi':assert abs(contains_xy(lot,q[:,0],q[:,1]).mean()-r)<.01
                    # Минимум/максимум при сдвиге контура до 12 м перпендикулярно
                    # продолжению соответствующей стороны, не вероятность.
                    rows.append([k,s,ratio,year,opt,len(q)*t.pix**2,ds.mean(),ds.min(),ds.max(),r,np.mean(ds>=12),np.mean(ds>=-12)])
    out('tiigi-access.csv',area,'frame smooth_m ratio start_m end_m closest_m mean_m farthest_m')
    out('tiigi-spot.csv',rows,'frame smooth_m ratio edge variant area_m2 mean_south_m min_south_m max_south_m frac_south minus12 plus12')
    for row in rows:
        k,s,t0,y,v,*z=row
        if s==2 and t0==.5 and v in ['основа','по_9','сейчас']:print(k,y,v,np.round(z,2))
def roadfoot():
    # Диагональ SW–NE. Трасса с двух сторон от G. Новые локальные привязки не строим.
    # Медианы по параллельным полосам, затем перебор продольного градиента и смещения.
    rows=[]
    for k in [214613,218586,214643,214644,218587,141950,141951,227887,40148,40149,181975]:
        im,x0,y0=t.imgrid(k,g,105,.5)
        for start,end in [(-66,26),(-56,15),(-60,-9),(-36,25)]:
            x=np.arange(start,end,.5)
            slope=np.arange(-.92,-.38,.01)
            ofs=np.arange(7,56,.5)
            grids=slope[:,None,None]*x[None,None,:]+ofs[None,:,None]
            def sample(a,b):
                return ndi.map_coordinates(im,[210+2*b,np.broadcast_to(210+2*a,b.shape)],order=1)
            u=sample(x,grids)
            edges=[sample(x,grids+i)for i in [-6,6]]
            valid=(u>0)&(edges[0]>0)&(edges[1]>0)
            q=np.minimum(u-edges[0],u-edges[1]);q[~valid]=-512
            scores=np.median(q,axis=2)
            v,h=np.unravel_index(scores.argmax(),scores.shape)
            m,b=slope[v],ofs[h]
            val=scores[v,h]
            rows.append([k,start,end,m,b,b/np.sqrt(1+m*m),az(1,-m),val,valid[v,h].mean(),int(h in (0,len(ofs)-1)or v in (0,len(slope)-1))])
    out('tiigi-road.csv',rows,'frame start_m end_m slope south_at_E_m line_distance_m az_deg excess valid_fraction on_limit')
    for k in set(r[0]for r in rows):
        print(k,' '.join('%.0fm/%.0f%s'%(r[5],r[7],'!'if r[9]else'')for r in rows if r[0]==k))
if __name__=='__main__':kktest();roadfoot();overlap()
