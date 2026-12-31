"""Makes src/drummers.blood from the Groove MIDI Dataset (Google LLC, CC BY 4.0).

Get groove-v1.0.0-midionly.zip from https://magenta.tensorflow.org/datasets/groove, unpack it, then:
    pip install mido numpy
    python3 tools/drummers.py path/to/groove > src/drummers.blood
Only the training part of the dataset goes in. The rest is left for testing.
"""
import collections, csv, sys
import mido
import numpy as np

B = sys.argv[1] + '/'
M = {36: 'K', 38: 'S', 40: 'S', 37: 'S', 48: 'T1', 50: 'T1', 45: 'T2', 47: 'T2', 43: 'T3', 58: 'T3', 46: 'O', 26: 'O',
     42: 'H', 22: 'H', 44: 'P', 49: 'C', 55: 'C', 57: 'C', 52: 'C', 51: 'R', 59: 'R', 53: 'R'}
G = []
for r in csv.DictReader(open(B + 'info.csv')):
    if r['time_signature'] != '4-4': continue
    m = mido.MidiFile(B + r['midi_filename']); t = 0; ev = []
    for msg in mido.merge_tracks(m.tracks):
        t += msg.time
        if msg.type == 'note_on' and msg.velocity > 0 and msg.note in M:
            ev.append((t * 96 / m.ticks_per_beat, M[msg.note], msg.velocity))
    G.append(dict(r, ev=ev))

