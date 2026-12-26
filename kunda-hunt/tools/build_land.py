"""Mark the ground that walks keep out of, and close the paths that lead through it.
Usage: python3 build_land.py FENCES_DIR ETAK_DIR ROADS_IN PUBLIC_DIR      (needs shapely)
ROADS_IN is roads.json as build_now.mjs made it. Writes PUBLIC_DIR/roads.json and PUBLIC_DIR/land.json.

Keep out: house yards, small house plots, work yards, and ground that a fence closes in.
The state map leaves out most fences around homes, so every house yard counts as fenced.
Public roads stay open. A closed piece of path has 10 added to its surface number."""
import json, math, os, sys
from shapely import set_precision
from shapely.geometry import LineString, Point, Polygon, shape
from shapely.ops import substring, unary_union
from shapely.strtree import STRtree
FEN, ETAK, ROADS, OUT = sys.argv[1:5]; E0, N0, E1, N1 = 626000, 6582000, 661000, 6607000
rd = lambda d, n: [(f['p'], shape(f['g']).buffer(0) if 'olygon' in f['g']['type'] else shape(f['g'])) for f in json.load(open(os.path.join(d, n + '.json')))]
parts = lambda g: [k for k in getattr(g, 'geoms', [g]) if not k.is_empty]
yards, plots, fences, houses, bars = rd(FEN, 'e_302_ou_a'), rd(FEN, 'ky_kehtiv'), rd(FEN, 'e_405_piire_j'), rd(ETAK, 'e_401_hoone_ka'), rd(FEN, 'e_505_liikluskorralduslik_rajatis_j')

# the walking network
raw = json.load(open(ROADS)); nodes, x, y = [], 0, 0
for i in range(0, len(raw['nodes']), 2): x += raw['nodes'][i]; y += raw['nodes'][i + 1]; nodes.append((x / 2, y / 2))
edges = []
for q in raw['edges']:
    if q[3] >= 10: sys.exit('ROADS_IN already has closed paths: make it again with build_now.mjs')
    a, b = q[0], q[0] + q[1]; X, Y = round(nodes[a][0] * 2), round(nodes[a][1] * 2); p = [nodes[a]]
    for k in range(7, len(q), 2): X += q[k]; Y += q[k + 1]; p.append((X / 2, Y / 2))
    p.append(nodes[b]); edges.append((a, b, q[2:7], LineString([(E0 + u, N1 - v) for u, v in p])))

private = [(p, g) for p, g in plots if p['omvorm'] in ('Eraomand', 'Segaomand')]; tpriv = STRtree([g for _, g in private])
road_land = [g for p, g in plots if p['siht1'] in ('TRANSPORDIMAA', 'ULDKASUTATAV_MAA') and p['omvorm'] not in ('Eraomand', 'Segaomand')]
home = [g for p, g in yards if p['tyyp_tekst'] == 'Eraõu']; work = [g for p, g in yards if p['tyyp_tekst'] != 'Eraõu']; thome = STRtree(home)
dwell = [g for p, g in houses if p['tyyp_tekst'].startswith('Elu')]; tdwell = STRtree(dwell); allb = [g for _, g in houses]; tall = STRtree(allb)
real = [g for p, g in fences if p['tyyp_tekst'] != 'Kiviaed']      # old stone walls between fields do not close anything
small = []
for p, g in private:
    hs = [dwell[i] for i in tdwell.query(g, 'intersects') if dwell[i].intersection(g).area > .5 * dwell[i].area]
    if max([h.area for h in hs], default=0) > 250: continue        # blocks of flats, schools, shops
    if p['siht1'] == 'ELAMUMAA' and (p['pindala'] or 1e9) <= 3000 and len(tall.query(g, 'intersects')): small.append(g); continue
    small += [h.buffer(25).intersection(g) for h in hs if not len(thome.query(h, 'intersects'))]
ring = unary_union([g.buffer(6) for g in real] + [allb[i].buffer(1) for i in {int(i) for g in real for i in tall.query(g.buffer(6), 'intersects')}])
closed = [k for r in parts(ring) for hole in r.interiors for k in parts(Polygon(hole).buffer(6)) if k.area > 300]
public = unary_union([g.buffer(1.5) for g in road_land] + [l.buffer(5) for _, _, q, l in edges if q[0] <= 3])
def tidy(gs, least): return [k for k in parts(set_precision(unary_union(gs).difference(public).buffer(-1.5).buffer(1.5).simplify(.8), .5)) if k.geom_type == 'Polygon' and k.area >= least]
H = tidy(home + small, 120); W = [k for g in parts(unary_union(tidy(work + closed, 200)).difference(unary_union(H))) for k in [g] if g.area > 150]

