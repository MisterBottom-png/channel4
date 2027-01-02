"""Карта кварталов и фотографическое наложение. Не смешивать с разрешением исходной съёмки."""
from tiigi46 import *
from PIL import Image
import matplotlib.pyplot as plt
from matplotlib.patheffects import withStroke
from matplotlib.patches import Circle
from scipy import ndimage as ndi
ink='#163b3e';paper='#f7f6f1';teal='#005f5a';hot='#bd370d';blue='#1849ad';warm='#ffc054'
def scene(fig,pos0,tag):
    a=fig.add_axes(pos0)
    a.set_xticks([]);a.set_yticks([])
    for s in a.spines.values():s.set_visible(False)
    a.set_title(tag,loc='left',size=13,color=ink,fontweight='bold',pad=7)
    return a
def label(a,x,y,txt,c=ink,bg=paper,sz=10):
    a.text(x,y,txt,color=c,size=sz,va='center',ha='center',weight='bold',path_effects=[withStroke(foreground=bg,linewidth=3)],zorder=10)
def lim(a,x0,y0,w,h):
    a.set_xlim(x0,x0+w);a.set_ylim(y0+h,y0)
def showold(a,y,box,m=None):
    im=Image.open(dir0/((src[y]+'.jpg') if y in hs else {'kk':'kk194044.png','ew':'ew_25T44.png','1948':'nltopo_vanem_25T44.png'}[y])).convert('RGB')
    x0,y0,w,h=box;z=inv(hs[y]if m is None and y in hs else m if m is not None else np.eye(3))
    step=min(w,h)/600
    org=apply([x0,y0],z);d=z[:2,:2].T*step;aff=np.c_[d,org]
    ix=im.transform((int(w/step),int(h/step)),Image.Transform.AFFINE,tuple(aff.flat),Image.Resampling.BICUBIC)
    a.imshow(ix,extent=(x0,x0+w,y0+h,y0));lim(a,*box)
def pxy(a,ns,w=36):
    for k in ns:
        z=rel(xy[k])
        a.scatter(*z,s=w,c={'N':blue,'L':hot,'G':hot,'A–F':teal}[group(k)],edgecolor='white',linewidth=.9,zorder=6)
def paths():
    f=plt.figure(figsize=(14,11.3),facecolor=paper)
    f.text(.04,.944,'Старые дороги и границы леса',color=ink,weight='bold',fontsize=24)
    f.text(.04,.90,'Сверху  N и L   /   Снизу  A–F и G   /   Квадраты 400 × 400 м. Север вверху.',color=ink,fontsize=15)
    for i,(y,n)in enumerate([(1858,'1858   Мыза Кунда'),(1921,'1921   Лесничество Пада'),(1931,'1931   С дополнениями'),('kk','Кадастр   Слой kk1940')]):
        for j,(box,ks) in enumerate([((254,287,400,400),N+L),((696,818,400,400),S+['G'])]):
            a=scene(f,[.036+i*.236,.555-j*.322,.223,.275],n if j==0 else '')
            showold(a,y,box);pxy(a,ks,21)
            for k in (['N1','L6','N8']if j==0 else ['F','G','A']):
                x,y0=rel(xy[k]);label(a,x+15,y0-14,k,sz=8)
            if j==1:
                a.plot([723,823],[1191,1191],lw=3,c=ink);label(a,773,1174,'100 м',sz=8)
            if y=='kk':
                for p in cp:
                    if j==1:a.plot(*p[:2],'+',ms=9,lw=1,color=blue,zorder=7)
    f.text(.039,.162,'Синие точки — N, оранжевые — L и G, зелёные — A–F. На кадастровом слое справа показана исходная привязка.',fontsize=12,color=ink)
    f.text(.039,.119,'Кресты — часть контрольных углов. Смещение в несколько десятков метров может перенести точку на другой надел.',fontsize=12,color=ink)
    f.text(.039,.058,'Rahvusarhiiv   ·   EAA.1317.1.3, ERA.63.25.1240 л. 2, ERA.63.29.481 л. 3   ·   Maa- ja Ruumiamet, kk1940   ·   L-EST97',fontsize=11,color=ink)
    f.savefig(F/'wood.jpg',dpi=166);plt.close(f)
