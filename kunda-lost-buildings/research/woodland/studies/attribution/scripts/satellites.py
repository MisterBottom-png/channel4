"""Спутниковые кадры USGS над ямами: список, привязка уменьшенных копий 1973–1980 годов, тон леса над ямами.
OJ_WORK/sat: копии кадров (скачиваются сами) и ortho.jpg, WMS fotokaart EESTIFOTO, 634000,6593000–648000,6605000, 10 м."""
import csv, json, os, re
os.environ['OPENCV_IO_MAX_IMAGE_PIXELS'] = str(2 ** 40)
import cv2, pyproj, requests, numpy as np
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path
from scipy.ndimage import gaussian_filter as gf
from shapely.geometry import Point, Polygon
H = Path(__file__).resolve().parents[1]; W = Path(os.environ['OJ_WORK']) / 'sat'; U = 'https://earthexplorer.usgs.gov/'
X0, Y1, NX, NY = 636000, 6602500, 850, 800; BASE = 'D3C1208-100024A021'
SETS = {'5e839febdccb64b3': 'CORONA, 1960–1972', '5e839ff7d71d4811': 'KH-9, обзорная камера', '5e7c41f3ffaaf662': 'KH-9, подробная камера'}
USE = ['D3C1206-300353A010', 'D3C1207-300407A010', BASE, 'D3C1210-200209F009', 'D3C1211-300493A004', 'D3C1212-400760A011', 'D3C1213-100085F032', 'D3C1214-200606F005', 'D3C1215-100204F003', 'D3C1216-200506F070']
PIT = {r['id']: (float(r['E_m']), float(r['N_m'])) for r in csv.DictReader(open(H / 'tables/index75.csv', encoding='utf-8-sig')) if r['main'] == '1'}
T = pyproj.Transformer.from_crs(4326, 3301, always_xy=True)

def catalogue():
    lo, la = pyproj.Transformer.from_crs(3301, 4326, always_xy=True).transform(640450, 6598300); rows = []; h = {'X-Requested-With': 'XMLHttpRequest'}
    c = [{'c': str(i), 'a': la + y, 'o': lo + x} for i, (x, y) in enumerate(((-.01, -.01), (.01, -.01), (.01, .01), (-.01, .01)))]
    for d, name in SETS.items():
        s = requests.Session(); s.get(U, timeout=40)
        for q in ({'tab': 1, 'destination': 2, 'coordinates': c, 'format': 'dms', 'dStart': '', 'dEnd': '', 'searchType': 'Std', 'includeUnknownCC': '1', 'maxCC': 100, 'minCC': 0, 'months': [''] + [str(i) for i in range(12)], 'pType': 'polygon'}, {'tab': 2, 'destination': 4, 'cList': [d], 'selected': 0}): s.post(U + 'tabs/save', headers=h, data={'data': json.dumps(q)}, timeout=40)
        for p in range(1, 9):
            t = s.post(U + 'scene/search', headers=h, data={'datasetId': d, 'resultsPerPage': 100, 'pageNum': p}, timeout=60).text; n = 0
            for m in re.finditer(r'<tr id="resultRow_\w+?_([^"]+)"(.*?)</tr>', t, re.S):
                g = lambda k: (re.search(k + r': </strong>([^<]*)', m[2]) or ['', ''])[1].strip(); n += 1
                rows.append([name, m[1], g('Acquisition Date'), g('Camera Resolution'), 'да' if 'downloadNoAuth' in m[2] else 'нет', re.search(r'data-corner-points="([^"]+)"', m[2])[1], re.search(r'"browsePath":"([^"]+)"', m[2])[1].replace('\\/', '/')])
            if n < 100: break
    for r in rows:
        c = list(map(float, r[5].split(','))); q = Polygon([T.transform(c[i + 1], c[i]) for i in range(0, 8, 2)]); r += ['да' if q.contains(Point(PIT[k])) else 'нет' for k in ('N5', 'G')]
    return sorted(rows, key=lambda r: (r[2], r[1]))

