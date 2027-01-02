"""Просветы в кронах над 24 ямами на снимках 1951–1990 годов. Каждый снимок заново привязан по самим кронам.
OJ_WORK: laz/<лист>_<год>.laz и photos/<номер>.jpg (снимки Fotoladu скачиваются сами).
Запуск: canopy.py chm север|юг ; canopy.py fit север|юг <номер> (сначала 227887, потом остальные) ; canopy.py report ; canopy.py figure"""
import csv, os, sys, cv2, requests, numpy as np
from pathlib import Path
from PIL import Image, ImageOps
from scipy.ndimage import distance_transform_edt, gaussian_filter as gf, map_coordinates as mc
from scipy.optimize import minimize
cv2.setNumThreads(1); Image.MAX_IMAGE_PIXELS = None; A = Path(__file__).resolve().parents[1]; W = Path(os.environ['OJ_WORK']); r, PAD, B = .5, 24, 130
rd = lambda p: list(csv.DictReader(open(A / 'tables' / p, encoding='utf-8-sig')))
MT = {q['frame']: np.array([float(q[f'H{i}']) for i in range(9)]).reshape(3, 3) for q in rd('photo-matrices.csv')}
PIT = {q['id']: (float(q['E_m']), float(q['N_m'])) for q in rd('index75.csv') if q['main'] == '1'}
REG = {'север': (640320, 6598450, 580, 520, '598640', 'NL'), 'юг': (640720, 6598000, 560, 560, '597640', 'ABCDEF')}
YEARS = {'1951': ('218587', '214644'), '1959': ('141951', '141950'), '1968': ('227887',), '1980': ('40246',), '1990': ('181975',)}
LID = ('2009_tava', '2013_tava', '2018_tava', '2021_madal'); hp = lambda a: (gf(a, 1.) - gf(a, 7)).astype('f4'); n0 = lambda a: a / a.std()

def chm(g):
    """Высота крон за четыре года съёмки, шаг 0,5 м."""
    import laspy; X0, Y1, NX, NY, sheet, _ = REG[g]; O = {}; G = None
    for y in LID[::-1]:
        top = np.full((NY, NX), -1e9); s = np.zeros((NY, NX)); c = s.copy()
        with laspy.open(str(W / f'laz/{sheet}_{y}.laz'), laz_backend=laspy.LazBackend.LazrsParallel) as f:
            for k in f.chunk_iterator(5000000):
                x, n, z, q = np.array(k.x), np.array(k.y), np.array(k.z), np.asarray(k.classification); j = (x > X0) & (x < X0 + NX * r) & (n < Y1) & (n > Y1 - NY * r) & (q != 7) & (q != 18) & (z < 90)
                i = ((Y1 - n[j]) / r).astype(int), ((x[j] - X0) / r).astype(int); np.maximum.at(top, i, z[j]); m = q[j] == 2; i = i[0][m], i[1][m]; np.add.at(s, i, z[j][m]); np.add.at(c, i, 1)
        if G is None: i = distance_transform_edt(c == 0, return_distances=False, return_indices=True); G = (s / np.maximum(c, 1))[tuple(i)]
        O[y] = np.where(top > -1e8, top - G, 0).clip(0, 40).astype('f4')
    np.savez(W / f'chm-{g}.npz', **O); print(g, {y: float(np.percentile(O[y], 95).round(1)) for y in O})

def lit(C, el=25, az=150):
    """Кроны при солнце 28.09.1968: освещённые бока и тени."""
    C = gf(C, .6); el, az = np.radians(el), np.radians(az); gy, gx = np.gradient(C, r); f = np.clip(np.sin(el) - np.cos(el) * (gx * np.sin(az) - gy * np.cos(az)), 0, None) / np.sqrt(1 + gx ** 2 + gy ** 2); y, x = np.mgrid[:C.shape[0], :C.shape[1]]
    for s in np.arange(.5, 30, .75): f[mc(C, [y - np.cos(az) * s / r, x + np.sin(az) * s / r], order=1, mode='nearest') > C + s * np.tan(el) + .3] = 0
    return f

def raw(k):
    p = W / f'photos/{k}.jpg'
    if not p.exists(): p.write_bytes(requests.get(f'https://fotoladu.maaruum.ee/download_arhiiv.php?id={k}', timeout=90).content)
    return np.asarray(ImageOps.exif_transpose(Image.open(p)).convert('L'))