# Two-bar grooves: K kick, S snare, H closed hat or ride, O open hat. Keep the most typical ones.
MAP={'hiphop':0,'funk':1,'neworleans':1,'gospel':1,'soul':2,'rock':3,'pop':3,'punk':3,'dance':4,'latin':5,'afrocuban':5,'afrobeat':5,'highlife':5,'reggae':6}
NAMES=['Hip-hop','Funk','Soul','Rock','Disco','Latin','Reggae']
CAP=[70,80,50,80,36,64,20]
def windows(split):
    W=[]
    for pi,r in enumerate(G):
        s=r['style'].split('/')[0]
        if r['beat_type']!='beat' or s not in MAP or (r['split']=='train')!=(split=='train') or not r['ev']: continue
        ev=np.array([t for t,_,_ in r['ev']]);bars=int(ev[-1]//384)
        for b in range(0,bars-1):
            X=[(t-b*384,p,v) for t,p,v in r['ev'] if b*384-10<=t<(b+2)*384-10]
            if not X: continue
            d=np.array([t-12*round(t/12) if p in('H','R') else t-24*round(t/24) for t,p,_ in X])
            lag=np.median(d); 
            if abs(lag)>7: continue
            Y=[]
            for t,p,v in X:
                t-=lag;p={'R':'H'}.get(p,p)
                Y.append((t,p,v))
            hats=[y for y in Y if y[1] in 'HO'];K=[y for y in Y if y[1]=='K'];S=[y for y in Y if y[1]=='S'and y[2]>=50]
            if any(y[1][0] in 'TC' for y in Y): continue
            if len(hats)<6 or len(K)<2 or len(S)<2 or len(hats)>40: continue
            res=np.array([abs(t-12*round(t/12)) for t,p,_ in Y])
            if (res>4.5).mean()>.12: continue
            W.append(dict(style=MAP[s],bpm=int(r['bpm']),perf=pi,ev=[(t,p,v) for t,p,v in Y if p in 'KSHO']))
    return W
def vec(w):
    z=np.zeros((5,32),np.float32)
    for t,p,v in w['ev']:
        s=int(round(t/24))%32
        if p=='S' and v<50: z[4,s]=.5
        else: z['KSHO'.index(p),s]=1
    return z.ravel()
def pick():
    W=windows('train');out=[]
    for st in range(7):
        A=[w for w in W if w['style']==st];V=np.array([vec(w) for w in A]);n=len(A)
        if n>2500:
            i=np.random.RandomState(1).permutation(n)[:2500];A=[A[j] for j in i];V=V[i];n=2500
        D=((V[:,None]-V[None])**2).sum(2) if n<1300 else np.array([((V-v)**2).sum(1) for v in V])
        near=np.exp(-D/6);cov=np.zeros(n);use=[]
        for _ in range(min(CAP[st],n)):
            g=np.maximum(near,cov).sum(1);g[use]=-1;b=int(g.argmax());use.append(b);cov=np.maximum(cov,near[b])
        out+=[A[b] for b in use];print(NAMES[st], n, len(use), 'covered %.2f' % cov.mean(), file=sys.stderr)
    return out

def fills():
    F = []
    for r in G:
        s = r['style'].split('/')[0]
        if r['beat_type'] != 'fill' or s not in MAP or r['split'] != 'train' or not r['ev']: continue
        lag = np.median([t - 12 * round(t / 12) for t, _, _ in r['ev']])
        for b in range(int(r['ev'][-1][0] // 384) + 1):
            X = [(min(max(t - lag - b * 384, 0), 383), p, v) for t, p, v in r['ev'] if b * 384 - 10 <= t - lag < (b + 1) * 384 - 10]
            D = [t for t, p, _ in X if p[0] in 'ST']
            if len(D) < 4 or len(X) > 40 or sum(t >= 288 for t in D) < 2: continue
            F.append(dict(style=MAP[s], bpm=int(r['bpm']), ev=[('KSHO'.index(p) if p in 'KSHO' else 2 if p == 'R' else 3 + int(p[1]), t, v) for t, p, v in X if p not in 'PC']))
    V = []
    for f in F:
        z = np.zeros((3, 32))
        for p, t, v in f['ev']:
            if p == 1 or p > 3: z[0 if p == 1 else 1 if p < 6 else 2, int(round(t / 12)) % 32] = 1
        V.append(z.ravel())
    V = np.array(V); cov = np.zeros(len(V)); use = []
    near = np.exp(-((V[:, None] - V[None]) ** 2).sum(2) / 5)
    for _ in range(110):
        g = np.maximum(near, cov).sum(1); g[use] = -1
        b = int(g.argmax()); use.append(b); cov = np.maximum(cov, near[b])
    print('fills', len(F), len(use), file=sys.stderr)
    return [F[i] for i in use]

c = lambda x, n=1: ''.join(chr(48 + (int(x) >> 6 * (n - 1 - i) & 63)) for i in range(n)).replace('\\', '\\\\')
def hit(p, t, v, size): return c((p * 8 + min(v * 8 // 128, 7)) * 768 + min(max(int(round(t)), 0), size - 1), 3)

L = pick(); F = fills()
print("""/// Real drummers. Made by tools/drummers.py: do not edit by hand.
///
/// From the Groove MIDI Dataset by Google LLC, under the Creative Commons Attribution 4.0 licence
/// (https://creativecommons.org/licenses/by/4.0/), shortened and rewritten for this program. Jon Gillick,
/// Adam Roberts, Jesse Engel, Douglas Eck and David Bamman, "Learning to Groove with Inverse Sequence
/// Transformations", ICML 2019. https://magenta.tensorflow.org/datasets/groove
///
/// Numbers are written with 64 signs that start at "0". A groove is two bars: style, tempo / 4, two
/// signs for the player, six for the squares with a kick, six with a snare, the number of hits on
/// hats and quiet snares, then three signs a hit. A fill is one bar: style, tempo / 4 and its hits. A
/// hit is (part * 8 + strength) * 768 + tick. Parts: 0 kick, 1 snare, 2 hat, 3 open hat, 4 to 6 toms.
namespace beatpad
""")
print('pub const GROOVES: [str; %d] = [' % len(L))
for w in L:
    k = s = 0; busy = 0
    for t, p, v in w['ev']:
        at = int(round(t / 24)) % 32
        if p == 'K': k |= 1 << at
        elif p == 'S' and v >= 50: s |= 1 << at
        else: busy += 1
    print('    "' + c(w['style']) + c(min(w['bpm'] // 4, 63)) + c(w['perf'], 2) + c(k, 6) + c(s, 6) + c(min(busy, 63)) + ''.join(hit('KSHO'.index(p), t, v, 768) for t, p, v in sorted(w['ev'])) + '",')
print(']\n\npub const FILLS: [str; %d] = [' % len(F))
for f in F: print('    "' + c(f['style']) + c(min(f['bpm'] // 4, 63)) + ''.join(hit(p, t, v, 384) for p, t, v in sorted(f['ev'], key=lambda x: x[1])) + '",')
print(']\n')
# Where hits usually fall in a bar (in tenths of a bit; higher is rarer), and how hard they are, 1 to 100.
n = np.ones((3, 16)) * 5; f = np.zeros((3, 16))
for r in G:
    if r['split'] != 'train' or r['beat_type'] != 'beat' or r['style'].split('/')[0] not in MAP: continue
    lag = np.median([t - 24 * round(t / 24) for t, _, _ in r['ev']])
    for t, p, v in r['ev']:
        if p == 'S' and v < 50 or p not in 'KSHOR': continue
        q = 'KS'.find(p) if p in 'KS' else 2; at = int(round((t - lag) / 24)) % 16
        n[q, at] += 1; f[q, at] += v
cost = -10 * np.log2(n / n.sum(1, keepdims=True)); cost -= cost.min(1, keepdims=True)
hard = f / n; hard = hard * 100 / hard.max(1, keepdims=True)
for name, z, doc in (('RARE', cost, 'How unusual a square is for a kick, a snare and a hat, in tenths of a bit.'), ('HARD', hard, 'How hard each square is usually hit, next to the hardest one.')):
    print('/// ' + doc + '\npub const %s: [[i32; 16]; 3] = [' % name)
    for row in z: print('    [' + ', '.join(str(int(round(x))) for x in row) + '],')
    print(']\n')
