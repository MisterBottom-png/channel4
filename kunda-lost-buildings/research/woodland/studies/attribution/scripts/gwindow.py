"""G между снимком 1959 года и деревьями, выросшими на её дне. Запускать после g1951.py (нужен OJ_WORK/g1951.npy).
OJ_WORK/laz: 597640 за 2009 tava, 2014, 2019, 2021 madal. Лесная опись берётся из WFS metsaregister."""
import g1951 as g, csv, json, cv2, laspy, requests, numpy as np
from g1951 import A, W, E0, N0, GX, GY, r, photo, only_pit, shade
from concurrent.futures import ProcessPoolExecutor, ThreadPoolExecutor
from scipy.ndimage import gaussian_filter as gf
Z = np.load(W / 'g1951.npy'); D = only_pit(Z); YS = ('2009_tava', '2014_madal', '2019_madal', '2021_madal'); WFS = 'https://gsavalik.envir.ee/geoserver/wfs'
SHED = ((641001, 6597235), (641302, 6597222), (640645, 6597328)); TREE = {'на дне': (4.6, -.1), 'на северном склоне': (.9, 1.6)}
def save(n, H, R):
    with open(A / 'tables' / n, 'w', encoding='utf-8', newline='') as f: w = csv.writer(f, lineterminator='\n'); w.writerow(H); w.writerows(R)
def light(el, az): g.sun = lambda ut: (np.radians(el), np.radians(az)); return shade(D, 0, False)
def hp(a): a = gf(a, .5); return a - gf(a, 5)
def fit(I, T, R=24):   # до 12 м: по кронам ошибка места на V 2419 около 11 м
    t = T[GY - 12:GY + 13, GX - 24:GX + 25].astype('f4'); a = I[GY - 12 - R:GY + 13 + R, GX - 24 - R:GX + 25 + R].astype('f4'); _, v, _, l = cv2.minMaxLoc(cv2.matchTemplate(a, t, cv2.TM_CCOEFF_NORMED))
    b = a[l[1]:l[1] + 25, l[0]:l[0] + 49]; w = t - t.mean(); return float(v), float((b * w).sum() / (w ** 2).sum())
def sheds(k):
    """Насколько темна тень сарая и куда она падает: сарай мерим на всём кадре."""
    from PIL import Image, ImageOps
    im = np.asarray(ImageOps.exif_transpose(Image.open(W / f'photos/{k}.jpg')).convert('L')); out = []
    for e, n in SHED:
        M = np.array([[r, 0, e - 30 - 640000], [0, r, 6598800 - n - 30], [0, 0, 1.]]); p = cv2.warpPerspective(im, g.MT[str(k)] @ M, (120, 120), flags=cv2.INTER_AREA | cv2.WARP_INVERSE_MAP).astype(float); b = np.median(p); q = p[30:90, 30:90]
        big = lambda m: (lambda c: c[3][1 + np.argmax(c[2][1:, 4])])(cv2.connectedComponentsWithStats(m.astype('u1'))); d = big(q < b * .72) - big(q > b * 1.35); out.append(((b - q.min()) / b, np.degrees(np.arctan2(-d[0], d[1])) % 360))
    return out
def load(y):
    o = []
    with laspy.open(str(W / f'laz/597640_{y}.laz'), laz_backend=laspy.LazBackend.Lazrs) as f:
        for k in f.chunk_iterator(5000000): x, n = np.array(k.x), np.array(k.y); j = (abs(x - E0) < 16) & (abs(n - N0) < 12); o.append(np.c_[x - E0, n - N0, np.array(k.z)][j])
    return np.concatenate(o)
def ground(x, y): return float(Z[int((300 - y) / r), int((x + 400) / r)])
def wfs(t, q): return requests.get(WFS, timeout=60, params=dict(service='WFS', version='2.0.0', request='GetFeature', typeNames=t, srsName='EPSG:3301', outputFormat='application/json', **q)).json()['features']
def speed():
    """Возраст и средняя высота деревьев в выделах 10 x 10 км вокруг."""
    p = W / 'elements.json'
    if p.exists(): return json.loads(p.read_text())
    B = [(636000 + 2000 * i, 6593000 + 2000 * j) for i in range(5) for j in range(5)]
    with ThreadPoolExecutor(5) as ex:
        I = sorted({f['properties']['id'] for l in ex.map(lambda b: wfs('metsaregister:eraldis', dict(bbox=f'{b[0]},{b[1]},{b[0] + 2000},{b[1] + 2000},EPSG:3301')), B) for f in l if f['properties'].get('keskm_vanus')})
        E = [f['properties'] for l in ex.map(lambda c: wfs('metsaregister:eraldis_element', dict(cql_filter='eraldis_id IN (%s)' % ','.join(map(str, c)))), [I[i:i + 100] for i in range(0, len(I), 100)]) for f in l]
    p.write_text(json.dumps(E)); return E

