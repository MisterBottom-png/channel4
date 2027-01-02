"""Привязка снимков 1951 года по кронам старого сосняка и проверка просветов на местах N и L.
OJ_WORK: laz/598640_2021_madal.laz, photos/raw214644.jpg и raw218587.jpg (Fotoladu). Выдел 9962047 берётся из WFS metsaregister:eraldis."""
import csv, os, laspy, requests, numpy as np, cv2 as cv
from pathlib import Path
from PIL import Image, ImageOps
from scipy.ndimage import gaussian_filter as gf, map_coordinates as mc
from scipy.interpolate import griddata
from shapely import contains_xy
from shapely.geometry import shape, Point
H = Path(__file__).resolve().parents[1]; W = Path(os.environ['OJ_WORK']); Image.MAX_IMAGE_PIXELS = None
rd = lambda p: list(csv.DictReader(open(H / 'tables' / p, encoding='utf-8-sig')))
OBJ = [(r['id'], float(r['E_m']), float(r['N_m'])) for r in rd('index75.csv') if r['main'] == '1' and r['id'][0] in 'NL']
X0, X1, Y0, Y1, S, PAD, R = 640320, 640610, 6598190, 6598450, .5, 60, 40; NX, NY = int((X1 - X0) / S), int((Y1 - Y0) / S)
GX, GY = np.meshgrid(X0 + (np.arange(NX) + .5) * S, Y1 - (np.arange(NY) + .5) * S); FR = (214644, 218587)

