"""Высота и прирост сосен по лазеру, сосны над ямами и стволы на насыпях N2 и N5.
OJ_WORK/laz: 598640 за 2014, 2018, 2019, 2021, 2022. Выделы берутся из WFS metsaregister:eraldis."""
import csv, os, laspy, requests, numpy as np
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path
from scipy.ndimage import gaussian_filter as gf, maximum_filter as mf
from scipy.interpolate import griddata
from scipy.spatial import cKDTree
from shapely import contains_xy
from shapely.geometry import shape
H = Path(__file__).resolve().parents[1]; W = Path(os.environ['OJ_WORK']); X0, X1, Y0, Y1 = 640250, 640800, 6598150, 6598800
Y = {2014: 'madal', 2018: 'tava', 2019: 'madal', 2021: 'madal', 2022: 'tava'}; AREA = (X1 - X0) * (Y1 - Y0)
ID = {9962047: 174, 11057841: 76, 9702671: 77}; PITS = ('N2', 'N5', 'N6', 'N9', 'L4', 'L5', 'L7')
OBJ = [(r['id'], float(r['E_m']), float(r['N_m'])) for r in csv.DictReader(open(H / 'tables/index75.csv', encoding='utf-8-sig')) if r['main'] == '1' and r['id'] in PITS]

def load(y):
    o = []
    with laspy.open(W / 'laz' / f'598640_{y}_{Y[y]}.laz', laz_backend=laspy.LazBackend.Lazrs) as r:
        for k in r.chunk_iterator(3000000):
            x, n, z, c = np.array(k.x), np.array(k.y), np.array(k.z), np.asarray(k.classification)
            j = (x > X0) & (x < X1) & (n > Y0) & (n < Y1) & (c != 7) & (c != 18) & (z < 85); o.append(np.c_[x, n, z, c][j])
    return np.concatenate(o)

def local(P, e, n):
    """Рельеф вокруг ямы относительно ровной земли в 7,5–9 м от центра."""
    u = np.arange(-9, 9.01, .25); X, Q = np.meshgrid(u, u); q = P[(abs(P[:, 0] - e) < 11) & (abs(P[:, 1] - n) < 11)] - [e, n, 0, 0]; g = q[q[:, 3] == 2]
    G = gf(griddata(g[:, :2], g[:, 2], (X, Q), 'nearest'), 1); m = np.hypot(X, Q) > 7.5
    b = np.linalg.lstsq(np.c_[X[m], Q[m], np.ones(m.sum())], G[m], rcond=None)[0]
    return u, G - (b[0] * X + b[1] * Q + b[2]), np.c_[q[:, :2], q[:, 2] - (b[0] * q[:, 0] + b[1] * q[:, 1] + b[2])]

