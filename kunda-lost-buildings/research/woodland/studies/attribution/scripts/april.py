"""Варианты схемы 19 апреля. Чтение сохранённых соответствий, проверка и рисунок."""
from chart import *
boxes={75:(4240,2050,5940,3580),153:(2850,1210,4400,2710),156:(2830,838,4470,2368)}
flag=np.array([5191.,3051.]) # низ древка на T312-1627 / 75, ориентир сравнения
def raster(n):
    if n in [74,75]:
        p=D/f'wartime/scans/T312-1627-{n:04d}.jpg'
        assert digest(p)==next(z['sha256']for z in read(D/'wartime/data/sources.csv') if p.name in list(z.values())[0])
    else:
        p=W/f'nord/full{n}.jpg'
        row=next(z for z in dt('scans')if z['roll']=='T311-132' and int(z['page'])==n)
        if not p.exists():
            import requests
            p.parent.mkdir(parents=True,exist_ok=True)
            a=requests.get(row['url'],timeout=90)
            a.raise_for_status()
            assert hashlib.sha256(a.content).hexdigest()==row['sha256']
            p.write_bytes(a.content)
        assert digest(p)==row['sha256']
    return Image.open(p).convert('L')
def fit(key):
    b=np.array([[float(r[k])for k in 'from_x from_y to_x to_y'.split()]for r in dt('april-ties') if int(r['frame'])==key])
    z=to_ee(b[:,:2]) if key==75 else b[:,:2]
    h=np.c_[b[:,2:4],np.ones(len(b))]
    m=np.linalg.lstsq(h,z,rcond=None)[0]
    errs=[]
    for i,zz in enumerate(z):
        use=np.linalg.norm(z-zz,axis=1)>(600 if key==75 else 54)
        tt=np.linalg.lstsq(h[use],z[use],rcond=None)[0]
        errs.append(np.linalg.norm(h[i]@tt-zz))
    return m, [key,len(b),'м'if key==75 else'пиксель 75',np.sqrt(np.mean(np.square(errs))),max(errs),*m.ravel()]
def prepare():
    rows=[];mm=None
    for v in [75,153,156]:
        if '--pick' in sys.argv:
            from april_pick import find
            p=find(v)
        else:
            p=np.loadtxt(C/('april%d%s.csv'%(v,'r'if v==75 else'g')),delimiter=',')
        dest=p[:,2:4]+boxes[v][:2];ref=p[:,:2]if v==75 else p[:,:2]+boxes[75][:2]
        yes=[]
        for i in np.argsort(p[:,4]):
            point=dest[i] if v==75 else ref[i]
            if np.linalg.norm(point-flag)<115:continue
            if np.linalg.norm(point-[5254,2739])<83:continue
            if yes and np.linalg.norm(dest[yes]-dest[i],axis=1).min()<16:continue
            yes.append(i)
        rows.extend([v,*ref[i],*dest[i]]for i in yes)
    out('april-ties.csv',rows,'frame from_x from_y to_x to_y',5)
def test():
    ma,r=fit(75)
    res=[r]
    allm={75:ma}
    for v in [153,156]:
        m,r=fit(v)
        allm[v]=np.vstack([m[:2]@ma[:2],apply(ma,m[2])])
        res.append(r)
    out('april-fit.csv',res,'frame n unit loo600_rms max_loo a b c d e f',8)
    d=[]
    for k in names:
        z=np.linalg.norm(xy[k]-apply(ma,flag))
        d.append([k,*xy[k],z,*np.concatenate([inv(allm[v],xy[k])for v in [75,153,156]])])
    out('april-centres.csv',d,'id E N flag_m x75 y75 x153 y153 x156 y156')
    print([a[:5] for a in dt('april-fit')for a in [list(a.values())]],np.min([a[3]for a in d]),np.max([a[3]for a in d]),d[2][3])
    return allm
