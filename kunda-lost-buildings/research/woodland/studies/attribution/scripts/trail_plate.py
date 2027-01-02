"""Фрагмент без наложения, условный знак из руководства и выбор поздней дороги."""
from cross31 import *
from area_plate import shade,halo,Line2D,plt,dk,grey,blue,red,gold
from PIL import Image,ImageOps
import fitz
def raw(a,f,box):
    image=Image.open(W/'land'/f).convert('RGB')
    a.imshow(image.crop(box));a.set_axis_off()
def plot():
    fig=plt.figure(figsize=(14,11))
    def title(x,y,t,z=14):fig.text(x,y,t,fontsize=z,color=dk,weight='bold')
    title(.037,.942,'Лесная дорога у E и F',26)
    fig.text(.037,.899,'План лесничества и проверка его знака по независимому руководству. Год появления дороги неизвестен.',color=grey,fontsize=14)
    title(.038,.850,'Квартал 79   /   план 1931 года с правками')
    title(.529,.850,'Проекция на рельеф 2019 года')
    a=fig.add_axes([.037,.516,.288,.314])
    raw(a,'w31.jpg',(1543,1980,1883,2270))
    a=fig.add_axes([.335,.629,.173,.19])
    raw(a,'xp-area.jpg',(552,708,1130,1073))
    a=fig.add_axes([.335,.537,.173,.086])
    doc=fitz.open(W/'land'/'ins35full')
    p=doc[70];w,h=p.rect.width,p.rect.height
    z=p.get_pixmap(matrix=fitz.Matrix(4,4),clip=fitz.Rect(.694*w,.799*h,.847*w,.834*h))
    a.imshow(np.frombuffer(z.samples,dtype=np.uint8).reshape((z.height,z.width,-1)));a.set_axis_off()
    fig.text(.335,.626,'Знак в приложении 18',size=11,color=dk,weight='bold')
    fig.text(.335,.506,'Лесные и зимние дороги\nЭстония, 1935',color=grey,fontsize=10.4,linespacing=1.5)
    a=fig.add_axes([.527,.516,.434,.314])
    c=np.array([640847,6597785])
    shade(a,'S',c,139,79)
    alpha='#984512';teal='#056c73'
    for k in (cline,road0[5100625],road0[5104314],road0[5107314],road0[5076433]):
        a.plot(*(np.asarray(k.coords)-c).T,c=teal,lw=1.7)
    for k in (cross31(),corner31()):
        a.plot(*(np.asarray(k.coords)-c).T,c=alpha,lw=2.1,ls='--',path_effects=halo)
    for k in S+['T68']:
        p=known[k]-c
        a.scatter(*p,s=22,color=dk,zorder=5,ec='white',linewidth=.75)
        off={'E':[-7,6],'T68':[-14,6],'F':[12,0],'A':[-11,-2]}.get(k,[9,4])
        a.text(*(p+off),k,ha='center',va='center',color=dk,weight='bold',size=10.5,path_effects=halo)
    a.legend(handles=[Line2D([],[],color=teal,label='ETAK'),Line2D([],[],color=alpha,ls='--',label='План лесничества')],
              fontsize=10.5,loc='upper left',framealpha=.95)
    fig.text(.038,.480,'Привязка по точкам границы леса. Развилка на старом плане в 8 м от нынешнего перекрёстка. Отдельные линии могли попасть на план позже.',size=11.6,color=grey)
    title(.037,.423,'То же место в пяти источниках',17)
    mnames=['1948','1961','2002','2013','2014']
    for i,k in enumerate(mnames):
        x=.037+i*.188
        a=fig.add_axes([x,.143,.174,.221])
        title(x,.373,k)
        if i<=2:
            raw(a,('bmap-'+['nltopo_vanem_25T','nltopo_uuem_25T','pk_trykk'][i]+'.png'),(273,313,563,603))
        else:
            raw(a,'trail-'+('2013aero' if i==3 else '2014asulad')+'.png',(114,282,1042,1210))
    fig.text(.037,.107,'Внизу квадраты 232 × 232 м в исходной привязке. Север вверху. На снимке 2013 года земля почти целиком под кронами.',fontsize=11.6,color=grey)
    fig.text(.037,.049,'Rahvusarhiiv, ERA.63.29.481, л. 3   ·   DIGAR 236738, с. 71 файла   ·   Maa- ja Ruumiamet, листы o3517gb и 6494, ортофото, LAZ',fontsize=10.5,color=grey)
    fig.savefig(F/'trail.jpg',dpi=180,pil_kwargs=dict(quality=94,subsampling=0))
if __name__=='__main__':plot()
