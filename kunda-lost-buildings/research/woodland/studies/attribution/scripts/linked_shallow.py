"""Выдерживают ли отбор близкие к ямам следы, появляющиеся при пороге всего десять сантиметров?"""
from linked_check import *
from scipy.spatial.distance import cdist
def probes():
    cat=[];logs=[];cells=[];table=[]
    for k in ('N','Ю'):
        pid=list(centers(k));pt=np.array(list(centers(k).values()))
        z=cropped(k,2021)
        cn=np.array(locations[k])
        a,lab=longmask(k,z,.10,away=10)
        yn=cropped(k,2019)
        ta,id19=longmask(k,yn,.10,away=10)
        test19=np.isin(id19,[v['pix']for v in ta if v['span']>=20])
        records={}
        for r in a:
            if r['span']<20:continue
            mask=lab==r['pix']
            ii,jj=mask.nonzero()
            v=np.c_[c0[jj],c0[ii]]+cn
            rr=cdist(pt,v).min(1)
            u,s,e=np.linalg.svd(v-v.mean(0),full_matrices=False)
            h=az(*e[0])%180
            rod=road_at(v.mean(0),roads())
            dists=ndi.distance_transform_edt(~mask)*.5
            outfield=(dists>=2)&(dists<=4)&(lab==0)
            q=np.mean(test19[mask])
            tag='c'+k+'-'+str(r['pix'])
            cat.append(dict(site=k,spot=tag,nearest=pid[rr.argmin()],dist=rr.min(),within30=' '.join(np.array(pid)[rr<=30]),head=h,
                      slender=s[0]/s[1],street=rod[0]['etak_id'],range=rod[2],share19=q,**r))
            if rr.min()>30:continue
            records[tag]=mask,outfield,dists
            cells.extend([[tag,x,y,z['g'][i,j],yn['g'][i,j],test19[i,j]]for (x,y),i,j in zip(v,ii,jj)])
        slope=z['z']-z['g']
        def values(p,m):
            y=(p[:,1]-cn[1]+wr)*2;x=(p[:,0]-cn[0]+wr)*2
            return ndi.map_coordinates(m,[y,x],order=1,mode='nearest')
        for d in dates:
            p=points(cloud(clusters[int(k=='N')],d),(2,))
            q=p[(np.abs(p[:,:2]-cn)<wr).all(1)]
            ii,jj=np.rint((q[:,:2]-cn+wr)*2).astype(int).T
            bg=values(q,slope)
            d1=values(q,z['z'])-bg
            d0=q[:,2]-bg
            for tag,(mask,f,dist)in records.items():
                m=mask[jj,ii];side=f[jj,ii]
                if not(m.any() and side.any()):continue
                def dc(rx):return np.median(rx[side])-np.median(rx[m])
                obs=dc(d0);modern=dc(d1)
                # Также медиана по двухметровым блокам, чтобы не дать плотному пятну перевес над линией.
                delta=d0-d1
                def blockmean(m):
                    _,t=np.unique(np.floor(q[m,:2]/2),axis=0,return_inverse=True)
                    r=np.bincount(t,weights=delta[m])/np.bincount(t)
                    return len(r),np.median(r)
                n0,h0=blockmean(m);n1,h1=blockmean(side)
                logs.append([tag,d,m.sum(),side.sum(),n0,n1,obs,modern,obs-modern,np.median(delta[side])-np.median(delta[m]),h1-h0])
    out('net-small.csv',cat)
    out('net-small-changes.csv',logs,'name date n nSide patches sidePatches obs modern diff paired byblock')
    out('net-small-points.csv',cells,'name x y in21 in19 same19')
if __name__=='__main__':probes()
