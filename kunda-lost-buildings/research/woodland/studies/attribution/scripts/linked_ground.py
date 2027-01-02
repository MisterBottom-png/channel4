"""Проверка того, какие ходы вообще видны в рельефе. Извлечение только грунта общего разрешения."""
from area_grid import *
# Квадраты 280 х 280 м и припуск для обработки краёв. Взяты центры участков, не выбираем по результату.
wr=140
locations={'10':(287368,6645271),'14':(287378,6644956),'15':(287612,6644728),
    '21':(287164,6645514),'24':(286787,6646012),'35':(289160,6646344),
    '42':(287809,6644987),'43':(288239,6645874),'44':(288555,6645538),
    'S1':(292830,6649040),'S2':(292476,6648327),
    'N':(640460,6598310),'Ю':(640832,6597772)}
def filink(tile):
    part=2 if tile in ('K3443A1','K3443A3')else 1
    return f'https://www.nic.funet.fi/index/geodata/mml/laserkeilaus/2008_latest/2011/K344/{part}/{tile}.laz'
def filaz(tile):
    src=las/(tile+'.laz')
    if not src.is_file():fetch(filink(tile),src)
    return src
def prepare():
    lens=[];srcs=[]
    pts=defaultdict(list)
    for tile in ('K3443A2','K3443A3','K3443A4','K3443D1'):
        f=filaz(tile)
        with laspy.open(f)as src:
            a,b=src.header.mins[:2],src.header.maxs[:2]
            ls=[k for k,p in locations.items()if ((p>=a-180)&(p<=b+180)).all()]
            srcs.append([f.name,src.header.point_count,f.stat().st_size,digest(f),filink(tile)])
            print(tile,ls,flush=True)
            for block in src.chunk_iterator(600000):
                x,y=np.asarray(block.x),np.asarray(block.y)
                ok=block.classification==2
                for m in ls:
                    ex,ny=locations[m]
                    s=ok&(abs(x-ex)<180)&(abs(y-ny)<180)
                    if s.any():pts[m].append(np.c_[x[s],y[s],np.asarray(block.z)[s]])
    for m in pts:
        g=np.concatenate(pts[m])
        np.savez(C/('link2-'+m+'.npz'),p=g)
    for k in locations:
        for y in (years if k in ('N','Ю')else [2011]):
            p=readpts(k,y);p=p[(abs(p[:,:2]-locations[k])<wr).all(1)]
            lens.append([k,*locations[k],y,len(p),len(p)/(wr*2)**2])
    out('net-inputs.csv',srcs,'file count bytes sha256 url')
    out('net-areas.csv',lens,'id e n year raw_ground m2')
def readpts(k,y):
    if k in ('N','Ю'):p=points(cloud(clusters[int(k=='N')],f'{y}_madal'),(2,))
    else:p=np.load(C/('link2-'+k+'.npz'))['p']
    return p
def cutgrid(k,y,goal=0,seed=5):
    p=readpts(k,y)
    # Случайно прореживаем модель Кунда до средней плотности финских площадок.
    if goal:
        den=len(p[(abs(p[:,:2]-locations[k])<wr).all(1)])/(wr*2)**2
        rng=np.random.default_rng(seed)
        p=p[rng.uniform(size=len(p))<goal/den]
    size=wr+24
    u=np.arange(-2*size,2*size+1)*.5
    near=cKDTree(p[:,:2])
    x,y=locations[k]
    z,d=idw(p,np.stack(np.meshgrid(u+x,u+y),axis=-1),near)
    return z.astype('f'),d.astype('f')
if __name__=='__main__':prepare()
