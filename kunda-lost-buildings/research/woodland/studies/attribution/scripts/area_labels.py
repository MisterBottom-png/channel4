"""После измерения присоединить метки, получить сопоставимые площадки и контроль отбора."""
from area_screen import *
from scipy.optimize import linear_sum_assignment
sites=['N','S']
centers={'N':np.array([640460,6598310]),'S':np.array([640860,6597800])}
def geom(p,q):
    closest=cKDTree(q).query(p)
    return closest
def env(m,p,site):
    # Нормали к сравнимым местным плоскостям, фон и сеть. Разрежение до 1 м.
    p=np.asarray(p)
    tr=m['trend'];dzdy,dzdx=np.gradient(tr,ds)
    i=np.rint((p[:,0]-m['e'][0])/ds).astype(int)
    j=np.rint((p[:,1]-m['n'][0])/ds).astype(int)
    grade=np.hypot(dzdx[j,i],dzdy[j,i]);fall=az(-dzdx[j,i],-dzdy[j,i])
    inland=shapely.contains_xy(loam,*p.T)
    obj=shapely.points(p)
    roi=[g for _,g in ods if g.distance(Point(centers[site]))<350]
    road_d=np.min([shapely.distance(g,obj)for g in roi],axis=0)
    return np.c_[grade,fall,inland,road_d]
def annotate():
    rows=[];maps={};windows=[]
    before=read(C/'matched-blind.csv')
    for s in sites:
        sub=[r for r in before if r['site']==s]
        m=pieces(s,2021)
        p=np.array([xyz(q,'E','N')for q in sub])
        u=env(m,p,s)
        dx0,ii=geom(p,list(allpoints.values()))
        dn,jn=geom(p,list(xy.values()))
        for i,k in enumerate(sub):
            r={nm:float(v)for nm,v in k.items() if nm not in ['site']}
            grade,fall,inside,d0=u[i]
            name=list(allpoints)[ii[i]] if dx0[i]<2.5 else ''
            focus=max(abs(p[i]-centers[s]))
            x=dict(site=s,known=name,dist75=dx0[i],closest=list(xy)[jn[i]],d25=dn[i],
                   focus=focus,LI=bool(inside),slope=grade,downhill=fall,path_m=d0)
            a=lambda name,x=min:x(r[name+'_19'],r[name+'_21'])
            # Признаки повторяемой глубокой формы по обоим годам.
            small=a('length')>=1.6 and a('length',max)<5.5 and a('area')>=2 and a('width')>=1
            L0=a('length')>=5.5 and a('length',max)<=12 and a('width')>=1.1 and a('ratio')>=2
            broad=a('length')>=4 and a('length',max)<=12 and a('width')>=3.3 and a('ratio',max)<2.05
            clear=a('edge',max)==0 and a('near95',max)<.9 and a('fill')>.42
            walled=clear and a('rim')>=.20 and a('rim_share')>=.35
            core=walled and a('depth')>=.50
            mild=clear and a('depth')>=.35 and a('rim')>=.12 and a('rim_share')>=.18
            flag='удлинённая'if L0 else 'малая'if small else 'широкая'if broad else 'иная'
            x.update(form=flag,clear=clear,walled=walled,core=core,mild=mild,L_min5=L0 and core,
                     L_min35=L0 and mild,short=small and mild,short50=small and core,
                     broad=bool(broad and core and a('area')>=12))
            x.update(r);rows.append(x)
        v=np.arange(-124.5,125,1.)
        p0=centers[s]+np.stack(np.meshgrid(v,v),-1).reshape(-1,2)
        q=env(m,p0,s)
        maps[s]=(p0,q)
    rows=sorted(rows,key=lambda a:(a['site'],a['level'],-a['N']))
    out('area-matches.csv',rows)
    # Счёт при равных размерах и при одинаковом распределении склонов и доступности.
    def code(z):
        return np.digitize(z[0],[.005,.01,.015,.022,.03])*10+np.digitize(z[3],[5,10,20,35,55,80])
    stats0=[];over=[]
    tally=lambda q:{name:sum(r[name]for r in q) for name in ['core','L_min5','L_min35','short','short50','broad']}
    area_bin={}
    for s in sites:
        p,m=maps[s]
        mask=(m[:,2]==1)&(m[:,0]<=.03)
        area_bin[s]=np.bincount(code(m[mask].T),minlength=60)
    common=np.minimum(*area_bin.values())
    for i,a in enumerate(common):
        if a:over.append([i,area_bin['N'][i],area_bin['S'][i],a])
    out('area-weights.csv',over,'code N_m2 S_m2 min_m2')
    for h in levels:
        for s in sites:
            sub=[r for r in rows if r['site']==s and r['level']==h]
            for w in [155,125,110]:
                q=[r for r in sub if (r['span'] if w==155 else r['focus'])<=w]
                stats0.append(dict(site=s,level=h,border=w,scheme='без поправки',area_ha=(w*2)**2/1e4,
                                   pairs=len(q),**tally(q)))
            q=[r for r in sub if r['focus']<=125 and r['LI'] and r['slope']<=.03]
            stats0.append(dict(site=s,level=h,border=125,scheme='песок и уклон',area_ha=area_bin[s].sum()/1e4,
                               pairs=len(q),**tally(q)))
            weights=np.divide(common,area_bin[s],out=np.zeros(60),where=area_bin[s]>0)
            ww=[weights[code([r['slope'],0,0,r['path_m']])]for r in q]
            ans={key:sum(w*r[key]for r,w in zip(q,ww))for key in tally(q)}
            stats0.append(dict(site=s,level=h,border=125,scheme='равная площадь по классам',
                               area_ha=common.sum()/1e4,pairs=sum(ww),**ans))
    out('area-tally.csv',stats0)
if __name__=='__main__':annotate()