if __name__ == '__main__':
    with ProcessPoolExecutor(3) as ex: P = dict(zip(Y, ex.map(load, Y)))
    g = P[2021]; g = g[g[:, 3] == 2]; i = ((g[:, :2] - [X0, Y0]) / 2).astype(int); a = np.zeros(((Y1 - Y0) // 2, (X1 - X0) // 2)); c = a.copy()
    np.add.at(a, (i[:, 1], i[:, 0]), g[:, 2]); np.add.at(c, (i[:, 1], i[:, 0]), 1); k = np.nonzero(c); G = griddata(np.c_[k], a[k] / c[k], tuple(np.mgrid[:a.shape[0], :a.shape[1]]), 'nearest')
    gr = lambda q: G[((q[:, 1] - Y0) / 2).astype(int), ((q[:, 0] - X0) / 2).astype(int)]
    v = P[2021]; T = np.zeros(((Y1 - Y0) * 2, (X1 - X0) * 2)); np.maximum.at(T, (((v[:, 1] - Y0) * 2).astype(int), ((v[:, 0] - X0) * 2).astype(int)), v[:, 2] - gr(v))
    s = gf(T, 1.2); j, i = np.nonzero((s == mf(s, 9)) & (s > 13)); kd = cKDTree(v[:, :2]); top = []
    for b in kd.query_ball_point(np.c_[X0 + (i + .5) / 2, Y0 + (j + .5) / 2], 1.5): q = v[b]; top.append(q[q[:, 2].argmax(), :3])
    top = np.array(top); h = top[:, 2] - gr(top); rng = np.random.default_rng(2); M = []
    for y, q in P.items():                                   # одинаковая густота точек во все годы
        d = len(q) / AREA; z = []
        for _ in range(1 if d < 5 else 12):
            w = q if d < 5 else q[rng.random(len(q)) < 3.3 / d]; z.append([w[b, 2].max() if b else np.nan for b in cKDTree(w[:, :2]).query_ball_point(top[:, :2], 1.6)])
        f = q[q[:, 3] == 2]; M.append(np.nanmean(z, 0) - np.median(f[:, 2] - gr(f)))
    t = np.array(list(Y), float); t -= t.mean(); M = np.array(M); gain = (t[:, None] * (M - M.mean(0))).sum(0) / (t ** 2).sum() * 100
    J = requests.get('https://gsavalik.envir.ee/geoserver/wfs', timeout=60, params=dict(service='WFS', version='2.0.0', request='GetFeature', typeNames='metsaregister:eraldis', srsName='EPSG:3301', outputFormat='application/json', bbox=f'{X0},{Y0},{X1},{Y1},EPSG:3301')).json()['features']
    st = {f['properties']['id']: f for f in J if f['properties']['id'] in ID}; rows = []; young = np.zeros(len(top), bool)
    for d, f in st.items():
        p = f['properties']; m = contains_xy(shape(f['geometry']).buffer(-2), top[:, 0], top[:, 1]) & (h > 15); young |= m & (ID[d] < 100)
        rows.append([d, p['keskm_vanus'], p['invent_kp'][:4], p['kasvukoht_kood'], m.sum(), *np.percentile(h[m], [50, 95, 100]).round(1), *np.nanpercentile(gain[m], [25, 50, 75]).round(0).astype(int)])
    with open(H / 'tables/stands.csv', 'w', encoding='utf-8', newline='') as f:
        w = csv.writer(f, lineterminator='\n'); w.writerow(['выдел', 'возраст_по_описи', 'год_описи', 'почва', 'деревьев', 'высота_середина_м', 'высота_95_м', 'высота_наибольшая_м', 'прирост_25_см_год', 'прирост_середина_см_год', 'прирост_75_см_год']); w.writerows(rows)
    for r in rows: print(*r)
    near = []; loc = {i: local(np.concatenate([P[2019], P[2021]]), e, n) for i, e, n in OBJ}
    at = lambda i, x, y: float(loc[i][1][int(round((y + 9) * 4)), int(round((x + 9) * 4))])
    for i, e, n in OBJ:
        d = np.hypot(top[:, 0] - e, top[:, 1] - n)
        for k in np.nonzero((d < 7) & (h > 20))[0]: near.append([i, round(top[k, 0], 1), round(top[k, 1], 1), round(h[k], 1), round(gain[k]), round(at(i, top[k, 0] - e, top[k, 1] - n), 2)])
    with open(H / 'tables/pit-trees.csv', 'w', encoding='utf-8', newline='') as f:
        w = csv.writer(f, lineterminator='\n'); w.writerow(['яма', 'вершина_E', 'вершина_N', 'высота_м', 'прирост_см_год', 'земля_под_вершиной_м']); w.writerows(near)
    A = np.array([r[3:5] for r in near], float); print('у ям деревьев', len(A), 'выше самого высокого молодого', (A[:, 0] > h[young].max()).sum(), 'молодых', young.sum(), 'наибольшая', h[young].max().round(1), '| выше 25,5 м и прирост до 3 см среди молодых', (young & (h > 25.5) & (gain <= 3)).sum())
    O = shape(st[9962047]['geometry']); B = O.buffer(-7); q = top[(h > 20) & contains_xy(O.buffer(3), top[:, 0], top[:, 1]), :2]; kt = cKDTree(q); x0, y0, x1, y1 = B.bounds
    p = np.c_[rng.uniform(x0, x1, 60000), rng.uniform(y0, y1, 60000)]; p = p[contains_xy(B, p[:, 0], p[:, 1])][:21000].reshape(-1, 7, 2); null = []
    for z in p:
        c = 0
        for (i, _, _), o in zip(OBJ, z):
            f = rng.uniform(0, 2 * np.pi)
            for b in kt.query_ball_point(o, 7): x, y = q[b] - o; c += at(i, x * np.cos(f) - y * np.sin(f), x * np.sin(f) + y * np.cos(f)) < -.5
        null.append(c)
    c = sum(r[5] < -.5 for r in near); null = np.array(null); print('вершин над выемками', c, 'случайно', null.mean().round(1), 'не больше в доле случаев', (null <= c).mean().round(2))
    import matplotlib; matplotlib.use('Agg'); import matplotlib.pyplot as plt
    fig, ax = plt.subplots(1, 3, figsize=(19, 7.6)); bins = np.arange(15, 31.1, 1); old = contains_xy(O.buffer(-2), top[:, 0], top[:, 1]) & (h > 15)
    for m, col, l in ((young, '#eb6834', f'лес 76–77 лет, {young.sum()} деревьев'), (old, '#2a78d6', f'лес 174 лет, {old.sum()} деревьев')): ax[0].hist(h[m], bins, weights=np.full(m.sum(), 100 / m.sum()), histtype='step', lw=2.5, color=col, label=l)
    ax[0].plot(A[:, 0], np.full(len(A), -.7), '|', ms=14, mew=2, color='black', label='сосны у семи ям'); ax[0].set_xlabel('высота в 2021 году, м', fontsize=13); ax[0].set_ylabel('доля деревьев, %', fontsize=13); ax[0].legend(fontsize=12, loc='upper left', frameon=False); ax[0].set_title('Высота деревьев', fontsize=15, loc='left'); ax[0].set_ylim(-1.5, 38); ax[0].spines[['top', 'right']].set_visible(False)
    for a, i, xr, yr in ((ax[1], 'N2', (-5.6, -3.2), (0, 1.5)), (ax[2], 'N5', (-.1, .9), (-4.4, -3.4))):
        u, D, Q = loc[i]; z = Q[(Q[:, 0] > xr[0]) & (Q[:, 0] < xr[1]) & (Q[:, 1] > yr[0]) & (Q[:, 1] < yr[1]) & (Q[:, 2] > 5) & (Q[:, 2] < 16)]
        keep = np.ones(len(z), bool)
        for _ in range(6):
            f = [np.polyfit(z[keep, 2], z[keep, k], 1) for k in (0, 1)]; res = np.hypot(*(z[:, k] - np.polyval(f[k], z[:, 2]) for k in (0, 1))); keep = res < .35
        x, y = (float(np.polyval(f[k], .5)) for k in (0, 1)); e, n = next(o[1:] for o in OBJ if o[0] == i); print(i, 'ствол у земли', round(x, 1), round(y, 1), 'E', round(e + x, 1), 'N', round(n + y, 1), 'точек', keep.sum(), 'метров высоты', len(np.unique(z[keep, 2].astype(int))), 'насыпь', round(at(i, x, y), 2))
        c = a.contourf(u, u, D, np.arange(-2.4, 1.01, .2), cmap='RdBu_r', vmin=-2, vmax=2, extend='both'); a.contour(u, u, D, [-.2], colors='k', linewidths=1)
        a.scatter(z[keep, 0], z[keep, 1], s=16, color='black', label='точки ствола на 5–16 м'); a.plot(x, y, '*', ms=22, color='yellow', mec='black', label='ствол у земли'); a.set_title(f'{i}: синее — яма, красное — насыпь', fontsize=15, loc='left'); a.set_aspect('equal'); a.set_xlabel('м', fontsize=13); a.legend(fontsize=12, loc='upper right')
    fig.tight_layout(); fig.savefig(H / 'figures/trees.jpg', dpi=90, pil_kwargs={'quality': 88})
