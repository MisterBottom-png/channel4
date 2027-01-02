"""Песчаная яма у развилки: координаты скважины 20 (1956), объём ямы и отвала у неё и у 25 ям, снимки 1951 и 1968 годов.
OJ_WORK: laz/598640_2019_madal.laz, 598640_2021_madal.laz, 597640_2019_madal.laz, 597640_2021_madal.laz; photos/raw214644.jpg, raw227887.jpg."""
import csv, os, laspy, numpy as np, cv2 as cv
from pathlib import Path
from concurrent.futures import ProcessPoolExecutor as PE
from PIL import Image, ImageOps
from pyproj import Transformer
from scipy.ndimage import gaussian_filter, label
from scipy.interpolate import griddata
H = Path(__file__).resolve().parents[1]; W = Path(os.environ['OJ_WORK']); Image.MAX_IMAGE_PIXELS = None
rd = lambda p: list(csv.DictReader(open(H / 'tables' / p, encoding='utf-8-sig')))
OBJ = [(r['id'], float(r['E_m']), float(r['N_m'])) for r in rd('index75.csv') if r['main'] == '1']
BIG = (640384., 6598204.)
E20, N20 = Transformer.from_crs(28405, 3301, always_xy=True).transform(5470554.4, 6598432.4)      # ведомость, прил. 11
WIN = {'598640': (640290, 640600, 6598140, 6598440), '597640': (640810, 640970, 6597630, 6597890)}

def points(a):
    sheet, year = a; x0, x1, y0, y1 = WIN[sheet]; Q = []
    with laspy.open(W / 'laz' / f'{sheet}_{year}_madal.laz', laz_backend=laspy.LazBackend.Lazrs) as r:
        for c in r.chunk_iterator(3000000):
            x, y = np.array(c.x), np.array(c.y); j = (np.asarray(c.classification) == 2) & (x > x0) & (x < x1) & (y > y0) & (y < y1); Q.append(np.c_[x[j], y[j], np.array(c.z)[j]])
    return np.concatenate(Q)

def between(x, y):
    """Между нижней и лесной дорогой, без их полотна."""
    return (y > 6598194 - .155 * (x - 640340)) & (y < 6598250 - 1.19 * (x - 640365))

def measure(P, e, n, r, mask=lambda x, y: np.ones(x.shape, bool), noise=.05):
    """Плоскость по кольцу r+5…r+10 м. Яма ниже 10 см, отвал выше 5 см в пределах r+5 м."""
    s, m = .4, r + 14; K = P[(abs(P[:, 0] - e) < m) & (abs(P[:, 1] - n) < m)]
    gx, gy = np.meshgrid(np.arange(e - m, e + m, s), np.arange(n - m, n + m, s)); N = len(gx)
    i, j = (((K[:, k] - o + m) / s).astype(int).clip(0, N - 1) for k, o in ((0, e), (1, n)))
    c = np.zeros((N, N)); z = c.copy(); np.add.at(c, (j, i), 1); np.add.at(z, (j, i), K[:, 2]); ok = c > 0
    G = griddata((gy[ok], gx[ok]), z[ok] / c[ok], (gy, gx), 'nearest'); d = np.hypot(gx - e, gy - n); M = mask(gx, gy)
    ring = (d > r + 5) & (d < r + 10) & M; A = np.c_[gx[ring] - e, gy[ring] - n, np.ones(ring.sum())]; zz = G[ring]; w = np.ones(len(zz), bool)
    for _ in range(6):
        b = np.linalg.lstsq(A[w], zz[w], rcond=None)[0]; q = zz - A @ b; w = abs(q - np.median(q)) < .2
    D = G - (b[0] * (gx - e) + b[1] * (gy - n) + b[2]); L, _ = label(D < -.1); l = L[(d < r) & (D < -.3)]; pit = L == np.bincount(l[l > 0]).argmax()
    v = -D[pit].sum() * s * s; u = D[(d < r + 5) & M & ~pit & (D > noise)].sum() * s * s
    return pit.sum() * s * s, v, u, u / v

def frame(k, e0, n1, w, h, res, dn):
    """Вырезка архивного снимка. dn: местная поправка к северу по оси дороги, м."""
    m = next(r for r in rd('photo-matrices.csv') if r['frame'] == str(k)); M = np.array([float(m[f'H{i}']) for i in range(9)]).reshape(3, 3)
    im = np.asarray(ImageOps.exif_transpose(Image.open(W / 'photos' / f'raw{k}.jpg')).convert('L'))
    f = cv.warpPerspective(im, M @ np.array([[res, 0, e0 - 640000], [0, res, 6598800 - n1 - dn], [0, 0, 1.]]), (w, h), flags=cv.INTER_CUBIC | cv.WARP_INVERSE_MAP).astype(float)
    lo, hi = np.percentile(f, [1, 98]); return np.clip((f - lo) / (hi - lo), 0, 1)