def fit(g, k):
    """Грубый перебор масштаба, поворота и сдвига до 65 м, затем уточнение шести чисел. Печатает лучший и второй пик."""
    X0, Y1, NX, NY, _, _ = REG[g]; CX, CY = X0 + NX / 2 * r, Y1 - NY / 2 * r; im = raw(k); Z = np.load(W / f'chm-{g}.npz'); H = n0(sum(n0(hp(Z[y])) for y in LID))
    if k == '227887': T = H + .7 * n0(hp(lit(Z['2021_madal'])))
    else: T = H + n0(hp(np.load(W / f'canopy-{g}-227887.npy')[PAD:-PAD, PAD:-PAD]))
    T = T.astype('f4'); px, py = CX - 640000, 6598800 - CY; best = (-1,)
    for sc in np.arange(.94, 1.091, .01):
        for rot in np.arange(-2.5, 3.1, .5):
            a = np.radians(rot); c, s = sc * np.cos(a), sc * np.sin(a); P = np.array([[c, -s, px - c * px + s * py], [s, c, py - s * px - c * py], [0, 0, 1.]]); M = np.array([[r, 0, X0 - B * r + r / 2 - 640000], [0, r, 6598800 - Y1 - B * r + r / 2], [0, 0, 1.]])
            I = hp(cv2.warpPerspective(im, MT[k] @ P @ M, (NX + 2 * B, NY + 2 * B), flags=cv2.INTER_AREA | cv2.WARP_INVERSE_MAP).astype('f4')); m = cv2.matchTemplate(I, T, cv2.TM_CCOEFF_NORMED); _, v, _, l = cv2.minMaxLoc(m)
            if v > best[0]: m[max(0, l[1] - 8):l[1] + 9, max(0, l[0] - 8):l[0] + 9] = -1; e, n = (l[0] - B) * r, (B - l[1]) * r; best = (v, float(m.max()), sc, rot, e, n, [c * e + s * n, 100 * (c - 1), 100 * s, -s * e + c * n, -100 * s, 100 * (c - 1)])
    q = np.sqrt(abs(np.linalg.det(MT[k][:2, :2]))); F = gf(im.astype('f4'), max(.4, .35 * q)) - gf(im.astype('f4'), 7 * q)
    def samp(p, G, pad=0, st=1):
        y, x = np.mgrid[-pad:NY + pad:st, -pad:NX + pad:st]; E, N = X0 + (x + .5) * r, Y1 - (y + .5) * r; u, v = (E - CX) / 100, (N - CY) / 100; w = MT[k] @ np.array([(E + p[0] + p[1] * u + p[2] * v - 640000).ravel(), (6598800 - N - p[3] - p[4] * u - p[5] * v).ravel(), np.ones(E.size)]); return mc(G, [w[1] / w[2], w[0] / w[2]], order=1).reshape(E.shape)
    def cc(a, b): a, b = a - a.mean(), b - b.mean(); return float((a * b).sum() / np.sqrt((a ** 2).sum() * (b ** 2).sum()))
    p = best[6]
    for sg in (1.6, .8): t = gf(T, sg)[::2, ::2]; p = minimize(lambda p: -cc(samp(p, F, st=2), t), p, method='Powell', options=dict(maxiter=4, xtol=.03, ftol=1e-5)).x
    I = samp(p, gf(im.astype('f4'), max(.4, .3 * q)), PAD).astype('f4'); np.save(W / f'canopy-{g}-{k}.npy', I); J, O = hp(I), []
    for cy in range(90, NY - 40, 60):
        for cx in range(90, NX - 40, 60):
            h = 50; t = T[max(0, cy - h):cy + h, max(0, cx - h):cx + h]; m = cv2.matchTemplate(J[cy - h + 4:cy + t.shape[0] - h + 44, cx - h + 4:cx + t.shape[1] - h + 44], t, cv2.TM_CCOEFF_NORMED); _, v, _, l = cv2.minMaxLoc(m); m[max(0, l[1] - 6):l[1] + 7, max(0, l[0] - 6):l[0] + 7] = -1
            if v > 1.4 * m.max(): O.append(np.hypot(l[0] - 20, l[1] - 20) * r)
    row = [g, k, round(best[0], 3), round(best[1], 3), round(best[2], 2), best[3], best[4], best[5], len(O), round(float(np.median(O)), 1) if O else '', round(float(np.percentile(O, 90)), 1) if O else '']; (W / f'canopy-{g}-{k}.csv').write_text(','.join(map(str, row)) + '\n'); print(*row)

