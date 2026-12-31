"""Slakh answer key check, made after the test. Counts false hits that fall within
50 ms of a drum the key left out (toms, congas, shakers, tambourine and so on) and
finds songs whose notes are shifted in time. usage: key.py OUT CONFIRM_OUT MIDI_FOLDER"""
import json,glob,mido,bisect,sys
A=[r for f in glob.glob(sys.argv[1]+'/strict-*.json') for r in json.load(open(f))['rows'] if r['set']=='slakh'];B=[r for f in glob.glob(sys.argv[2]+'/strict-*.json') for r in json.load(open(f))['rows'] if r['set']=='slakh']
near=lambda l,x,w=.05:(lambda i:any(0<=q<len(l) and abs(l[q]-x)<=w+1e-9 for q in(i-1,i)))(bisect.bisect(l,x))
KEY={35,36,38,40,42,44,46,49,51,52,53,55,57,59}
def match(t,e,tol=.05):
    i=j=0;b=set()
    while i<len(t) and j<len(e):
        x=e[j]-t[i]
        if abs(x)<=tol+1e-9:b.add(j);i+=1;j+=1
        elif x<0:j+=1
        else:i+=1
    return b
def offset(r):
    # Shift of the notes that fits each detector's own hits best, all drums together.
    o={}
    for a in ('t6','strict'):
        best=max(((sum(len(match([x+d/100 for x in r['truth'][k]],r['est'][a][k],.03)) for k in range(3)),-abs(d),d) for d in range(-40,41)));zero=sum(len(match(r['truth'][k],r['est'][a][k],.03)) for k in range(3));o[a]=(best[2]*10,best[0],zero)
    return o
extra={}
for r in A+B:
    t=0;l=[]
    for m in mido.MidiFile(glob.glob(f'{sys.argv[3]}/**/{r["clip"]}/all_src.mid',recursive=True)[0]):
        t+=m.time
        if m.type=='note_on' and m.velocity and m.channel==9 and m.note not in KEY:l.append(t)
    extra[r['clip']]=l
shift=[]
for r in A+B:
    o=offset(r)
    if any(abs(v[0])>30 and v[1]>1.3*v[2]+20 for v in o.values()):shift.append(r['clip']);print('shifted?',r['clip'],o)
for n,R in (('songs 1-30',A),('songs 31-60',B)):
    for a in R[0]['est']:
        raw=perc=sh=0;f=c=w=0
        for r in R:
            for k in range(3):
                T=sorted(r['truth'][k]);E=sorted(r['est'][a][k]);b=match(T,E);left=[x for j,x in enumerate(E) if j not in b];g=match(sorted(r['soft'][k]),left);left=[x for j,x in enumerate(left) if j not in g]
                raw+=len(left)
                if r['clip'] in shift:sh+=len(left);continue
                p=sum(near(extra[r['clip']],x) for x in left);perc+=p;f+=len(b);w+=len(T);c+=len(left)-p
        print(n,a.ljust(9),'false as reported',raw,'| in shifted songs',sh,'| on toms, congas, shakers and so on',perc,'| left',c,'found',f,'of',w)
