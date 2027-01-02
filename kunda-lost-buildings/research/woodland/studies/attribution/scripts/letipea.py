"""Соседние листы 1948 и 1961. Проверка возможности узнать один подписанный объект.
Проекция для рисунка — локальные восток и юг относительно (645800,6604150).
Контрольные координаты на фото 1959 по указанным окнам, на схеме 13 по встроенному растру.
Точка 8 в отчёте — метка участка, не точка съёмки и не край сооружения.
"""
from allocations import *
from scipy.ndimage import gaussian_filter
import rasterio,io,fitz,csv,re
from PIL import ImageOps
tip=np.array([645800,6604150])
def local(p):return (np.array(p)-tip)*[1,-1]
def en(p):return np.array(p)*[1,-1]+tip
def rg48(v):
    x,y=v
    return local([643900+(495+x)*2.5,6608000-(1305+y)*2.5])
symbols=np.array([rg48((410,390)),rg48((431,435))])
cfg={'V2369':([2368,4742,767,642,715],
[[165,189,119,160],[376,103,350,112],[312,330,256,347],[473,478,413,530],[704,463,637,529],
 [441,196,417,215],[515,196,492,201],[212,139,166,153]]),
'V2368':([5060,4720,918,766,731],
[[180,127,119,160],[346,56,350,112],[294,245,256,347],[446,378,413,530],[617,361,637,529],[418,143,417,215],
 [518,123,523,182],[193,96,166,153]]),
'схема13':([0,0,1179,645,590],
[[184,113,144,191],[346,50,350,112],[202,92,166,153],[406,126,429,212],[302,245,288,362],
 [345,168,350,270],[390,161,402,256]])}
def solve(k):
    c,r=cfg[k];r=np.array(r)
    p=tofull(c,r[:,:2]);s=r[:,2:]
    h=np.c_[p,s];m=fit(h)
    e=apply(p,m)-s
    cv=[np.linalg.norm(apply(a,fit(np.delete(h,i,0)))-b) for i,(a,b)in enumerate(zip(p,s))]
    return m,[[k,i+1,*a,*en(b),*ez,np.linalg.norm(ez),val]for i,(a,b,ez,val)in enumerate(zip(p,s,e,cv))]
def p13(p):return apply(tofull(cfg['схема13'][0],p),solve('схема13')[0])
def dst(p):return np.linalg.norm(np.asarray(p)-symbols,axis=1)
def grid():
    with rasterio.open(dir0/'74042_dtm_1m.tif')as t:
        assert tuple(t.bounds)==(645000,6600000,650000,6605000)
        g=t.read(1,window=((850,1510),(800,1590)))
    g[g< -10]=0
    return g
def check():
    rows=[];all48=[]
    for k in cfg:
        m,r=solve(k);rows+=r
        print(k,'шаг',round(np.linalg.norm(m[0,:2]),2),'RMSE',round(np.mean([z[-2]**2 for z in r])**.5,2),'исключение',round(max(z[-1]for z in r),1))
    out('letipea-ties.csv',rows,'source no x_px y_px E_m N_m dE_m dSouth_m shift_m held_out_m')
    for s in symbols:
        print('знак',s,en(s))
        all48.append(['1948',*en(s),*apply(s,inv(solve('V2369')[0])),*apply(s,inv(solve('V2368')[0]))])
    for n,p in [(8,[281,231]),(6,[339,197]),(7,[324,186]),(5,[343,178]),(9,[195,112])]:
        v=p13(p)
        print(n,np.round(v),np.round(dst(v)))
        all48.append(['2018 №'+str(n),*en(v),*apply(v,inv(solve('V2369')[0])),*apply(v,inv(solve('V2368')[0]))])
    out('letipea-check.csv',all48,'source E_m N_m V2369x V2369y V2368x V2368y')
    out('letipea-1961.csv',[[k,int(e),int(n),*sheet(int(e),int(n),'nltopo_uuem')]for k,e,n in [('Летипеа',646200,6603700),('N3',*xy['N3']),('G',*xy['G'])]],'id E_m N_m sheet year url')
