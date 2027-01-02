"""F и A–E. Минимальный шаг, связывающий объекты, и различия формы при разных шкалах."""
from triad import *
from scipy.sparse.csgraph import minimum_spanning_tree,shortest_path
from scipy.cluster.hierarchy import linkage,fcluster
from scipy.spatial.distance import squareform
import itertools
other=['T51','T66','T67','T68']
A5=S[:5]
def spacing():
    mt=[];tab=[];branches=[]
    for coll in ['A–F','юг','57','core','mild','clear','75+','N']:
        if coll=='A–F':m={k:xy[k]for k in S}
        elif coll=='юг':m={k:allpoints[k]for k in S+other+['G']}
        elif coll=='N':m={k:xy[k]for k in N}
        else:
            m={k:p for k,p in dict(collections())[coll].items()if np.linalg.norm(p-xy['F'])<305}
            m.update({k:xy[k]for k in S})
        ids=list(m);a=np.array(list(m.values()))
        d=cdist(a,a)
        p=minimum_spanning_tree(d).toarray()
        for i,j in zip(*p.nonzero()):
            mt.append([coll,len(m),ids[i],ids[j],p[i,j]])
        # минимальная максимальная длина звена. Храним ссылки на ступени пути.
        d0=d.copy();prev=np.tile(np.arange(len(m)),(len(m),1))
        for k in range(len(m)):
            cost=np.maximum(d0[:,k,None],d0[k,None,:])
            sel=d0>cost
            prev[sel]=np.broadcast_to(prev[:,k,None],prev.shape)[sel]
            d0[sel]=cost[sel]
        test=([('N1',N[1:])] if coll=='N'else [('F',A5),('T68',A5),('F',['T68']),('F',['G']),('E',A5[:4]),('T66',A5),('T67',A5),('T51',A5)])
        for k,g in test:
            if k not in m or not set(g).issubset(m):continue
            i=ids.index(k)
            rr=[ids.index(z)for z in g]
            near=rr[np.argmin(d[i,rr])]
            end=rr[np.argmin(d0[i,rr])]
            step=d0[i,end];v=i
            tr=[k]
            for _ in range(len(m)):
                if v==end:break
                v=prev[v,end];tr.append(ids[v])
            assert v==end
            tab.append(dict(set=coll,n=len(ids),id=k,target=' '.join(g),nearest=ids[near],dist=d[i,near],step=step,through=' '.join(tr),
                 connect=d0[np.ix_(rr,rr)].max(),connect_with=d0[np.ix_(rr+[i],rr+[i])].max(),size=sum(d0[i]<=step)))
        if coll in ['A–F','юг','57','N','mild','core']:
            for method in ('single','average','complete','ward'):
                tree=linkage(a,method)
                for count in (2,3,4):
                    c=fcluster(tree,t=count,criterion='maxclust')
                    for i,k in enumerate(ids):
                        branches.append([coll,method,count,k,c[i]])
    out('family-spacing.csv',tab)
    out('family-tree.csv',mt,'sample count x y dist')
    out('family-clusters.csv',branches,'sample criterion n id cluster')
def compare():
    tab=dt('ground-all')
    pa=['year','ring','smooth_m','plane_offset_m']
    pars=list(dict.fromkeys([tuple(r[k]for k in pa)for r in tab]))
    props=[];scores=[];sensitivity=[]
    modes=['длина ширина глубина','дно и объём','размер с валом','только отношения','размер и стенка','дно и стенка']
    names0=N+A5+['F']+other+L+['G']
    for par in pars:
        cells={r['id']:r for r in tab if tuple(r[k]for k in pa)==par}
        baseinfo=dict(zip(pa,par))
        x=lambda k:np.array([float(cells[a][k])for a in names0])
        le=x('length');w=x('width');de=x('depth');ar=x('area');vol=x('volume_cut');bank=x('bank3')
        flat=x('flat20');wall=x('wall_deg');flo=x('floor')
        # Параметры на разных шкалах, размеры и безразмерные отношения не смешиваются.
        for i,k in enumerate(names0):
            props.append(dict(**baseinfo,id=k,length=le[i],width=w[i],depth=de[i],volume=vol[i],floor=flo[i],
                flat20=flat[i],bank3=bank[i],wall=wall[i],bank_cut=bank[i]/vol[i],
                shape=ar[i]/(le[i]*w[i]),bowl=vol[i]/(ar[i]*de[i]),ratio=le[i]/w[i],rel_floor=flo[i]/ar[i]))
        for label,things in zip(modes,[(le,w,de),(flo,x('bottomL'),x('bottomW'),vol),(ar,de,bank),
                                     (le/w,ar/(le*w),flo/ar,vol/(ar*de),bank/vol),
                                     (ar,de,wall),(flo,wall,flat)]):
            for method in ['размах','доли']:
                u=np.column_stack(things)
                if method=='размах':
                    u=u/(np.percentile(u[:len(N+A5)],75,axis=0)-np.percentile(u[:len(N+A5)],25,axis=0))
                else:u=np.log(np.maximum(.1,u))
                n0=names0.index('F')
                for target in ['F']+other+['G']:
                    k0=names0.index(target)
                    d=cdist([u[k0]],u[:n0])[0]
                    j=d.argmin()
                    item=dict(**baseinfo,measure=label,scale=method,id=target,nearest=names0[j],
                         closest=d.min(),medN=np.median(d[:9]),medAE=np.median(d[9:]),
                         centerN=np.linalg.norm(u[k0]-np.median(u[:9],axis=0)),
                         centerAE=np.linalg.norm(u[k0]-np.median(u[9:n0],axis=0)))
                    for key in ['center','med']:
                        item[key]='N' if item[key+'N']<item[key+'AE']else 'A–E'
                    scores.append(item)
        for k,z in zip(['length','width','depth','area','floor','flat20','volume','bank3','wall'],
                   (le,w,de,ar,flo,flat,vol,bank,wall)):
            i=names0.index('F')
            sensitivity.append(dict(**baseinfo,param=k,F=z[i],minN=min(z[:9]),maxN=max(z[:9]),minAE=min(z[9:i]),
                maxAE=max(z[9:i]),inN=z[i]>=min(z[:9]) and z[i]<=max(z[:9]),inAE=z[i]>=min(z[9:i])and z[i]<=max(z[9:i])))
    out('family-shapes.csv',props)
    out('family-near.csv',scores)
    out('family-ranges.csv',sensitivity)
if __name__=='__main__':spacing();compare()
