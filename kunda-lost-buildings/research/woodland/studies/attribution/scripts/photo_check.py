"""Второй проход по заранее отмеченным пятнам. Привязка соседних кадров заново без мест проверки."""
from oj import *
from photo_mark import matrix,proj,order,reg,folder,pix,box0
from running_map import es,en
import gzip,io,re,cv2 as cv
from scipy.spatial import cKDTree
cv.setNumThreads(1)
ids=np.array(list(allpoints))
pos=es(list(allpoints.values()))
mark=T/'photo-marks.csv.gz'
supplied=[x for x in read(I/'documents/sources.csv')if x['collection']=='Fotoladu' and int(x['item'])in order]
def info(k):
    if k>=200000 and k!=227887:return 1951
    if k==227887:return 1968
    if k in (141950,141951):return 1959
    return 1990 if k==181975 else 1980
def readspots():
    f=gzip.decompress(mark.read_bytes())
    assert hashlib.sha256(f).hexdigest()=='6a1e656f62a27405ff7ce175d50a10cbc66c4a5ad600b5763b6e784aec97b093'
    return np.loadtxt(io.BytesIO(f),skiprows=1,delimiter=',')
def scale(H,p0):
    return float(np.sqrt(abs(np.linalg.det(proj(H,[p0+[1,0],p0+[0,1]])-proj(H,[p0])))))
def tied(k):
    h,q=matrix(k)
    if k<100000:
        f=np.load(reg/f'hi{k}.npz')
        p=f['x']*.9765625+[200.68359375,300.48828125]
        return p,f['y']
    if k in [214613,214644,141951,227887,181975]:return None
    if k==141950:
        f=np.load(reg/'reg59.npz')
        return proj(np.linalg.inv(matrix(141951)[0]),f['p']),f['q']
    f=np.load(reg/f'r214644_{k}.npz')
    return proj(np.linalg.inv(matrix(214644)[0]),f['xy'][:,:2]),f['xy'][:,2:]
def rerun(k):
    h,q=matrix(k)
    t=tied(k);extra={}
    if t is not None:
        p,v=t
        # Каждый четвёртый узел — проверка. Весь круг вокруг всех 75 центров исключён из подгонки.
        d=cKDTree(pos).query(p)[0]
        use=(d>=35)&(np.arange(len(p))%4!=0)
        cv.setRNGSeed(9210)
        H,m=cv.findHomography(p[use],v[use],cv.RANSAC,4,maxIters=8000,confidence=.999)
        delta=np.linalg.norm(proj(H,p)-v,axis=1)
        near=np.linalg.norm(p-pos[24],axis=1)
        test=(~use)&(d>=35)&(near<220)
        nearN=np.linalg.norm(p-pos[:18].mean(0),axis=1)
        testN=(~use)&(d>=35)&(nearN<270)
        extra=dict(n_in=len(p),fit=int(use.sum()),ok=int(m.sum()),removed=int((d<35).sum()))
        for key,sel,query in [('south',test,pos[24]),('north',testN,pos[2])]:
            sub=delta[sel]/scale(H,query)
            extra.update({key+'_n':len(sub),key+'_min_m':near[sel].min()if key=='south'and sel.any()else nearN[sel].min()if sel.any()else '',
                          key+'_med_m':np.median(sub)if len(sub) else '',key+'_p90_m':np.quantile(sub,.90)if len(sub)else ''})
    else:H=h
    tform=np.linalg.inv(H)@h
    new=proj(tform,pos)
    extra['shiftG']=np.linalg.norm(new[24]-pos[24])
    extra['shiftN3']=np.linalg.norm(new[2]-pos[2])
    if q is not None:
        extra['independent3']=np.linalg.norm(proj(np.linalg.inv(H),q[2:])[0]-[792.5,1229.5])
    return H,tform,extra
def quality(k,pts):
    if k not in [40147,40148,40149,40245,40246,40247]:return np.ones(len(pts),bool)
    # Отдельно проверяем локальную поддержку переноса 1980 года с исторической мозаики.
    p,q=tied(k);H=matrix(k)[0]
    accepted=np.linalg.norm(proj(H,p)-q,axis=1)<4
    return cKDTree(p[accepted]).query_ball_point(pts,100,return_length=True)>=8
def masks(k,H,pt):
    im=cv.imread(str(folder/f'm{k}.png'),0)
    rel=proj(np.linalg.inv(matrix(k)[0])@H,pt)
    ij=np.round((rel-box0[:2])/pix).astype(int)
    ok=[]
    for x,y in ij:
        v=im[max(y-30,0):y+31,max(0,x-30):x+31]
        ok.append(v.size>=3100 and np.mean(v>4)>.86)
    return np.array(ok),quality(k,pt)
def run():
    ar=readspots();trans=[];nearest=[];allg=[];reginfo=[]
    for k in order:
        H,tf,extra=rerun(k)
        sc=scale(H,pos[24])
        coverage,support=masks(k,H,pos)
        trans.append([k,*H.ravel(),*tf.ravel()])
        reginfo.append(dict(frame=k,year=info(k),pixel_m=1/sc,nVisible=int(sum(coverage[:18]&support[:18])),
                    sVisible=int(sum(coverage[18:25]&support[18:25])),**extra))
        subset=ar[ar[:,0]==k]
        sp=proj(tf,subset[:,3:5])
        d=np.linalg.norm(sp-pos[24],axis=1)
        for j in np.flatnonzero((d<40)&(subset[:,1]>=40)):
            p=sp[j]
            within=np.linalg.norm(pos-p,axis=1)
            allg.append([k,subset[j,1],int(subset[j,2]),*en(p),d[j],*subset[j,5:7],int(support[24]),' '.join(ids[within<=40])])
        for s in (17,40,80):
            for sign in (-1,1):
                mm=(subset[:,1]==s)&(subset[:,2]==sign)
                if not mm.any():continue
                dist,ind=cKDTree(sp[mm]).query(pos[:25])
                for i,(r,j) in enumerate(zip(dist,ind)):
                    p=sp[mm][j]
                    near=np.linalg.norm(pos-p,axis=1)
                    nearest.append([k,ids[i],s,sign,int(coverage[i]),int(support[i]),r,*en(p),*subset[mm][j,5:7],
                                    ' '.join(ids[near<=15]),' '.join(ids[near<=40])])
    out('photo-fits.csv',reginfo)
    out('photo-matrices.csv',trans,'frame '+' '.join(key+str(i)for key in ('H','delta')for i in range(9)),12)
    out('photo-spot-G.csv',allg,'frame scale_dm sign e n distance strength tone support within40')
    out('photo-nearest.csv',nearest,'frame id scale_dm sign visible support distance e n strength tone within15 within40')
if __name__=='__main__':run()
