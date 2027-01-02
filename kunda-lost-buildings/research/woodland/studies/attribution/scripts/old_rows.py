"""Положение восточной дороги и внутренней просеки на общих привязках Fotoladu.
Измеряются длинные полосы, не отдельные ямы."""
from ditch import east,local
from tones import *
import shapely
track=next(g for a,g in roads()if a['etak_id']==5107095)
groups={'восток':(east,[95,130,170,210,250]),'просека':(track,[130,190,250,310,370])}
r=np.arange(-35,35.01,.5)
def stripe(k,key):
    g,st=groups[key]
    s=np.arange(st[0],st[-1],.5)
    cp,v=local(g,s)
    p=cp[:,None,:]+v[:,None,:]*r[None,:,None]
    im=cv.imread(str(folder/f'm{k}.png'),0)
    q=(proj(np.linalg.inv(mat(k)),es(p.reshape(-1,2)))-box0[:2])/pix
    img=ndi.map_coordinates(im.astype('f'),q[:,::-1].T,order=1).reshape(p.shape[:2])
    return img
def run():
    rows=[];images=[]
    for a in dt('photo-fits'):
        k=int(a['frame'])
        if int(a['nVisible'])<10:continue
        one=[]
        for key,(g,st)in groups.items():
            img=stripe(k,key)
            sh=np.rint(np.clip((img-np.percentile(img,4))/(max(1,np.percentile(img,98)-np.percentile(img,4))),0,1)*255).astype('uint8')
            sh=cv.resize(sh,(141,320))
            one.append(sh)
            for x1,x2 in [(st[0],st[-1]),*zip(st,st[1:])]:
                side=img[(x1-st[0])*2:(x2-st[0])*2]
                line=ndi.gaussian_filter1d(np.median(side,axis=0),1.5)
                for polarity in [1,-1]:
                    j=np.argmax(polarity*line)
                    delta=polarity*(line[j]-np.median(line))
                    left=np.median(line[(r>=r[j]-12)&(r<=r[j]-6)])if r[j]>=-23 else np.nan
                    right=np.median(line[(r<=r[j]+12)&(r>=r[j]+6)])if r[j]<=23 else np.nan
                    rows.append([k,a['year'],key,x1,x2,polarity,r[j],delta,polarity*(line[j]-left),
                                 polarity*(line[j]-right),np.mean(side<5)])
        images.append(np.vstack(one))
    out('old-rows.csv',rows,'frame year line start end light west_or_SW_m contrast left right void')
    cv.imwrite(str(C/'rows.png'),np.hstack(images))
if __name__=='__main__':run()