if __name__ == '__main__':
    with ProcessPoolExecutor(4) as ex: P = dict(zip(YS, ex.map(load, YS)))
    out = []
    for k in (141951, 141950):
        s = sheds(k); amp = min(a for a, _ in s); im = photo(k); q = im[GY - 6:GY + 6, GX - 18:GX + 18]; print(k, 'тень сараев', np.round([a for a, _ in s], 2), 'солнце с азимута', np.round([b for _, b in s]), 'самое тёмное у G', round((np.median(q) - q.min()) / np.median(q), 2))
        for el in (15, 25, 35, 45, 50):
            for az in (100, 110, 120):
                f = light(el, az); T = hp(f); out.append([k, el, az, round(amp, 2)] + [round(v, 2) for s in (0, 1, .5) for v in fit(hp(im * (1 + amp * s * f)), T)])
    save('g1959.csv', ['кадр', 'высота_солнца', 'азимут_солнца', 'сила_тени_сарая', 'есть_совпадение', 'есть_сила', 'с_ямой_совпадение', 'с_ямой_сила', 'половина_совпадение', 'половина_сила'], out)
    for k in (141951, 141950): o = np.array([q[4:] for q in out if q[0] == k]); print(k, 'совпадение, сила: есть', o[:, :2].max(0), 'с ямой не меньше', o[:, 2:4].min(0), 'вдвое слабее', o[:, 4:].min(0))
    R = []; rim = np.median([ground(x, y) for x in range(-8, 9) for y in (-4.5, 4.5)])
    for n, (x, y) in TREE.items():
        top = []
        for t in YS: q = P[t]; top.append(round(float(q[np.hypot(q[:, 0] - x, q[:, 1] - y) < 1.2][:, 2].max() - ground(x, y)), 1))
        q = P['2021_madal']; h = q[:, 2] - ground(x, y); cx, cy, c = x, y, []
        for a in range(1, 13):
            for _ in range(4):
                m = (np.hypot(q[:, 0] - cx, q[:, 1] - cy) < .45) & (h > a) & (h <= a + 1)
                if m.sum() > 1: cx, cy = np.median(q[m, 0]), np.median(q[m, 1])
            if m.sum() > 1: c.append((cx, cy))
        R.append([n, round(E0 + x, 1), round(N0 + y, 1), round(rim - ground(x, y), 1), *top, len(c), round(float(np.hypot(*np.ptp(np.array(c), axis=0))), 2)]); print(*R[-1])
    save('g-trees.csv', ['место', 'E_m', 'N_m', 'ниже_края_м', *['высота_' + y[:4] for y in YS], 'слоёв_ствола_из_12', 'разброс_ствола_м'], R)
    E = [e for e in speed() if e.get('vanus') and e.get('korgus') and e['rinne_kood'] == '1']; S = []
    for sp, n in (('MA', 'сосна'), ('KU', 'ель'), ('KS', 'берёза'), ('HB', 'осина'), ('LV', 'серая ольха'), (None, 'все')):
        for lo, hi in ((13, 15), (15, 17), (17, 19)): v = [e['vanus'] for e in E if lo <= e['korgus'] < hi and sp in (None, e['puuliik_kood'])]; S.append([n, f'{lo}–{hi}', len(v), *(round(float(np.percentile(v, p))) for p in (5, 50))])
    save('tree-speed.csv', ['порода', 'средняя_высота_м', 'записей', 'возраст_5_процентов', 'возраст_середина'], S); [print(*s) for s in S]
    for e in E:
        if e['eraldis_id'] == 5511637: print('выдел у G:', e['puuliik_kood'], 'возраст', e['vanus'], 'высота', e['korgus'], 'год рождения по описи', e.get('sunniaasta'))
    import matplotlib; matplotlib.use('Agg'); import matplotlib.pyplot as plt
    im = photo(141951); s = (slice(GY - 50, GY + 50), slice(GX - 60, GX + 60)); lo, hi = np.percentile(im[s], [.5, 99.8]); fig, ax = plt.subplots(1, 3, figsize=(18, 5.6), gridspec_kw=dict(width_ratios=(1, 1, 1.05)))
    for a, v, t in zip(ax, (im, im * (1 + .51 * light(30, 113))), ('1959 год, снимок как есть', 'Расчёт: так выглядела бы нынешняя G')):
        a.imshow(v[s], cmap='gray', vmin=lo, vmax=hi, extent=(-30, 30, -25, 25), interpolation='bicubic'); a.set_title(t, fontsize=14, loc='left'); a.set_axis_off(); a.plot([-28, -18], [-23] * 2, color='#ff3b30', lw=4); a.text(-23, -21.8, '10 м', color='#ff3b30', ha='center', fontsize=12)
    a = ax[2]; q = P['2021_madal']; q = q[(abs(q[:, 1] + .15) < .6) & (abs(q[:, 0]) < 14)]; x = np.arange(-14, 14, .5); a.fill_between(x, [ground(v, -.15) - rim for v in x], -4, color='#c9a66b'); a.scatter(q[:, 0], q[:, 2] - rim, s=3, c='#1b5e20'); a.annotate('ствол на дне G', (4.6, 5), (-9, 6), fontsize=13, color='#ff3b30', arrowprops=dict(arrowstyle='->', color='#ff3b30', lw=2)); a.set_ylim(-4, 22); a.set_aspect('auto')
    a.set_title('Разрез G с запада на восток, лазер 2021', fontsize=14, loc='left'); a.set_ylabel('метры от края ямы'); a.set_xlabel('метры от центра ямы'); fig.tight_layout(); fig.savefig(A / 'figures/gwindow.jpg', dpi=85, pil_kwargs={'quality': 88})
