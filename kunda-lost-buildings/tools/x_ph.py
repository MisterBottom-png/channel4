import json,re,sys
sys.path.insert(0,'/home/user/channel4/kunda-lost-buildings/tools')
from geo import to_lest
d=json.load(open('/home/user/channel4/kunda-lost-buildings/research/photos.json'))
pat=re.compile(sys.argv[1],re.I)
lim=int(sys.argv[2]) if len(sys.argv)>2 else 40
n=0
for i,x in enumerate(d):
    t=x["title"]+" "+" ".join(x["shows"])
    if not pat.search(x["title"]): continue
    n+=1
    if n>lim: continue
    c=x["coords"]; en=""
    if c:
        e,nn=to_lest(c[0],c[1]); en="%d/%d az%s"%(e,nn,("%d"%x["azimuth"]) if x["azimuth"] is not None else "-")
    print("p%d | %s | %s | %s | %s"%(i,(x["date"] or "")[:12],x["title"][:95].replace("\n"," "),en,x["holder"][:12]))
print("total",n)