def local():
    f=plt.figure(figsize=(15,11.6),facecolor=paper)
    f.text(.035,.944,'G между лесом и дорогой у Тийги',fontsize=25,weight='bold',color=ink)
    f.text(.035,.897,'Красный клин 1921 года, рубеж квартала 79 и два снимка одной и той же светлой площадки',fontsize=15,color=ink)
    for i,(y,n)in enumerate([(1921,'1921    Два края клина'),(1931,'1931 / 1945    Углы 44 и 43'),('kk','Кадастр    Окрестности A46')]):
        a=scene(f,[.035+i*.317,.535,.295,.308],n)
        box=(770,990,266,205) if y!='kk' else (731,853,700,539)
        m=hs[y]if y!='kk'else fit(cp)
        showold(a,y,box,m)
        pxy(a,['F','G'] if y!='kk'else S+['G'],39)
        if y=='kk':
            a.plot(*np.array(lot.exterior.coords).T,lw=1.6,color=blue,ls='--')
        else:
            for j,pp in enumerate([redtop,redbase]if y==1921 else [g31[-2:]]):
                a.plot(*apply(pp,m).T,c=blue if j==0 else hot,ls='--',lw=1.7)
        for k in ['F','G']:
            x0,y0=rel(xy[k]);label(a,x0-(13 if y!='kk'else 31),y0,k)
        w0=50 if i<2 else 100;x0=box[0]+box[2]*.08;y0=box[1]+box[3]*.91
        a.plot([x0,x0+w0],[y0,y0],lw=3,c=ink)
        label(a,x0+w0/2,y0-box[3]*.065,str(w0)+' м',sz=9)
    for i,(k,n)in enumerate([(218586,'1951    T-8146'),(141950,'1959    V-2419'),(141951,'1959    V-2420')]):
        a=scene(f,[.035+i*.317,.187,.295,.287],n)
        im,x,y=t.imgrid(k,g,100,.5);lo,hi=np.percentile(im[im>2],[2,98])
        a.imshow(im,cmap='gray',vmin=lo,vmax=hi,extent=(-100.25,99.75,99.75,-100.25))
        a.plot(*(cp[:2,2:]-g).T,lw=1.5,c='#76f0d7',ls='--')
        if i>0:
            xd,yd,r=mask(k)
            a.contour(xd,yd,r.astype(float),levels=[.5],colors=[warm],linewidths=1.7)
        r=next(z for z in dt('tiigi-road')if int(z['frame'])==k and z['start_m']=='-66')
        span=np.array([-66,26]);a.plot(span,float(r['slope'])*span+float(r['south_at_E_m']),lw=1.5,c='#87c4ff')
        a.add_patch(Circle((0,0),12,ec='white',ls=':',lw=1.4,fc='none'));a.scatter([0],[0],s=24,c='#ff5a37',edgecolor='white',zorder=8)
        a.plot([-65,-45],[49,49],lw=3,c='white');label(a,-55,42,'20 м','white','#333333',9)
        lim(a,-75,-58,150,116)
    f.text(.037,.137,'Сверху  /  Синяя линия на первых двух планах проходит почти в одном месте. Справа синим показан современный участок.',fontsize=12,color=ink)
    f.text(.037,.102,'Внизу  /  Пунктир — современная межа и радиус 12 м от G. Голубая линия — дорога. Жёлтый контур — граница по яркости.',fontsize=12,color=ink)
    f.text(.037,.046,'Север вверху   ·   Rahvusarhiiv, ERA.63.25.1240, ERA.63.29.481   ·   Maa- ja Ruumiamet, kk1940 и Fotoladu   ·   Keskkonnaagentuur, kataster',fontsize=10,color=ink)
    f.savefig(F/'tiigi.jpg',dpi=167);plt.close(f)
if __name__=='__main__':paths();local()
