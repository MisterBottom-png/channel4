"""G — три радиуса выхода на поле. Только проверка физического уклона местности.
Открытый запад и прямая через восток к дороге. Нет нормативной модели грузовика.
"""
from pit_g import *
import shapely
def road(tag):
    if tag=='ныне':return next(line for row,line in roads()if row['etak_id']==5103576)
    row=next(r for r in dt('tiigi-road')if r['frame']==tag and float(r['start_m'])==-66)
    return LineString([xy['G']+[x,-float(row['south_at_E_m'])-float(row['slope'])*x]for x in [-66,26]])
def path(r0,turn,tag):
    # Прямая на восток как отрицательный контроль. Западные маршруты с продолжением к югу.
    if r0==0:
        q=np.arange(0,51,.1)[:,None]*v
    else:
        t=np.arange(0,1.5709,.016)
        first=np.linspace(0,-turn,111)[:,None]*v
        arc=(-turn-r0*np.sin(t))[:,None]*v+r0*(1-np.cos(t))[:,None]*n
        end=arc[-1]+np.arange(0,65,.1)[:,None]*n
        q=np.vstack((first,arc,end))
    line=LineString(q+xy['G'])
    target=line.intersection(road(tag))
    if target.is_empty:return
    qend=line.project(target)
    d=np.arange(0,qend+.2,.4);d[-1]=qend
    p=shapely.get_coordinates(shapely.line_interpolate_point(line,d))-xy['G']
    tang=np.gradient(p,axis=0);norm=tang[:,::-1]*[1,-1]/np.linalg.norm(tang,axis=1)[:,None]
    return d,p,norm
def routecheck():
    data1=[];data2=[];g=xy['G']
    for y in years:
        a=points(cloud('597640',str(y)+'_madal'),(2,))-np.r_[g,0.]
        a=a[np.max(np.abs(a[:,:2]),axis=1)<85]
        tree=cKDTree(a[:,:2])
        for r0,t0 in [(0,0)]+[(r0,t0)for r0 in [6,10,14]for t0 in [12,16,20]]:
            for tag in ['ныне','214644','141950','141951','227887']:
                vals=path(r0,t0,tag)
                if vals is None:continue
                d,p,norm=vals
                for span in (2.,2.5):
                    lanes=np.linspace(-span/2,span/2,11)
                    xyz=p[:,None,:]+norm[:,None,:]*lanes[None,:,None]
                    z,dist=idw(a,xyz,tree)
                    mean=np.median(z,axis=1)
                    grade=(z[5:]-z[:-5])/(d[5:]-d[:-5])[:,None]
                    grade0=(mean[5:]-mean[:-5])/(d[5:]-d[:-5])
                    cross=(z[:,0]-z[:,-1])/span
                    key=[y,tag,r0,t0,span]
                    for t,mask in [('всё',d>=0),('за_краем',d>=12),('торец',(d>=2)&(d<=11))]:
                        mg=mask[5:]&mask[:-5]
                        data1.append([*key,t,d[-1],*p[-1],mean[-1],abs(grade0[mg]).max(),abs(grade[mg][:,[0,-1]]).max(),
                             np.quantile(abs(grade[mg][:,[0,-1]]),.95),abs(cross[mask]).max(),np.quantile(abs(cross[mask]),.95),np.quantile(dist[mask],.95)])
                    if (r0,t0)in[(0,0),(10,16)]and span==2.5 and tag in ['ныне','141951']:
                        for i,j in enumerate(d):data2.append([*key,j,*p[i],mean[i],z[i,0],z[i,-1],cross[i],np.max(dist[i])])
    out('G-access.csv',data1,'year target radius_m start_m width_m section length east north z_road max_med_grade max_track_grade p95_track_grade max_cross p95_cross p95_spacing')
    out('G-lanes.csv',data2,'year target radius_m start_m width_m s x y zmed edge1 edge2 cross max_near_m')
if __name__=='__main__':routecheck()