if __name__ == '__main__':
    jobs = [(s, y) for s in WIN for y in (2021, 2019)]
    with PE(3) as ex: C = dict(zip(jobs, ex.map(points, jobs)))
    print('скв. 20', round(E20, 1), round(N20, 1), 'до большой выемки', round(float(np.hypot(BIG[0] - E20, BIG[1] - N20))), 'до ближайшей из 25', sorted((round(float(np.hypot(e - E20, n - N20))), i) for i, e, n in OBJ)[0])
    print('от большой выемки', sorted((round(float(np.hypot(e - BIG[0], n - BIG[1]))), i) for i, e, n in OBJ)[:3])
    out = []
    for i, e, n, r in [('песчаная яма', *BIG, 24)] + [(i, e, n, 11 if i == 'G' else 6 if i[0] == 'L' else 7) for i, e, n in OBJ]:
        s = '598640' if n > 6598000 else '597640'; k = (between,) if r == 24 else ()
        a, b = (measure(C[s, y], e, n, r, *k) for y in (2021, 2019)); t = measure(C[s, 2021], e, n, r, *k, noise=.1) if k else measure(C[s, 2021], e, n, r, noise=.1)
        out.append([i, round(a[0]), round(a[1], 1), round(a[2], 1), round(a[3], 2), round(b[3], 2), round(t[3], 2)]); print(*out[-1])
    with open(H / 'tables' / 'spoil.csv', 'w', encoding='utf-8', newline='') as f:
        w = csv.writer(f, lineterminator='\n'); w.writerow(['яма', 'площадь_м2', 'объём_ямы_м3', 'объём_отвала_м3', 'отвал_к_яме_2021', 'отвал_к_яме_2019', 'то_же_при_пороге_10_см']); w.writerows(out)
    import matplotlib; matplotlib.use('Agg'); import matplotlib.pyplot as plt; from matplotlib.patches import Ellipse, Circle
    e0, e1, n0, n1 = 640290, 640470, 6598150, 6598270; res = .2; w, h = round((e1 - e0) / res), round((n1 - n0) / res)
    P = C['598640', 2021]; P = P[(P[:, 0] > e0) & (P[:, 0] < e1) & (P[:, 1] > n0) & (P[:, 1] < n1)]
    gx, gy = np.meshgrid(np.arange(e0, e1, .4), np.arange(n1, n0, -.4)); G = griddata(P[:, :2], P[:, 2], (gx, gy), 'nearest'); G = gaussian_filter(G, 1); D = np.clip((G - gaussian_filter(G, 36)) / 2 + .5, 0, 1)
    fig, ax = plt.subplots(3, 1, figsize=(9, 19.4))
    for a, im, t in zip(ax, (frame(214644, e0, n1, w, h, res, 6), frame(227887, e0, n1, w, h, res, 22), D), ('25 июля 1951 года. Рваная светлая яма у развилки уже есть', '1968 год. То же место', 'Лазер 2021 года. Темнее — ниже')):
        a.imshow(im, cmap='gray', vmin=0, vmax=1, extent=(e0, e1, n0, n1)); a.set_title(t, fontsize=14, loc='left'); a.set_axis_off(); a.set_xlim(e0, e1); a.set_ylim(n0, n1)
        a.add_patch(Ellipse(BIG, 46, 30, fill=False, ec='#35e06a', lw=1.6)); a.plot(E20, N20, '+', color='cyan', ms=14, mew=2); a.text(E20 - 3, N20 + 4, 'скважина 20', color='cyan', fontsize=11, ha='center')
        a.add_patch(Circle((640343, 6598206), 3, fill=False, ec='yellow', lw=1.6))
        for i, e, n in OBJ:
            if e0 < e < e1 and n0 < n < n1: a.add_patch(Circle((e, n), 5, fill=False, ec='red', lw=1.4)); a.text(e + 6, n + 3, i, color='red', fontsize=12)
        a.plot([e0 + 8, e0 + 28], [n0 + 6] * 2, color='white', lw=4); a.text(e0 + 18, n0 + 8, '20 м', color='white', ha='center', fontsize=11)
    fig.tight_layout(); fig.savefig(H / 'figures' / 'sand-pit.jpg', dpi=95, pil_kwargs={'quality': 88})
