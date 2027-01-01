"""Проверка различимости рельефа G по ракурсам. Смещения в плоскости земли, без перевода в высоту."""
from tones import *
from photo_mark import raw
import itertools
# Метры на местности в плоскости привязки снимка
r=.5
cx,cy=pos[24]
def frame(k):
    src=raw(k)
    a=mat(k,'H')
    center=proj(np.linalg.inv(a),[np.array(src.shape[::-1])/2])[0]
    h=a@np.array([[r,0,cx-236],[0,r,cy-162],[0,0,1.]])
    img=cv.warpPerspective(src,h,(820,652),flags=cv.INTER_CUBIC|cv.WARP_INVERSE_MAP)
    return img,center
def flow(a,b,u,v,w,tx=0,ty=0):
    t=a[v-w:v+w+1,u-w:u+w+1]
    d=30
    v+=ty; u+=tx
    s=b[v-w-d:v+w+d+1,u-w-d:u+w+d+1]
    z=cv.matchTemplate(s,t,cv.TM_CCOEFF_NORMED)
    _,best,_,(x,y)=cv.minMaxLoc(z)
    if x in (0,2*d)or y in (0,2*d):return np.array([np.nan]*2),0
    def peak(l,h):
        return np.clip(.5*(l-h)/min(l+h-2*best,-.00001),-.5,.5)
    delta=np.array([x-d+peak(z[y,x-1],z[y,x+1]),y-d+peak(z[y-1,x],z[y+1,x])])
    return delta,best
def zones():
    # Смещения к востоку, югу от G. Проверка по безымянной открытой полосе, кроне, зданию и дороге.
    for title,x0,x1,y0,y1,step in [('G',-61,61,-36,56,2),('лес',-54,55,-105,-50,4),
            ('место дома',-170,-159,-89,-77,2),('поле',-110,-64,-2,50,3),('юг',-15,37,75,108,3)]:
        for x,y in itertools.product(range(x0,x1,step),range(y0,y1,step)):
            yield title,x,y
def measurements():
    p=W/'cache'/'motion.npz'
    if p.exists():return np.load(p)['rows']
    rows=[]
    for first,second in [(141951,141950),(214644,214643),(214644,218587),(214644,214613)]:
        a,c0=frame(first);b,c1=frame(second)
        d=(c1-c0)/np.linalg.norm(c1-c0)
        print(first,second,np.around(c1-c0,1),flush=True)
        for w in [3,5,8]:
            h=int(w/r)
            for reg0,x,y in zones():
                u,v=int((236+x)/r),int((162+y)/r)
                d0,cc=flow(a,b,u,v,h)
                if cc<.60:continue
                xx,yy=np.round(d0).astype(int)
                rev,cc1=flow(b,a,u+xx,v+yy,h)
                if min(cc,cc1)<.60:continue
                err=np.linalg.norm(d0+rev)*r
                par=d0@d*r
                vert=d0@[-d[1],d[0]]*r
                std=a[v-h:v+h+1,u-h:u+h+1].std()
                rows.append([first,second,w,['G','лес','место дома','поле','юг'].index(reg0),x,y,par,vert,min(cc,cc1),err,std,d[0],d[1]])
    ar=np.array(rows)
    np.savez_compressed(p,rows=ar)
    return ar
def robust(C,v,mask):
    use=mask.copy()
    for _ in range(6):
        est=np.linalg.lstsq(C[use],v[use],rcond=None)[0];res=v-C@est
        scatter=1.4826*np.median(abs(res[use]-np.median(res[use])))
        use=mask&(abs(res)<max(.18,scatter*3))
    return res,scatter,est
def vals(x):
    return [len(x),*np.round(np.percentile(x,[25,50,75]),3)] if len(x) else [0,'','','']
def run():
    ar=measurements(); rr=[];sh=[]; null=[]
    for k in (141950,214643,218587,214613):
        for w in (3,5,8):
            b=ar[(ar[:,1]==k)&(ar[:,2]==w)]
            _,_,_,z,x,y,p,q,cc,err,std,ex,ey=b.T
            a=np.stack([x,y,np.ones_like(p)],axis=1)
            r0=np.hypot(x,y)
            patch=(z==0)&(y>-14-.13*x)&(y<28-.5*x)&(r0>18)&(r0<47)
            for quality in ('базовый','строгий'):
                good=(cc>=.78)&(err<1.2) if quality=='базовый' else (cc>=.86)&(err<.7)&(std>=5)
                ctrl=good&patch
                if ctrl.sum()<12:continue
                a0,s0,f0=robust(a,p,ctrl)
                a1,s1,f1=robust(a,q,ctrl)
                # Ограничение невязки поперёк предполагаемой базы накладывается и на контроль.
                ok=good&(abs(a1)<=max(1.0,2*s1))
                center=(abs(x)<=8)&(abs(y-.045*x)<=3)&(z==0)
                for label,sl in [('середина',center),('окружение',patch),('полог',z==1),('место дома',z==2),('поле',z==3),('южнее',z==4)]:
                    u=ok&sl
                    rr.append([k,w,quality,label,*vals(a0[u]),np.median(a1[u])if u.any()else '',s0,s1,*f0,*f1,ex[0],ey[0]])
                if quality!='базовый':continue
                for xx in range(-10,11,2):
                    for yy in range(-10,11,2):
                        if xx*xx+yy*yy>100:continue
                        sel=ok&(z==0)&(abs(x-xx)<=8)&(abs(y-yy-.045*(x-xx))<=3)
                        sh.append([k,w,xx,yy,*vals(a0[sel])])
                sample=[]
                for xx in range(-42,43,2):
                    for yy in range(-20,41,2):
                        if not (21<=np.hypot(xx,yy)<=44 and -10-.13*xx<yy<24-.5*xx):continue
                        m=ok&(z==0)&(abs(x-xx)<=8)&(abs(y-yy-.045*(x-xx))<=3)
                        if m.sum()>=12:sample.append(np.median(a0[m]))
                null.append([k,w,*vals(sample),np.mean(np.array(sample)>0) if sample else '',np.sum(ok&center),np.median(a0[ok&center])if (ok&center).any()else ''])
    out('parallax.csv',rr,'second radius check zone n q25 median q75 cross_med noise_along noise_cross ax ay a0 bx by b0 ex ey')
    out('parallax-shift.csv',sh,'second radius dx dy n q25 median q75')
    out('parallax-near.csv',null,'second radius n q25 median q75 pos_freq at_G_n at_G_median')
if __name__=='__main__':run()
