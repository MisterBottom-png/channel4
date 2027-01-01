"""Planpause a, NARA T314-1018, object 65. Pixel positions in the upright JPEG after a clockwise quarter-turn. East and north in metres (L-EST97)."""
from pathlib import Path
import numpy as np, csv
d=Path(__file__).parent/'data'
def load(name):
 with (d/name).open(encoding='utf-8-sig') as f:return list(csv.DictReader(f))
def save(name,lines):
 with (d/name).open('w',newline='',encoding='utf-8-sig') as f:csv.writer(f).writerows(lines)
def cols(data,names):return np.array([[float(r[k]) for k in names.split()]for r in data])
def hom(x):return np.c_[x,np.ones(len(x))]
def fromEW(x):return (x+.5)*[8,-8]+[632000,6606000]
def toEW(x):return (x-[632000,6606000])/[8,-8]-.5
ties=load('tie65.csv'); A=cols(ties,'ax ay'); L=fromEW(cols(ties,'ewx ewy'))
pits=load('centres.csv');P=cols(pits,'easting northing')
def fit(ii):
 return np.c_[np.linalg.lstsq(hom(A[ii]),L[ii],rcond=None)[0],[0,0,1]]
def err(Z):return np.linalg.norm(Z,axis=1)
def proj(p,M):return (hom(p)@M)[:,:2]
def rms(t):return np.sqrt(np.mean(t**2))
M=fit(slice(None));U=proj(P,np.linalg.inv(M))
e=err(proj(A,M)-L)
loo=np.stack([fit(np.arange(len(A))!=i) for i in range(len(A))])
cross=err(np.array([proj(A,m)[j] for j,m in enumerate(loo)])-L)
far=fit(np.array([i not in (4,5) for i in range(len(A))]))
save('residual65.csv',[['name','in_fit_m','withheld_m']]+[[r['name'],round(a,2),round(b,2)] for r,a,b in zip(ties,e,cross)])
print('RMSE fit',rms(e),'LOO',rms(cross),'median',np.median(cross),'max',cross.max(),'m/px',np.linalg.norm(M[:2,:2],axis=1))
lines={
 'a_path':[(752,1039),(763,1054),(743,1067),(744,1107),(751,1160),(764,1206),(783,1222),(800,1259),(816,1310),(831,1339),(845,1359),(861,1388),(885,1414),(923,1443),(934,1458),(943,1476)],
 'a_road':[(651,1356),(690,1364),(748,1391),(795,1408),(821,1428),(843,1440),(898,1453),(943,1476),(991,1488),(1043,1502),(1063,1513),(1126,1487),(1208,1469)],
 'ew_path':[(970,621),(970,636),(953,653),(959,698),(965,728),(984,783),(1000,795),(1018,833),(1030,863),(1050,900),(1066,923),(1080,941),(1100,961),(1119,981),(1140,999),(1141,1009)],
 'ew_road':[(917,924),(964,943),(1000,952),(1029,965),(1036,974),(1046,980),(1101,992),(1141,1009),(1177,1018),(1246,1034)]}
def dist(path):
 c=path[:-1];v=path[1:]-c;z=P[:,None,:]-c
 t=np.clip((z*v).sum(2)/(v*v).sum(1),0,1)
 return np.linalg.norm(z-v*t[:,:,None],axis=2).min(1)
def apply(k,m=M):
 x=np.array(lines[k]);return dist(fromEW(x) if k.startswith('ew') else proj(x,m))
save('lines65.csv',[['feature','x','y']]+[[k,*xy] for k,line in lines.items() for xy in line])
save('matrix65.csv',[['east','north','homogeneous'],*M])
save('sites65.csv',[['id','ax','ay','ewx','ewy',*lines,'path_omit_local','road_omit_local','shift_omit_local']]+[[r['id'],*v] for r,v in zip(pits,np.round(np.c_[U,toEW(P),*[apply(k) for k in lines],apply('a_path',far),apply('a_road',far),err(proj(U,far)-P)],2))])
