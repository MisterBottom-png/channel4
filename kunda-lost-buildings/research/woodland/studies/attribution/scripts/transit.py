"""Проверка, что вывод не задан расположением прямоугольника. Оптимистичный сдвиг,
поворот и продольное смещение между дном и расстоянием 8.6 м, без знания дорог.
Параметры первой съёмки переносятся на вторую. Строгого теста реального движения здесь нет.
"""
from way import *
def seat(f,low):
    c=centres(f['g'])[2]
    off,a,th=[ar.ravel()[:,None,None] for ar in np.meshgrid(np.arange(-4,5)*.15,np.arange(-4,5)*.3,
                                                     low+np.arange(-30,31,2))]
    p=unit(th);q=unit(th+90.)
    e,n=np.array([[[[val]]]for val in c])+a*p+off*q
    t=np.arange(-8,44)[None,:,None]*.2
    lane=np.array([-.90,-.71,0,.71,.90])[None,None,:]
    u=e+p[0]*t+q[0]*lane;v=n+p[1]*t+q[1]*lane
    d=planefit(f);h=along(f['g'],u,v)
    z=h+u*f['b'][0]+v*f['b'][1]
    wall=h[:,:17,1:4].max((1,2))
    climb=np.abs(z[:,10:,1:4:2]-z[:,:-10,1:4:2]).max((1,2))/2
    cross=np.abs(z[:,:,1]-z[:,:,3]).max(1)/1.42
    score=np.maximum(climb,cross)
    good=(wall<=min(-.10,.4-d))&(e[:,0,0]**2+n[:,0,0]**2<=2.47**2)
    if not good.any():return None
    j=np.where(good,score,1e3).argmin()
    return dict(face=th[j].item()%360,east=e[j].item(),north=n[j].item(),
                count=int(good.sum()),estimated=score[j],bottom=wall[j]+d)
def applymodel(a,k,y,m,source):
    c=loc[k]+[a['east'],a['north']]
    r=dict(id=k,year=y,e_m=c[0],n_m=c[1],face=a['face'])
    allpaths=drive(r,m,{'ETAK':roadsets()['ETAK']})
    for s in allpaths:
        s['pose']='подбор с уклоном'
        if s['side']=='низ' and s['model']!='ближний':
            yield dict(id=k,year=y,source=source,**a)|s
def run():
    rows=[];best0={}
    for y in years:
        fields={sid:smooth(area(sid,y))for sid in 'NS'}
        for k in test:
            m=fields['N' if nside(k)else'S']
            f=model(k,y)
            low=next(float(r['low'])for r in dt('axles-slope')if r['id']==k and int(r['year'])==y)
            a=seat(f,low)
            if a is None:
                rows.append(dict(id=k,year=y,source=y,count=0));continue
            if y==2019:best0[k]=a
            rows.extend(applymodel(a,k,y,m,y))
            if y==2021 and k in best0:rows.extend(applymodel(best0[k],k,y,m,2019))
    out('transit.csv',rows)
if __name__=='__main__':run()
