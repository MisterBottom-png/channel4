"""What stands at a point today? python3 at.py E N [E N ...]  -> ETAK buildings within 18 m + building-register entries near."""
import sys, json
from shapely.geometry import shape, Point
S='/tmp/claude-0/s/683972018912/scratchpad/'
et=json.load(open(S+'vec/e_401_hoone_ka.json'))['features']
G=[(shape(f['geometry']),f['properties']) for f in et]
ehr=json.load(open('/home/user/channel4/kunda-lost-buildings/data/ehr_kunda.json'))
def flat(c):
    if isinstance(c,(int,float)): return []
    if c and isinstance(c[0],(int,float)): return [c[:2]]
    o=[]
    for x in c: o+=flat(x)
    return o
B={}
def walk(o):
    if isinstance(o,dict):
        if 'ehrCode' in o: B[o['ehrCode']]=o
        for v in o.values(): walk(v)
    elif isinstance(o,list):
        for v in o: walk(v)
walk(ehr)
E=[]
for code,b in B.items():
    g=b.get('geometry')
    try:
        if isinstance(g,str): g=json.loads(g)
        gg=g.get('geometry',g) if g else None
        pts=flat(gg['coordinates']) if gg else []
    except Exception: pts=[]
    if pts:
        cx=sum(p[0] for p in pts)/len(pts); cy=sum(p[1] for p in pts)/len(pts)
        E.append((cx,cy,b))
a=sys.argv[1:]
for i in range(0,len(a),2):
    e,n=float(a[i]),float(a[i+1]); p=Point(e,n)
    print("== %d/%d"%(e,n))
    for g,pr in G:
        d=g.distance(p)
        if d<18: print("   ETAK d=%2d %s | %s | %dm2 | ehr %s | h=%s"%(d,pr['tyyp_tekst'],pr.get('ads_lahiaadress'),g.area,pr.get('ehr_gid'),pr.get('korgus_m')))
    for cx,cy,b in E:
        d=((cx-e)**2+(cy-n)**2)**0.5
        if d<25: print("   EHR  d=%2d %s | %s | %s | first use %s | %s m2 | %s"%(d,b.get('buildingName'),b.get('buildingAddress'),b.get('buildingState'),b.get('firstUseDate'),b.get('underArea'),b.get('purposeOfUse')))