def figure():
    import matplotlib.pyplot as plt
    import cv2
    from matplotlib.patches import Circle
    cv2.setNumThreads(1)
    plt.rcParams.update({'font.family':'DejaVu Sans','axes.axisbelow':True})
    ma=test()
    c='#112e38';ink='#ab4522';acc='#036d79'
    fig=plt.figure(figsize=(13,10.5),facecolor='#f8f6f0')
    def txt(x,y,s,w=12,b=False,col=c):
        fig.text(x,y,s,weight='bold' if b else 'normal',fontsize=w,color=col)
    txt(.041,.942,'Оякюла и Ару на двух картах за 19 апреля',24,True)
    txt(.041,.899,'1944   /   Armeegruppe Narwa    ·    Один штаб и одна дата. Заполнение карт различается.',14)
    grid=np.stack(np.meshgrid(np.linspace(636800,644200,740),np.linspace(6600370,6593100,727)),axis=-1)
    q=apply(ma[75],flag)
    for j,(k,l,img,lbox)in enumerate([(75,74,'T312-1627    /    75', (792,1899,1454,2617)),(153,152,'T311-132    /    153', (933,1278,1400,1757))]):
        y=.574-j*.372
        img0=raster(k);uv=inv(ma[k],grid)
        im=cv2.remap(np.array(img0),uv[:,:,0].astype('f'),uv[:,:,1].astype('f'),cv2.INTER_LINEAR)
        im=ImageOps.autocontrast(Image.fromarray(im))
        for a,x in enumerate([.027,.342]):
            ax=fig.add_axes((x,y,.302,.327))
            ax.imshow(im,cmap='gray',vmin=0,vmax=255,extent=[636800,644200,6593100,6600370])
            if not a:
                lab=img
            else:
                lab='Положение выемок и сравнение'
                for i,t in xy.items():
                    ax.add_patch(Circle(t,160,fill=False,color=acc,alpha=.46,lw=.6))
                    ax.scatter(*t,c=acc,s=8,edgecolor='white',linewidth=.2)
                ax.add_patch(Circle(q,635,ec=ink,fill=False,lw=2.2))
                for t,s,cc in [((641300,6598360),'N и L',acc),((641730,6597470),'A–G',acc),((637600,6594410),'Ару',ink)]:
                    ax.text(*t,s,color='white',fontsize=9.6,weight='bold',bbox=dict(facecolor=cc,edgecolor='none',pad=2))
                ax.plot([637390,638390],[6599460,6599460],lw=3,color=c)
                ax.text(637430,6599660,'1 км',color=c,fontsize=9,bbox=dict(facecolor='white',edgecolor='none',pad=1.4))
            ax.set_axis_off()
            txt(x+.017,y-.015,lab,11.3,True)
        a=fig.add_axes((.657,y+.013,.299,.297))
        a.imshow(ImageOps.autocontrast(raster(l).crop(lbox)),cmap='gray',vmin=0,vmax=255)
        a.set_axis_off()
        txt(.693,y-.015,'Легенда    /    кадр '+str(l),11.3,True)
    txt(.043,.126,'Верхняя карта содержит строку о батальонных резервах и знак южнее Оякюла. На нижней их нет.',13.2,True)
    txt(.043,.090,'Красный круг выделяет одно и то же место. Положение древка флага на верхней карте в 3–4 км от ям.',12)
    txt(.043,.060,'Голубые круги радиусом 160 м показывают чувствительность привязки. Оригинальный масштаб 1:100 000.',11)
    txt(.043,.031,'NARA, RG 242. Масштабированные фрагменты слева без новых меток. На обоих листах правая колонка показывает легенду.',9.7)
    fig.savefig(F/'april.jpg',dpi=166,pil_kwargs=dict(quality=92))
if __name__=='__main__':
    if set(sys.argv)&{'--pick','--prepare'}:prepare()
    figure() if '--figure'in sys.argv else test()