def plate():
    b=Image.open(dir0/'kn-tip-nltopo_vanem_25T.png').convert('RGB')
    # По 660 × 540 м, 0,625 м/пиксель для экрана, разрешение исходника не меняется.
    left=30;up=55;h=540;w=660
    grid0=np.mgrid[up:up+h:.625,left:left+w:.625]
    q=np.stack([grid0[1].ravel(),grid0[0].ravel()],1)
    def reg(im,m):
        pix=apply(q,inv(m))
        a=np.array(im)
        if a.ndim==2:return Image.fromarray(map_coordinates(a,pix[:,::-1].T,order=1).reshape(grid0[0].shape))
        return Image.fromarray(np.dstack([map_coordinates(a[:,:,i],pix[:,::-1].T,order=1).reshape(grid0[0].shape)for i in range(3)]))
    im48=reg(b,np.array([[2.5,0,0],[0,2.5,0],[-1900,-3850,1.]]))
    # Ось y растёт вниз, начало верхнего края 6608000.
    views=[('1948   /   подпись «блиндаж»',im48)]
    for i,k in [(141929,'V2368'),(141930,'V2369')]:
        with Image.open(W/'photos'/f'raw{i}.jpg')as f:
            im=reg(f,solve(k)[0])
            views.append(('1959   /   '+k,ImageOps.autocontrast(im,cutoff=.45)))
    m0=np.diag([.5,.5,1.]);views.append(('1961   /   следующее издание',reg(Image.open(dir0/'kn-tip-nltopo_uuem_25T.png').convert('RGB'),m0)))
    z=grid()
    s=np.uint8(np.clip(147+(z-gaussian_filter(z,4))*165,0,254))
    views.append(('Рельеф   /   грунт, 1 м',reg(Image.fromarray(s),np.eye(3))))
    views.append(('2008   /   ортофото',reg(Image.open(dir0/'kn-tip-of2008aero.png').convert('RGB'),m0)))
    f=plt.figure(figsize=(14,11.9),facecolor=paper)
    f.text(.038,.947,'Контроль на другом берегу бухты Кунда',size=22,weight='bold',color=ink)
    f.text(.038,.913,'Летипеа. Отдельно проверены знаки 1948 года и траншея, которую описали в 2018 году.',size=12,color=teal)
    for i,(title,im)in enumerate(views):
        j=i//3;r=i%3
        ax=f.add_axes([.036+r*.316,.54-j*.347,.302,.317])
        ax.imshow(im,extent=(left,left+w,up+h,up),cmap='gray',vmin=0,vmax=255)
        ax.axis('off');ax.set_title(title,loc='left',size=12.5,color=ink,weight='bold')
        if i not in (0,1):
            for x,y in symbols:
                ax.add_patch(Circle((x,y),50,fill=False,ec='#ab230e',lw=2,path_effects=[withStroke(foreground='white',linewidth=3.5)]))
            x,y=p13([281,231]);ax.scatter(x,y,s=99,marker='D',c=blue,edgecolors='white',lw=1.5)
            ax.text(x-26,y,'8',color='white',fontsize=12,weight='bold',va='center',ha='right',path_effects=[withStroke(foreground=blue,linewidth=3)])
            ax.plot([left+30,left+130],[up+h-33]*2,c='white',lw=3,path_effects=[withStroke(foreground=ink,linewidth=5)])
            ax.text(left+30,up+h-53,'100 м',color='white',weight='bold',path_effects=[withStroke(foreground=ink,linewidth=3)])
    f.text(.038,.153,'Красные круги   /   Две метки у подписи. Радиус 50 м для поиска, точность старой топографической основы отдельно не задана.',size=11,color=ink)
    f.text(.038,.12,'Синий ромб   /   Примерное место номера 8 по схеме полевого отчёта. Номера групп основного участка здесь не применяются.',size=11,color=ink)
    f.text(.038,.076,'Ширина каждого фрагмента 660 м, север вверху. На фотографиях 1959 года после совмещения растянут контраст.',size=10.4,color=teal)
    f.text(.038,.049,'Maa- ja Ruumiamet, лист o3518av, Fotoladu 141929 и 141930, of2008aero и 74042 DTM   ·   Точка 8 по Tähiste и Mõniste, с. 9',size=10.1,color=teal)
    f.savefig(F/'letipea.jpg',dpi=166);plt.close(f)
def local_map():
    f=plt.figure(figsize=(13,11.8),facecolor=paper)
    f.text(.042,.945,'Что показано в лесу у Оя',size=22,weight='bold',color=ink)
    f.text(.042,.908,'В обоих изданиях это лист o3517gb. Нижние картинки повторяют верхние, добавлены центры 25 выемок.',size=12,color=teal)
    for i,(tag,yr) in enumerate([('vanem',1948),('uuem',1961)]):
        im=Image.open(dir0/('kn-pits-nltopo_'+tag+'_25T.png')).convert('RGB')
        for v in [0,1]:
            a=f.add_axes([.036+i*.474,.51-.383*v,.456,.34]);a.axis('off')
            a.imshow(im,extent=(639200,641930,6596960,6599220))
            a.set_xlim(639740,641475);a.set_ylim(6597480,6598670)
            a.set_title(str(yr)+('   /   центры'if v else '   /   исходный фрагмент'),color=ink,weight='bold',size=12.5,loc='left')
            if v:
                for k in names:
                    a.scatter(*xy[k],s=20,facecolors='none',edgecolors=blue if k in N else hot if k in L else '#7c0e76',lw=1.6)
                a.plot([639820,640020],[6597540]*2,color=ink,lw=3)
                a.text(639820,6597570,'200 м',size=10,weight='bold',color=ink,path_effects=[withStroke(foreground='white',linewidth=3)])
    f.text(.042,.081,'Синие   N      /      красные   L      /      фиолетовые   A–F и G. Север вверху. Координаты центров перенесены в сетку WMS.',color=teal,size=11)
    f.text(.042,.047,'Нумерация леса на топокарте требует проверки по планам лесничества. 1 : 25 000   ·   Maa- ja Ruumiamet, ajalooline',color=ink,size=10.6)
    f.savefig(F/'forest61.jpg',dpi=166);plt.close(f)
if __name__=='__main__':check();plate();local_map()