def report():
    rows, out, rng = [], [], np.random.default_rng(5); PC = {}
    for g, (X0, Y1, NX, NY, _, ids) in REG.items():
        P = {i: v for i, v in PIT.items() if i[0] in ids}; xy = np.array(list(P.values())); z = rng.uniform([X0 + 15, Y1 - NY * r + 15], [X0 + NX * r - 15, Y1 - 15], (40000, 2)); z = z[np.hypot(z[:, None, 0] - xy[:, 0], z[:, None, 1] - xy[:, 1]).min(1) > 9]; T, S = {}, {}
        for k in {k for v in YEARS.values() for k in v}:
            if (W / f'canopy-{g}-{k}.csv').exists(): rows.append((W / f'canopy-{g}-{k}.csv').read_text().strip().split(','))
        ok = {q[1] for q in rows if q[0] == g and float(q[2]) > 1.8 * float(q[3])}; u = np.arange(-3.5, 3.6, .5); x, y = np.meshgrid(u, u); c = np.hypot(x, y) <= 3.5; x, y = x[c], y[c]
        H = np.load(W / f'chm-{g}.npz')['2009_tava']; cov = lambda a: mc(gf((H > 6).astype(float), 20), [(Y1 - a[:, 1]) / r - .5, (a[:, 0] - X0) / r - .5], order=1)
        for yr, L in YEARS.items():
            L = [k for k in L if k in ok]
            if not L: continue
            D = 0
            for k in L: I = np.load(W / f'canopy-{g}-{k}.npy').astype(float); m = gf(I, 20); D = D + (I - m) / np.sqrt(gf((I - m) ** 2, 20)) / len(L)
            f = lambda a: mc(D, [(Y1 - a[:, 1:] - y) / r - .5 + PAD, (a[:, :1] + x - X0) / r - .5 + PAD], order=1).mean(1); T[yr], S[yr] = f(xy), f(z)
            for h in ('N', 'L') if g == 'север' else ('A–F',):
                w = np.array([h == 'A–F' or i[0] == h for i in P]); M = S[yr][rng.integers(0, len(z), (40000, w.sum()))].mean(1); v = T[yr][w].mean(); out.append([h, yr, len(L), round(v / S[yr].std(), 2), round(float((M <= v).mean()), 4)])
        for j, i in enumerate(P): PC[i] = {yr: round(float((S[yr] <= T[yr][j]).mean()), 2) for yr in T}
        for h in ('N', 'L') if g == 'север' else ('A–F',):   # места, такие же тёмные в 1968 и 1980: каковы они в 1951?
            if not {'1951', '1968', '1980'} <= set(T): continue
            w = [j for j, i in enumerate(P) if h == 'A–F' or i[0] == h]; V = [np.argsort(sum((S[q] - T[q][j]) ** 2 / S[q].var() for q in ('1968', '1980')))[:150] for j in w]; M = np.array([np.mean([S['1951'][rng.choice(a)] for a in V]) for _ in range(5000)]); v = T['1951'][w].mean(); print('двойники 1951', h, 'ямы %.2f двойники %.2f ± %.2f, двойников не темнее %.2f' % (v, M.mean(), M.std(), (M >= v).mean()))
        t4 = [q for q in ('1951', '1959', '1968', '1980') if q in T]; worst = np.max([[np.searchsorted(np.sort(S[q]), T[q]) / len(z)] for q in t4], 0)[0]; bw = np.max([np.argsort(np.argsort(S[q])) / len(z) for q in t4], 0)
        for j, i in enumerate(P):
            if worst[j] < .15: print('тёмное место во все годы', t4, i, 'худшая доля %.2f' % worst[j], 'таких случайных мест %.2f%%' % (100 * (bw <= worst[j]).mean()))
    def save(n, h, R):
        with open(A / 'tables' / n, 'w', encoding='utf-8', newline='') as f: w = csv.writer(f, lineterminator='\n'); w.writerow(h); w.writerows(R)
    save('canopy-fit.csv', ['участок', 'кадр', 'лучший_пик', 'второй_пик', 'масштаб', 'поворот_град', 'сдвиг_E_м', 'сдвиг_N_м', 'ясных_окон', 'остаток_середина_м', 'остаток_90_проц_м'], sorted(rows)); save('canopy-groups.csv', ['группа', 'год', 'кадров', 'тон_в_долях_разброса', 'случайных_групп_не_светлее'], out); save('canopy-pits.csv', ['яма'] + list(YEARS), [[i] + [PC[i].get(y, '') for y in YEARS] for i in PC])
    for q in sorted(rows): print(*q)
    for q in out: print(*q)
    for i in PC: print(i, PC[i])
def figure():
    import matplotlib; matplotlib.use('Agg'); import matplotlib.pyplot as plt; from matplotlib.patches import Ellipse
    X0, Y1, *_ = REG['север']; ids = [i for i in PIT if i[0] == 'N']; fig, ax = plt.subplots(4, 9, figsize=(18, 8.3)); u = (np.arange(120) + .5) * .2 - 12
    for a, (yr, k) in zip(ax, (('1951', '218587'), ('1959', '141951'), ('1968', '227887'), ('1980', '40246'))):
        I = np.load(W / f'canopy-север-{k}.npy').astype(float)
        for b, i in zip(a, ids):
            e, n = PIT[i]; E, N = np.meshgrid(e + u, n - u); q = mc(I, [(Y1 - N) / r - .5 + PAD, (E - X0) / r - .5 + PAD], order=1); lo, hi = np.percentile(q, [2, 98]); b.imshow(q, cmap='gray', vmin=lo, vmax=hi, extent=(-12, 12, -12, 12)); b.add_patch(Ellipse((0, 0), 10, 7, fill=False, ec='#ff3b30', lw=1.6)); b.set_xticks([]); b.set_yticks([])
            if yr == '1951': b.set_title(i, fontsize=15)
        a[0].set_ylabel(yr, fontsize=15)
    fig.tight_layout(pad=.4); fig.savefig(A / 'figures/canopy.jpg', dpi=80, pil_kwargs={'quality': 88})
if __name__ == '__main__': {'chm': chm, 'fit': fit, 'report': report, 'figure': figure}[sys.argv[1]](*sys.argv[2:])