# close the paths
keep = H + W; tkeep = STRtree([g.buffer(-1.5) for g in keep]); kb = [g.buffer(-1.5) for g in keep]; tf = STRtree(real); gates = [(p['toke_tekst'], g) for p, g in bars if p['tyyp_tekst'] == 'Sõidutakistus']; tg = STRtree([g for _, g in gates])
inpriv = lambda pt: len(tpriv.query(pt, 'intersects')) > 0
N = [(E0 + a, N1 - b) for a, b in nodes]; out = []; stat = {'yard': 0, 'fence': 0, 'gate': 0}; cut_len = 0
def node(pt): N.append((round(pt[0] * 2) / 2, round(pt[1] * 2) / 2)); return len(N) - 1
for a, b, q, l in edges:
    shut = []
    if q[0] >= 4:
        for i in tkeep.query(l, 'intersects'):
            for s in parts(l.intersection(kb[i])):
                if s.geom_type == 'LineString' and s.length > 3: d = sorted((l.project(Point(s.coords[0])), l.project(Point(s.coords[-1])))); shut.append(d if d[1] - d[0] > s.length * .5 else [0, l.length]); stat['yard'] += 1
        marks = [(pt, 'fence') for i in tf.query(l, 'intersects') for pt in parts(l.intersection(real[i])) if pt.geom_type == 'Point' and inpriv(pt)]
        for i in tg.query(l.buffer(1.5), 'intersects'):
            c = gates[i][1].interpolate(.5, normalized=True); fenced = len(tf.query(c.buffer(6), 'intersects')) > 0
            if gates[i][0] == 'Püsivalt suletud' or fenced: marks.append((c, 'gate'))
        for pt, why in marks: d = l.project(pt); shut.append([max(0, d - 2), min(l.length, d + 2)]); stat[why] += 1
    m = []
    for s in sorted(shut):
        if m and s[0] - m[-1][1] < 6: m[-1][1] = max(m[-1][1], s[1])
        else: m.append(list(s))
    for s in m: s[0] = 0 if s[0] < 4 else s[0]; s[1] = l.length if l.length - s[1] < 4 else s[1]
    cuts = sorted({0, l.length, *[v for s in m for v in s]}); prev = a
    for u, v in zip(cuts, cuts[1:]):
        g = substring(l, u, v); end = b if v == l.length else node(g.coords[-1]); off = any(s[0] <= u and v <= s[1] for s in m)
        if off: cut_len += v - u
        out.append((prev, end, q[0], q[1] + (10 if off else 0), q[2], q[3], max(1, round(q[4] * (v - u) / l.length)), g)); prev = end

# only what can be reached without a closed piece stays open
par = list(range(len(N)))
def find(i):
    while par[i] != i: par[i] = par[par[i]]; i = par[i]
    return i
for e in out:
    if e[3] < 10: par[find(e[0])] = find(e[1])
size = {}
for i in range(len(N)): size[find(i)] = size.get(find(i), 0) + 1
main = max(size, key=size.get); lost = 0; E = []; r2 = lambda c: (round((c[0] - E0) * 2), round((N1 - c[1]) * 2))
for a, b, k, sf, nm, ref, ln, g in out:
    if sf < 10 and find(a) != main: sf += 10; lost += g.length
    s = []; X, Y = r2(N[a])
    for c in list(g.coords)[1:-1]: u, v = r2(c); s += [u - X, v - Y]; X, Y = u, v
    E.append([a, b - a, k, sf, nm, ref, ln, *s])
flat, x, y = [], 0, 0
for c in N: u, v = r2(c); flat += [u - x, v - y]; x, y = u, v
# yards on the state map reach to the middle of the road: keep them off every path that stays open
clear = unary_union([g.buffer(2.5) for a, b, k, sf, nm, ref, ln, g in out if sf < 10 and find(a) == main])
trim = lambda gs: [k for k in parts(unary_union(gs).difference(clear).buffer(-1).buffer(1).simplify(.5)) if k.geom_type == 'Polygon' and k.area > 60]
H, W = trim(H), trim(W)
js = lambda o: json.dumps(o, separators=(',', ':'), ensure_ascii=False)
open(os.path.join(OUT, 'roads.json'), 'w').write(js({'names': raw['names'], 'nodes': flat, 'edges': E}))
def enc(r):
    o, x, y = [], 0, 0
    for c in list(r.coords)[:-1]: u, v = round(c[0] - E0), round(N1 - c[1]); o += [u - x, v - y] if not o or (u, v) != (x, y) else []; x, y = u, v
    return o
pol = lambda gs: [rs for g in gs if (rs := [enc(r) for r in [g.exterior, *[i for i in g.interiors if Polygon(i).area > 60]]]) and len(rs[0]) >= 6]
def line(cs):
    pts = [(round(c[0] - E0), round(N1 - c[1])) for c in cs]
    return [*pts[0], *[v for p, n in zip(pts, pts[1:]) for v in (n[0] - p[0], n[1] - p[1])]]
fl = [line(s.coords) for g in real for s in parts(g.simplify(1))]
open(os.path.join(OUT, 'land.json'), 'w').write(js({'home': pol(H), 'work': pol(W), 'fence': fl}))
print(f"yards and house plots {len(H)} ({sum(g.area for g in H) / 1e4:.0f} ha), work yards and fenced ground {len(W)} ({sum(g.area for g in W) / 1e4:.0f} ha), fences {len(fl)}")
print(f"closed: {stat}, {cut_len / 1000:.1f} km inside, {lost / 1000:.1f} km only reachable through them; edges {len(edges)} -> {len(E)}; land.json {os.path.getsize(os.path.join(OUT, 'land.json')) / 1e6:.2f} MB, roads.json {os.path.getsize(os.path.join(OUT, 'roads.json')) / 1e6:.2f} MB")
