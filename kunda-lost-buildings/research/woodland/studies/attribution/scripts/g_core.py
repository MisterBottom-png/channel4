"""Проверка реальности малого углубления в G на независимых лазерных проходах.
Центр выбран по 2021. Ранний контроль на 0,38 м и чувствительность ±0,12 м.
"""
from pit_g import *
def corestep():
    data=[];inside=[]
    for st in dates:
        z=cloud('597640',st)
        east=z['x'].astype(float)+float(z['x0'])-xy['G'][0]
        north=z['y'].astype(float)+float(z['y0'])-xy['G'][1]
        sub=(np.hypot(east,north)<=5)&((z['c']==2)|(z['c']==8))
        p=np.c_[east[sub],north[sub],z['z'][sub],z['p'][sub],z['c'][sub]]
        ss=p[:,:2]@v-2;rr=p[:,:2]@n
        for radius in [.26,.38,.50]:
            a=np.hypot(ss,rr)<radius
            # Соседи на той же продольной полосе, не захватывать склоны.
            b=(abs(rr)<radius)&(ss> -1.65)&(ss<-.72)
            c=(abs(rr)<radius)&(ss<1.65)&(ss>.72)
            def value(t):
                return np.median(p[t,2])if t.any()else np.nan
            q=value(a);d1=value(b);d2=value(c)
            data.append([st,radius,int(a.sum()),int(b.sum()),int(c.sum()),q,d1,d2,min(d1,d2)-q if b.any()and c.any()else np.nan,len(np.unique(p[a,3]))])
        for i in np.flatnonzero(np.hypot(ss,rr)<.51):
            inside.append([st,*p[i,:3],ss[i],rr[i],int(p[i,3]),int(p[i,4])])
    out('G-centre.csv',data,'scan radius_m middle_n west_n east_n middle_z west_z east_z below_both_m swaths')
    out('G-centre-points.csv',inside,'scan east_of_G north_of_G z x_to_small_hollow y_to_small_hollow swath class')
if __name__=='__main__':corestep()