def norm(a, s): a = gf(a.astype('f4'), s); b = a - gf(a, 25); return (b / (np.sqrt(gf(b ** 2, 25)) + 2)).astype('f4')
def onto(c, A): return cv2.warpAffine(c, A.astype('f4'), (NX, NY), flags=cv2.INTER_LINEAR | cv2.WARP_INVERSE_MAP)
def refine(c, A, ref, steps):
    for rad, tile, th in steps:
        q, r, P = norm(onto(c, A), 1.2), norm(ref, 1.2), []
        for y in range(rad, NY - tile - rad, tile // 2):
            for x in range(rad, NX - tile - rad, tile // 2):
                _, v, _, l = cv2.minMaxLoc(cv2.matchTemplate(r[y - rad:y + tile + rad, x - rad:x + tile + rad], q[y:y + tile, x:x + tile], cv2.TM_CCOEFF_NORMED))
                if v > .33 and 0 < l[0] < 2 * rad and 0 < l[1] < 2 * rad: P.append((x + tile / 2, y + tile / 2, l[0] - rad, l[1] - rad))
        P = np.array(P); A, k = cv2.estimateAffine2D((P[:, :2] + P[:, 2:]).astype('f4'), (np.c_[P[:, :2], np.ones(len(P))] @ A.T).astype('f4'), method=cv2.RANSAC, ransacReprojThreshold=th)
    return A, int(k.sum())

def base():
    o = cv2.imread(str(W / 'ortho.jpg'), 0)[250:250 + NY, 200:200 + NX]; c = cv2.imread(str(W / f'{BASE}.jpg'), 0)[:, 12365:14765].astype('f4')
    w = np.array([[645270, 6604380], [639550, 6602350], [641420, 6595350], [643750, 6594050]], float); s = np.c_[(w[:, 0] - X0) / 10, (Y1 - w[:, 1]) / 10, np.ones(4)]
    d = np.array([[1343, 427], [818, 672], [1055, 1320], [1285, 1425]]) * 2400 / 2156; A = np.linalg.lstsq(s, d, rcond=None)[0].T   # четыре опоры вручную: косы и края болота
    A, n = refine(c, A, o, ((40, 120, 12), (20, 90, 6), (8, 70, 4), (5, 60, 2.5))); return onto(c, A), n

def one(a):
    n, corner, g = a; im = cv2.imread(str(W / f'{n}.jpg'), 0); c = list(map(float, corner.split(','))); q = np.array([T.transform(c[i + 1], c[i]) for i in range(0, 8, 2)]) - [640450, 6598000]
    v = cv2.getPerspectiveTransform(q.astype('f4'), np.array([[0, 0], [1, 0], [1, 1], [0, 1]], 'f4'))[:, 2]; x = int(v[0] / v[2] * im.shape[1]); x = max(0, min(im.shape[1] - 3600, x - 1800)); im = im[:, x:x + 3600]
    cl = cv2.createCLAHE(4, (8, 8)); s = cv2.SIFT_create(12000, contrastThreshold=.02); k1, d1 = s.detectAndCompute(cl.apply(g.clip(0, 255).astype('u1')), None); k2, d2 = s.detectAndCompute(cl.apply(im), None)
    m = [p for p, r in cv2.BFMatcher().knnMatch(d1, d2, k=2) if p.distance < .82 * r.distance]
    A, _ = cv2.estimateAffine2D(np.float32([k1[p.queryIdx].pt for p in m]), np.float32([k2[p.trainIdx].pt for p in m]), method=cv2.RANSAC, ransacReprojThreshold=6, maxIters=20000, confidence=.999)
    A, k = refine(im.astype('f4'), A, g, ((12, 90, 4), (6, 70, 2.5), (4, 60, 1.8))); return n, onto(im.astype('f4'), A), k

if __name__ == '__main__':
    R = catalogue(); D = {r[1]: r for r in R}
    with open(H / 'tables/satellites.csv', 'w', encoding='utf-8', newline='') as f:
        w = csv.writer(f, lineterminator='\n'); w.writerow(['съёмка', 'кадр', 'дата', 'камера_или_детали', 'оцифрован_бесплатно', 'углы_широта_долгота', 'уменьшенная_копия', 'накрывает_N5', 'накрывает_G']); w.writerows(R)
    print('кадров', len(R), 'накрывают N5', sum(r[7] == 'да' for r in R), 'G', sum(r[8] == 'да' for r in R), 'бесплатно с G', [(r[1], r[2]) for r in R if r[4] == 'да' and r[8] == 'да'])
    for n in USE:
        if not (W / f'{n}.jpg').exists(): (W / f'{n}.jpg').write_bytes(requests.get(D[n][6], timeout=90).content)
    g, n0 = base(); out = []; IM = {BASE: g}; K = {BASE: n0}
    with ProcessPoolExecutor(4) as ex:
        for n, z, k in ex.map(one, [(n, D[n][5], g) for n in USE if n != BASE]): IM[n] = z; K[n] = k
    at = lambda z, p: float(cv2.blur(z, (3, 3))[int((Y1 - p[1]) / 10), int((p[0] - X0) / 10)])
    for n in USE:
        z = IM[n]; lo, hi = np.percentile(z[330:640, 360:560], [10, 90]); t = {k: (at(z, p) - lo) / (hi - lo) for k, p in PIT.items()}
        row = [n, D[n][2], K[n]]
        for s in ('NL', 'ABCDEF'): v = [t[k] for k in t if k[0] in s]; row += [round(float(np.median(v)), 2), round(max(v), 2)]
        out.append(row + [round(t['G'], 2)]); print(*out[-1])
    with open(H / 'tables/satellite-tone.csv', 'w', encoding='utf-8', newline='') as f:
        w = csv.writer(f, lineterminator='\n'); w.writerow(['кадр', 'дата', 'согласных_участков', 'N_L_середина', 'N_L_наибольшее', 'A_F_середина', 'A_F_наибольшее', 'G']); w.writerows(out)
    import matplotlib; matplotlib.use('Agg'); import matplotlib.pyplot as plt
    fig, ax = plt.subplots(1, 4, figsize=(19, 7.6))
    for a, n in zip(ax, (BASE, 'D3C1210-200209F009', 'D3C1211-300493A004', 'D3C1215-100204F003')):
        z = IM[n][360:590, 385:530]; lo, hi = np.percentile(z, [1, 99]); a.imshow(z, cmap='gray', vmin=lo, vmax=hi, extent=(639850, 641300, 6596600, 6598900), interpolation='bicubic'); a.set_axis_off(); d = D[n][2].split('-'); a.set_title('.'.join(d[::-1]), fontsize=16, loc='left')
        for s, c in (('NL', '#ff3b30'), ('ABCDEF', '#ffb000'), ('G', '#00c2ff')): p = np.array([v for k, v in PIT.items() if k[0] in s]); a.scatter(*p.T, s=34, facecolors='none', edgecolors=c, linewidths=1.6, label={'NL': 'N и L', 'ABCDEF': 'A–F', 'G': 'G'}[s])
        a.plot([639900, 640400], [6596680] * 2, color='#ff3b30', lw=4); a.text(640150, 6596710, '500 м', color='#ff3b30', ha='center', fontsize=12)
    ax[0].legend(fontsize=12, loc='upper right'); fig.tight_layout(); fig.savefig(H / 'figures/satellites.jpg', dpi=85, pil_kwargs={'quality': 88})
