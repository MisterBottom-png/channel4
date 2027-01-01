"""Сила пятна, проверка поворотом северного и южного рисунков, два контроля стереопары."""
from photo_check import *
from scipy import ndimage as ndi
from scipy.spatial.distance import cdist
def mat(k,lab='delta'):
    v=next(r for r in dt('photo-matrices')if int(r['frame'])==k)
    return np.array([v[lab+str(i)]for i in range(9)],float).reshape(3,3)
def imgrid(k,p0,l,p=.6):
    v=cv.imread(str(folder/f'm{k}.png'),0)
    x,y=np.meshgrid(*(np.arange(-l,l,p)for i in range(2)))
    q=proj(np.linalg.inv(mat(k)),np.c_[x.flat,y.flat]+p0)
    u,vv=((q-np.array(box0[:2]))/pix).T
    return ndi.map_coordinates(v.astype('f'),[vv,u],order=1).reshape(x.shape),x,y
def contrast(k,cent):
    im,x,y=imgrid(k,cent,84)
    im=im.astype(float)
    rr=np.hypot(x,y)
    bg=im[(rr<=60)&(im>4)]
    if not len(bg):return None
    scale0=np.diff(np.percentile(bg,[10,90]))[0]
    c=im[(abs(y)<8)&(abs(x)<10)]
    side=im[(abs(y)<8)&(abs(x)>19)&(abs(x)<32)]
    center=float(np.median(c)); edge=float(np.median(side));diff=center-edge
    mean=ndi.gaussian_filter(im,2/pix)
    outline=(mean>edge+diff/2)&(rr<27)
    labels,n=ndi.label(outline)
    k0=labels[rr.argmin()//rr.shape[1],rr.argmin()%rr.shape[1]]
    mask=labels==k0
    yes=diff>15 and k0 and mask.sum()>12
    obj=dict(center=center,flanks=edge,delta=diff,range90_10=scale0,normalized=diff/max(1,scale0))
    if yes:
        idx=np.c_[x[mask],y[mask]]
        (cx,cy),(l,w),b=cv.minAreaRect(idx.astype('f'))
        if l<w:l,w,b=w,l,b+90
        obj.update(length=l+pix,width=w+pix,angle=(90+b)%180,area=mask.sum()*pix**2,clipped=int(max(rr[mask])>26))
    return obj
def test_g():
    rows=[];cc=[]
    for k in order:
        cov,sup=masks(k,mat(k,'H'),pos[[24]])
        if not (cov[0] and sup[0]):continue
        row=contrast(k,pos[24])
        # Близкие участки по сторонам проверяем сразу в столь же широком коридоре.
        shifts=[contrast(k,pos[24]+[x,y])['normalized'] for x in range(-10,11,5)for y in range(-10,11,5)if x*x+y*y<=100]
        rows.append(dict(frame=k,**row,offset_min=min(shifts),offset_max=max(shifts)))
        if k not in [214644,214643,141950,141951,227887,40148,181975]:continue
        # Третья опора не использовалась для переноса координат.
        for title,pc in [('постройка',[734.5,1055.5]),('дорога',[863,1186]),('окно G',pos[24])]:
            im,x,y=imgrid(k,np.array(pc),30)
            central=im[(abs(y)<9)&(abs(x)<9)]
            cc.append([k,title,np.percentile(central,95)-np.percentile(central,5),np.median(central),np.percentile(im,90)-np.percentile(im,10)])
    out('phototone.csv',rows)
    out('photo-reference.csv',cc,'frame feature amplitude median local_range')
def chance(road=False):
    """Проверка сдвигами и поворотами. В каждом повторе перебираются оба знака и оба размера."""
    from running_map import match
    rng=np.random.default_rng(1951)
    marks=readspots();result=[]
    from scipy.sparse import csr_matrix
    for k in (214644,141951,227887,40245,40246,40148,181975):
        frame=marks[marks[:,0]==k];tf=mat(k)
        comb=[]
        for scale0 in (17,40):
            for sign in (-1,1):
                q=frame[(frame[:,1]==scale0)&(frame[:,2]==sign)]
                if len(q):comb.append((scale0,sign,cKDTree(proj(tf,q[:,3:5]))))
        for region,p0 in [('N+L',pos[:18]),('A–F',pos[18:24])]:
            if road:
                if region!='N+L'or k not in (214644,141951,40246,181975):continue
                off=next(float(r['south_m'])for r in dt('photo-road')if int(r['frame'])==k and r['from_x']=='330'and r['to_x']=='670')
                p0=p0+[0,off]
            p0=p0[np.logical_and(*masks(k,mat(k,'H'),p0))]
            if len(p0)<5:continue
            n=3000
            center=p0.mean(0)
            a=rng.uniform(-np.pi,np.pi,n)
            rot=np.array([np.cos(a),-np.sin(a),np.sin(a),np.cos(a)]).T.reshape(-1,2,2)
            v=rng.uniform(0,2*np.pi,n)
            d=np.sqrt(rng.uniform(25**2,85**2,n))
            sh=d[:,None]*np.column_stack([np.cos(v),np.sin(v)])
            tests=(p0-center)@rot+center+sh[:,None,:]
            v=cv.imread(str(folder/f'm{k}.png'),0)
            ii=np.round((proj(np.linalg.inv(tf),tests.reshape(-1,2))-box0[:2])/pix).astype(int).reshape(n,len(p0),2)
            yes=(ii[:,:,1]>=5)&(ii[:,:,1]<v.shape[0]-5)&(ii[:,:,0]>=5)&(ii[:,:,0]<v.shape[1]-5)
            visible=cv.blur((v>4).astype('f'),(41,41))
            mask=visible[np.clip(ii[:,:,1],0,v.shape[0]-1),np.clip(ii[:,:,0],0,v.shape[1]-1)]>.86
            tests=np.concatenate(([p0],tests[(yes&mask).all(1)]))
            for threshold in (6,12):
                a=[]
                for s0,sg,tree in comb:
                    # Раздельные центры могут оказаться возле одного пятна, оно засчитывается только один раз.
                    val,j=tree.query(tests,distance_upper_bound=threshold)
                    u=np.sort(j,axis=1)
                    counts=np.sum(((np.diff(u,axis=1)>0)&(u[:,:-1]<tree.n)),axis=1)+(u[:,-1]<tree.n)
                    a.append(counts)
                if not a:continue
                best=np.max(a,axis=0);m=best[0];b=best[1:]
                if not len(b):continue
                c=comb[np.argmax(np.array(a)[:,0])]
                result.append([k,region,len(p0),threshold,c[0],c[1],m,len(b),np.median(b),np.percentile(b,95),np.sum(b>=m)])
    out('photo-shift.csv' if road else 'photo-null.csv',result,'frame group n within_m scale_dm sign found trials median q95 ge')
def stereo_control():
    """Перенос между фотографиями не задаёт вертикальную шкалу. Местный остаток после исключения пятна."""
    rows=[];samp=[]
    for k,ref in [(141950,141951),(214643,214644),(218587,214644)]:
        pts,v=tied(k);H=mat(k,'H');h0=mat(ref,'H')
        d=np.linalg.norm(pts-pos[24],axis=1)
        shift=v-proj(H,pts);err=np.linalg.norm(shift,axis=1)
        # Только как проверка живого параллакса. Браковка выше 15 пикселей указана отдельно.
        for lo,hi in [(0,15),(15,35),(35,100),(100,220)]:
            jj=(d>=lo)&(d<hi);s=jj&(err<15)
            rows.append([k,ref,lo,hi,jj.sum(),s.sum(),np.median(err[s])if s.any()else '',np.median(shift[s,0])if s.any()else '',np.median(shift[s,1])if s.any()else ''])
            if hi<=35:
                for i in np.flatnonzero(jj):
                    samp.append([k,ref,*en(pts[i]),d[i],*shift[i],err[i]])
    out('photo-tie-check.csv',rows,'moving reference lo hi total within15px median_px dx dy')
    out('photo-tie-near.csv',samp,'moving reference E N dist dx dy error')
if __name__=='__main__':
    test_g()
    chance()
    chance(True)
    stereo_control()
