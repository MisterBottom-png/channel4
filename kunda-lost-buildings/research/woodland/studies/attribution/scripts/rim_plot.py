"""Проверка направления по равным полосам, на одних осях для обеих групп."""
from oj import *
import matplotlib.pyplot as plt
ink='#163b3e';paper='#f7f6f1';teal='#00635b';hot='#bd3d18';blue='#244799';grey='#63747a'
def chart(f,pos,title,sz=13):
    a=f.add_axes(pos,facecolor=paper)
    a.set_title(title,loc='left',size=sz,color=ink,weight='bold',pad=10)
    a.spines['top'].set_visible(False);a.spines['right'].set_visible(False)
    a.spines['bottom'].set_color(grey);a.spines['left'].set_color(grey)
    a.tick_params(axis='both',labelsize=9,colors=ink)
    a.grid(axis='y',color='#d9e0db',lw=.8,zorder=-2)
    return a
def make():
    f=plt.figure(figsize=(13,13.3),facecolor=paper)
    f.text(.055,.949,'Как меняется выход, если учесть его ширину',size=22,color=ink,weight='bold')
    f.text(.055,.915,'Вверху  ·  разность высот двух порогов на противоположных сторонах ямы, в сантиметрах.',size=12,color=ink)
    data0=dt('rim-slope')
    for j,k in enumerate(['N2','L2']):
        a=chart(f,[.072+.48*j,.696,.385,.157],k+'   /   '+('19° и 197°'if j==0 else'около 25° и 208–237°'))
        for y,c in zip(years,[blue,hot]):
            q=[r for r in data0 if r['id']==k and r['year']==str(y)]
            a.plot([float(t['slope_fraction'])for t in q],[100*float(t['z2_minus_z1_m']) for t in q],lw=2.8,c=c,label=str(y))
        a.axhline(0,color=ink,lw=1.1);a.set_xlim(0,1.);a.set_ylim(-6,15)
        a.set_xticks([0.,.5,1.],['Без склона','50%','С уклоном'])
        a.text(.03,10.9 if not j else 5.3,'Северная сторона ниже',color=ink,size=9)
        a.text(.03 if j else .51,-4.45,'Южная ниже',color=ink,size=9)
        if not j:a.legend(loc='upper right',frameon=False)
    f.text(.055,.626,'Поперёк полосы 2,4 м  ·  самый низкий доступный порог над местным фоном, см',color=ink,weight='bold',size=14)
    a=chart(f,[.071,.432,.881,.166],'')
    rows=dt('rim-band')
    for j,k in enumerate(N+L+S):
        v=next(r for r in rows if r['id']==k and r['slope_removed']=='1'and r['width_m']=='2.4')
        z=np.array([float(v[n])for n in ('p10','med','p90')])*100
        c=blue if k in N else hot if k in L else teal
        a.vlines(j,z[0],z[2],lw=3.1,color=c,zorder=3)
        a.scatter(j,z[1],s=45,color=c,lw=1,edgecolor=paper,zorder=4)
    a.axhline(0,lw=1,color=grey);a.set_xlim(-.6,j+.6)
    a.set_xticks(range(len(N+L+S)),N+L+S)
    f.text(.071,.376,'Точка — медиана. Отрезок — от 10-го до 90-го процентиля по 58 вариантам. Разрядка через 4°.\nВарианты одних данных зависимы. Обозначение входа по такому порогу было бы преждевременным.',size=11,color=ink,linespacing=1.38)
    table=dt('rim-strip-profiles')
    paths=dt('rim-detail')
    for j,k in enumerate(['N3','L2','F']):
        h=next(v['angle']for v in paths if v['path']=='полоса' and v['year']=='2021' and v['id']==k)
        a=chart(f,[.071+.309*j,.111,.258,.18],k+'   /   полоса 1 м   ·   '+str(int(float(h)))+'°')
        q=[r for r in table if r['id']==k and r['year']=='2021' and r['path']=='полоса']
        x=[float(r['r_m'])for r in q]
        for q0 in ['flank1_g','flank2_g','g']:
            a.plot(x,[float(r[q0])for r in q],c=grey if q0!='g'else [blue,hot,teal][j],lw=1.2 if q0!='g'else 3.)
        a.set_ylim(-1.90,1.05);a.set_xlim(0,11.4);a.axhline(0,color=ink,lw=1,ls='--')
        a.axvline(8.5,color=grey,lw=1.,ls=':');a.set_xticks([0,2,4,6,8,10])
    f.text(.071,.036,'Внизу  ·  от дна к краю, метры вдоль пути и по высоте. Пунктир — местный уклон, серые линии — в 1,5–2,5 м по бокам.\nMaa- ja Ruumiamet, LAZ 597640 и 598640, плотная съёмка 2019 и 2021 годов. Внизу показано состояние в 2021-м.',color=ink,size=10.4,linespacing=1.4)
    f.savefig(F/'rim.png',dpi=151);plt.close(f)
if __name__=='__main__':make()
