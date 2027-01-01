"""Размер, сила и устойчивость пятна у G. Анализ выбран по ранее известному признаку."""
from tones import *
def shape59():
    result=[];ranks=[]
    a=readspots();frozen={}
    for k in (214613,218586,214643,214644,218587,141950,141951,227887,40148,40149):
        q=a[(a[:,0]==k)&(a[:,1]==80)&(a[:,2]==1)]
        sites=proj(mat(k),q[:,3:5])
        distances=np.linalg.norm(sites-pos[24],axis=1)
        ix=np.argmin(distances)
        for radius in (100,160,250,450):
            m=(distances<radius)
            ranks.append([k,radius,m.sum(),int((q[m,5]>q[ix,5]).sum()+1),distances[ix],q[ix,5]])
        frozen[k]=(cKDTree(sites),q[:,5])
        if k not in (141950,141951):continue
        im,x,y=imgrid(k,pos[24],83)
        c=im[(abs(y)<8)&(abs(x)<10)]
        side=im[(abs(y)<8)&(abs(x)>19)&(abs(x)<32)]
        center=float(np.median(c)); edge=float(np.median(side));diff=center-edge
        rr=np.hypot(x,y)
        for s in (1,2,3):
            smooth=ndi.gaussian_filter(im,s/pix)
            for ratio in (.35,.5,.65):
                threshold=edge+diff*ratio
                labels,n=ndi.label((smooth>threshold)&(rr<32))
                labelid=labels.flat[np.argmin(rr)]
                if labelid==0:continue
                m=labels==labelid
                idx=np.c_[x[m],y[m]]
                (cx,cy),(l,w),b=cv.minAreaRect(idx.astype('f'))
                if l<w:l,w,b=w,l,b+90
                result.append([k,s,ratio,len(idx)*pix**2,l+pix,w+pix,(90+b)%180,int(max(rr[m])>31),np.mean(x[m]),-np.mean(y[m])])
    out('spot-contour.csv',result,'frame smooth threshold area length width bearing clipped dx dy')
    out('spot-strength.csv',ranks,'frame radius marked rank_nearest distance score')
    # Ближайшая крупная отметка в обоих кадрах должна быть не слабее, чем в исходном месте.
    # Показаны и другие места с таким совпадением. Окно 18 х 5 м описывает G, не размер пятна.
    rng=np.random.default_rng(591951);runs=[]
    z0=pos[:25];n=10000
    for limit in [100,160,235]:
        r=np.sqrt(rng.uniform(0,limit**2,n))
        u=rng.uniform(-np.pi,np.pi,n)
        t=np.r_[np.zeros((1,2)),np.c_[r*np.cos(u),r*np.sin(u)]]
        for label,subset in [('G',z0[[24]]),('25',z0)]:
            p=subset+t[:,None,:]
            ok=((p[:,:,0]>box0[0]+30)&(p[:,:,0]<box0[2]-30)&(p[:,:,1]>box0[1]+30)&(p[:,:,1]<box0[3]-30)).all(axis=1)
            for dist in (6,12,20):
                both=1e5
                for k in [141950,141951]:
                    tr,scores=frozen[k];d,j=tr.query(p[ok])
                    both=np.minimum(both,np.where(d<=dist,scores[j],0))
                best=np.max(both,axis=1)
                runs.append([limit,label,dist,best[0],len(best)-1,(best[1:]>=best[0]).sum()])
    out('spot-null.csv',runs,'radius sample tolerance score n ge')
if __name__=='__main__':shape59()