def crowns():
    """Высота крон над землёй, шаг 0,5 м."""
    top = np.full((NY, NX), -1e9); g = np.zeros((NY // 4 + 1, NX // 4 + 1)); c = g.copy()
    with laspy.open(W / 'laz' / '598640_2021_madal.laz', laz_backend=laspy.LazBackend.Lazrs) as r:
        for k in r.chunk_iterator(3000000):
            x, y, z, q = np.array(k.x), np.array(k.y), np.array(k.z), np.asarray(k.classification)
            j = (x > X0) & (x < X1) & (y > Y0) & (y < Y1) & (q != 7) & (q != 18) & (z < 85); x, y, z, q = x[j], y[j], z[j], q[j]
            a, b = ((x - X0) / S).astype(int), ((Y1 - y) / S).astype(int); np.maximum.at(top, (b, a), z); m = q == 2
            np.add.at(g, (b[m] // 4, a[m] // 4), z[m]); np.add.at(c, (b[m] // 4, a[m] // 4), 1)
    i = np.nonzero(c); gg = griddata(np.c_[i], g[i] / c[i], tuple(np.mgrid[:g.shape[0], :g.shape[1]]), 'nearest')
    return np.where(top > -1e8, top - np.kron(gg, np.ones((4, 4)))[:NY, :NX], 0)

def photo(k):
    m = next(r for r in rd('photo-matrices.csv') if r['frame'] == str(k)); M = np.array([float(m[f'H{i}']) for i in range(9)]).reshape(3, 3)
    im = np.asarray(ImageOps.exif_transpose(Image.open(W / 'photos' / f'raw{k}.jpg')).convert('L'))
    A = np.array([[S, 0, X0 - PAD * S + S / 2 - 640000], [0, S, 6598800 - Y1 - PAD * S + S / 2], [0, 0, 1.]])
    return cv.warpPerspective(im, M @ A, (NX + 2 * PAD, NY + 2 * PAD), flags=cv.INTER_AREA | cv.WARP_INVERSE_MAP).astype(float)

hp = lambda a: gf(a, 1.6) - gf(a, 8)
def match(T, mask, I):
    """Сдвиг снимка относительно лазера: лучший, его корреляция и второй по силе пик."""
    o = np.zeros((2 * R + 1,) * 2); t = T[mask]; t = (t - t.mean()) / t.std()
    for dy in range(-R, R + 1):
        for dx in range(-R, R + 1):
            a = I[PAD + dy:PAD + dy + NY, PAD + dx:PAD + dx + NX][mask]; o[dy + R, dx + R] = np.mean(t * (a - a.mean())) / a.std()
    i, j = np.unravel_index(o.argmax(), o.shape); q = o.copy(); q[max(0, i - 5):i + 6, max(0, j - 5):j + 6] = -9
    return (j - R) * S, (R - i) * S, o.max(), q.max()

if __name__ == '__main__':
    J = requests.get('https://gsavalik.envir.ee/geoserver/wfs', timeout=60, params=dict(service='WFS', version='2.0.0', request='GetFeature', typeNames='metsaregister:eraldis', srsName='EPSG:3301', outputFormat='application/json', bbox='640320,6598190,640610,6598450,EPSG:3301')).json()['features']
    P = next(f for f in J if f['properties']['id'] == 9962047); p = P['properties']; G = shape(P['geometry']); old = contains_xy(G.buffer(-1), GX, GY)
    print('выдел', p['kvartali_nr'], p['eraldise_nr'], p['invent_kp'], 'тип', p['kasvukoht_kood'], 'возраст', p['keskm_vanus'], 'ямы', [i for i, e, n in OBJ if G.contains(Point(e, n))])
    C = crowns(); I = {k: photo(k) for k in FR}; mx, my = np.median(GX[old]), np.median(GY[old]); rows = []; SH = {}
    for k in FR:
        for name, m in (('весь', old), ('запад', old & (GX < mx)), ('восток', old & (GX >= mx)), ('юг', old & (GY < my)), ('север', old & (GY >= my))):
            e, n, r, r2 = match(hp(C), m, hp(I[k])); rows.append([k, name, e, n, round(r, 3), round(r2, 3)]); print(*rows[-1])
            if name == 'весь': SH[k] = e, n
    e, n, r, r2 = match(hp(I[FR[0]][PAD:-PAD, PAD:-PAD]), np.ones((NY, NX), bool), hp(I[FR[1]])); rows.append([FR[1], 'к кадру 214644', e, n, round(r, 3), round(r2, 3)]); print(*rows[-1])
    print('расхождение двух путей, м', np.subtract(np.subtract(SH[FR[1]], SH[FR[0]]), (e, n)))
    with open(H / 'tables' / 'crown-match.csv', 'w', encoding='utf-8', newline='') as f:
        w = csv.writer(f, lineterminator='\n'); w.writerow(['кадр', 'часть_леса', 'сдвиг_E_м', 'сдвиг_N_м', 'корреляция', 'второй_пик']); w.writerows(rows)
    F = {}
    for k in FR: a = I[k]; m = gf(a, 20); F[k] = gf((a - m) / np.sqrt(gf((a - m) ** 2, 20)), .6)
    u = np.arange(-4, 4.1, .5); dx, dy = np.meshgrid(u, u); q = np.hypot(dx, dy) < 3.5; dx, dy = dx[q], dy[q]
    tone = lambda e, n: float(np.mean([mc(F[k], [(Y1 - (n + SH[k][1] + dy)) / S - .5 + PAD, (e + SH[k][0] + dx - X0) / S - .5 + PAD], order=1) for k in FR]))
    rng = np.random.default_rng(5); xy = np.array([o[1:] for o in OBJ]); bg = []
    while len(bg) < 3000:
        z = rng.uniform([640335, 6598205], [640595, 6598435])
        if np.hypot(*(xy - z).T).min() > 11: bg.append(tone(*z))
    bg = np.array(bg); out = [[i, round(tone(e, n), 2), round(float((bg <= tone(e, n)).mean()), 2)] for i, e, n in OBJ]
    for o in out: print(*o)
    v = np.array([o[2] for o in out]); print('в крайних 10%', int(((v < .05) | (v > .95)).sum()), 'из 18, случайно ждём 1,8')
    for g in 'NL':
        t = np.mean([o[1] for o in out if o[0][0] == g]); r = np.array([bg[rng.choice(3000, 9, False)].mean() for _ in range(5000)]); lim = np.percentile(abs(r - r.mean()), 95)
        print(g, 'средний тон', round(t, 2), 'случайно не слабее', round(float((abs(r - r.mean()) >= abs(t - r.mean())).mean()), 2), 'порог', round(lim, 2))
    glade = tone(640327, 6598228); print('открытая поляна', round(glade, 2))
    for name, val in (('как поляна', glade), ('густая тень', -1.5)):
        print(name, {k: round(float(np.mean([abs(np.r_[np.full(k, val), bg[rng.choice(3000, 9 - k, False)]].mean() - bg.mean()) > lim for _ in range(2000)])), 2) for k in range(1, 10)})
    with open(H / 'tables' / 'canopy-1951.csv', 'w', encoding='utf-8', newline='') as f:
        w = csv.writer(f, lineterminator='\n'); w.writerow(['яма', 'тон_1951', 'доля_случайных_мест_не_светлее']); w.writerows(out)
    import matplotlib; matplotlib.use('Agg'); import matplotlib.pyplot as plt; from matplotlib.patches import Circle
    fig, ax = plt.subplots(1, 2, figsize=(17, 8.4)); k = FR[0]; de, dn = SH[k]
    im = mc(I[k], [(Y1 - (GY + dn)) / S - .5 + PAD, (GX + de - X0) / S - .5 + PAD], order=1); lo, hi = np.percentile(im, [1, 99])
    for a, b, v0, v1, t in ((ax[0], im, lo, hi, '25 июля 1951 года, привязка по кронам'), (ax[1], C, 0, 28, 'Кроны в 2021 году. Светлее — выше')):
        a.imshow(b, cmap='gray', vmin=v0, vmax=v1, extent=(X0, X1, Y0, Y1)); a.set_title(t, fontsize=15, loc='left'); a.set_axis_off()
        for g in getattr(G, 'geoms', [G]): a.plot(*g.exterior.xy, color='#35e06a', lw=1.6)
        for i, e, n in OBJ: a.add_patch(Circle((e, n), 5, fill=False, ec='red', lw=1.3)); a.text(e + 6, n + 3, i, color='yellow', fontsize=10, weight='bold')
        a.set_xlim(X0, X1); a.set_ylim(Y0, Y1); a.plot([X0 + 10, X0 + 60], [Y0 + 8] * 2, color='cyan', lw=4); a.text(X0 + 35, Y0 + 11, '50 м', color='cyan', ha='center', fontsize=11)
    fig.tight_layout(); fig.savefig(H / 'figures' / 'crowns.jpg', dpi=95, pil_kwargs={'quality': 88})
