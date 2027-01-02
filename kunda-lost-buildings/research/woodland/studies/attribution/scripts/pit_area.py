"""Глубина и площадь 25 ям и трёх ям 1957 года одним способом, съёмка 2021_madal. OJ_WORK как в geology.py."""
import csv,os,laspy,numpy as np
from pathlib import Path
from concurrent.futures import ProcessPoolExecutor as PE
H=Path(__file__).resolve().parents[1];W=os.environ['OJ_WORK']+'/laz/'
R=[(r['id'],float(r['E_m']),float(r['N_m']))for r in csv.DictReader(open(H/'tables/index75.csv',encoding='utf-8-sig'))if r['main']=='1']
K=[('K4',639783.1,6598998.3),('K5',639788.2,6598987.8),('K7',639877.2,6598887.3)]
def one(s):
    L=[q for q in(K if s=='598639'else R)];Q={q[0]:[]for q in L}
    with laspy.open(W+s+'_2021_madal.laz',laz_backend=laspy.LazBackend.Lazrs)as r:
        for c in r.chunk_iterator(3000000):
            m=np.asarray(c.classification)==2;x,y,z=np.array(c.x)[m],np.array(c.y)[m],np.array(c.z)[m]
            for i,e,n in L:
                j=(abs(x-e)<12)&(abs(y-n)<12)
                if j.any():Q[i].append(np.c_[x[j]-e,y[j]-n,z[j]])
    o=[]
    for i,e,n in L:
        if not Q[i]:continue
        q=np.concatenate(Q[i]);d=np.hypot(q[:,0],q[:,1]);f=q[(d>8)&(d<11.5)]
        if len(f)<50:continue
        b=np.linalg.lstsq(np.c_[f[:,:2],np.ones(len(f))],f[:,2],rcond=None)[0];k=q[d<8];h=k[:,2]-np.c_[k[:,:2],np.ones(len(k))]@b
        def area(t):return len(np.unique((k[h<t,:2]*2).round(),axis=0))/4
        o.append((i,round(-np.percentile(h,.1),2),area(-.2),area(-.4)))
    return o
if __name__=='__main__':
    with PE(3)as e:O=sum(e.map(one,('598639','598640','597640')),[])
    with open(H/'tables/pit-area.csv','w',encoding='utf-8',newline='')as f:
        w=csv.writer(f,lineterminator='\n');w.writerow(['яма','глубина_м','площадь_ниже_0,2_м2','площадь_ниже_0,4_м2']);w.writerows(O)
    for o in O:print(*o)
