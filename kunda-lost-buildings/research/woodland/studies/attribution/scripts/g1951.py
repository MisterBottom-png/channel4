"""Была ли G на снимке 25 июля 1951 года. Тень сегодняшней ямы рассчитана по лазеру 2021 года и сравнена со снимком.
OJ_WORK: laz/597640_2021_madal.laz и photos/<номер>.jpg с Fotoladu (скачиваются сами, если их нет)."""
import csv, os
import cv2, laspy, requests, numpy as np
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path
from PIL import Image, ImageOps
from scipy.ndimage import distance_transform_edt, gaussian_filter as gf, map_coordinates, maximum_filter
Image.MAX_IMAGE_PIXELS = None
A = Path(__file__).resolve().parents[1]; W = Path(os.environ['OJ_WORK']); r = .5; cv2.setNumThreads(1)
MT = {q['frame']: np.array([float(q[f'H{i}']) for i in range(9)]).reshape(3, 3) for q in csv.DictReader(open(A / 'tables/photo-matrices.csv'))}
E0, N0 = next((float(q['E_m']), float(q['N_m'])) for q in csv.DictReader(open(A / 'tables/index75.csv', encoding='utf-8-sig')) if q['id'] == 'G' and q['main'] == '1')
FR = (218587, 214644, 214643, 214613); X0, Y1, NX, NY = E0 - 400, N0 + 300, 998, 1200; GX, GY = int(400 / r), int(300 / r)

def dem():
    a = np.zeros((NY, NX)); c = a.copy()
    with laspy.open(str(W / 'laz/597640_2021_madal.laz'), laz_backend=laspy.LazBackend.Lazrs) as f:
        for k in f.chunk_iterator(5000000):
            x, n = np.array(k.x), np.array(k.y); j = (x > X0) & (x < X0 + NX * r) & (n < Y1) & (n > Y1 - NY * r) & (np.asarray(k.classification) == 2)
            i = (((Y1 - n[j]) / r).astype(int), ((x[j] - X0) / r).astype(int)); np.add.at(a, i, np.array(k.z)[j]); np.add.at(c, i, 1)
    i = distance_transform_edt(c == 0, return_distances=False, return_indices=True); return (a / np.maximum(c, 1))[tuple(i)]

def sun(ut, doy=206):
    la, B = np.radians(59.49), 2 * np.pi * (doy - 81) / 364; eq = 9.87 * np.sin(2 * B) - 7.53 * np.cos(B) - 1.5 * np.sin(B)
    H = np.radians(15 * (ut + 26.49 / 15 + eq / 60 - 12)); d = np.radians(23.45) * np.sin(2 * np.pi * (284 + doy) / 365)
    return np.arcsin(np.sin(la) * np.sin(d) + np.cos(la) * np.cos(d) * np.cos(H)), np.arctan2(np.sin(H), np.cos(H) * np.sin(la) - np.tan(d) * np.cos(la)) + np.pi

def shade(Z, ut, flat=True):
    """Свет на склоне относительно ровной земли, минус 1; с отброшенной тенью и размытием снимка."""
    el, az = sun(ut); gy, gx = np.gradient(Z, r); sx, sy = np.sin(az), np.cos(az)
    f = np.clip(np.sin(el) - np.cos(el) * (gx * sx - gy * sy), 0, None) / np.sqrt(1 + gx ** 2 + gy ** 2) / np.sin(el); y, x = np.mgrid[:Z.shape[0], :Z.shape[1]]
    for s in np.arange(.5, 9, .5): f[map_coordinates(Z, [y - sy * s / r, x + sx * s / r], order=1, mode='nearest') > Z + s * np.tan(el) + .05] = 0
    f = gf(np.clip(f, 0, 1.6) - 1, 1.3); return f - gf(f, 12) if flat else f

def photo(k):
    p = W / f'photos/{k}.jpg'
    if not p.exists(): p.parent.mkdir(exist_ok=True); p.write_bytes(requests.get(f'https://fotoladu.maaruum.ee/download_arhiiv.php?id={k}', timeout=90).content)
    im = np.asarray(ImageOps.exif_transpose(Image.open(p)).convert('L')); M = np.array([[r, 0, X0 + r / 2 - 640000], [0, r, 6598800 - Y1 + r / 2], [0, 0, 1.]])
    return cv2.warpPerspective(im, MT[str(k)] @ M, (NX, NY), flags=cv2.INTER_AREA | cv2.WARP_INVERSE_MAP).astype(float)
def high(a): a = gf(a, .6); return a - gf(a, 12)
def match(I, T, y, x, R=24, h=22, w=28):
    """Лучшее совпадение при сдвиге до 12 м и сила тени в тонах снимка."""
    t = T[y - h:y + h + 1, x - w:x + w + 1].astype('f4'); a = I[y - h - R:y + h + R + 1, x - w - R:x + w + R + 1].astype('f4'); _, v, _, l = cv2.minMaxLoc(cv2.matchTemplate(a, t, cv2.TM_CCOEFF_NORMED))
    b = a[l[1]:l[1] + 2 * h + 1, l[0]:l[0] + 2 * w + 1]; q = t - t.mean(); return v, float((b * q).sum() / (q ** 2).sum())

def only_pit(Z):
    g = (np.arange(-60, 60) + .5) * r; X, Y = np.meshgrid(g, -g); z = Z[GY - 60:GY + 60, GX - 60:GX + 60]; q = ~((abs(X) < 14) & (abs(Y) < 8)) & (np.hypot(X, Y) < 26); M = np.stack([X, Y, X * Y, X ** 2, Y ** 2, np.ones_like(X)], -1)
    D = np.zeros(Z.shape); D[GY - 60:GY + 60, GX - 60:GX + 60] = (z - M @ np.linalg.lstsq(M[q], z[q], rcond=None)[0]) * np.clip((18 - np.hypot(X, Y * 1.4)) / 4, 0, 1); return D

def frame(k):
    Z = np.load(W / 'g1951.npy'); D = only_pit(Z); im = photo(k); I = high(im); m = gf(im, 10); tone = m[GY - 10:GY + 10, GX - 10:GX + 10].mean(); out = []
    for ut in range(6, 16):
        T = shade(Z, ut); g = match(I, T, GY, GX); row = [k, ut, round(np.degrees(sun(ut)[1]) % 360), *g]
        if ut in (9, 11, 13):   # контроль: прочие неровности открытой земли и перевёрнутый рельеф
            Ti = shade(2 * gf(Z, 25) - Z, ut); e = np.sqrt(gf(T ** 2, 8)); q = e * (m > tone - 30); q[:60] = q[-60:] = 0; q[:, :60] = q[:, -60:] = 0; q[GY - 50:GY + 50, GX - 60:GX + 60] = 0
            P = np.argwhere((q == maximum_filter(q, 41)) & (q > .07)); c = np.array([match(I, T, y, x) for y, x in P]); ci = np.array([match(I, Ti, y, x)[0] for y, x in P])
            row += [len(P), np.median(c[:, 0]), np.median(ci), int((c[:, 0] > ci).sum()), c[:, 1].min(), np.median(c[:, 1]), int((c[:, 1] <= g[1]).sum())] + [match(high(im + np.median(c[:, 1]) * shade(D * s, ut, False)), T, GY, GX)[1] for s in (1, .5, .25)]
        out.append(row)
    return out, im

if __name__ == '__main__':
    if not (W / 'g1951.npy').exists(): np.save(W / 'g1951.npy', dem())
    with ProcessPoolExecutor(4) as ex: R = list(ex.map(frame, FR))
    H = ['кадр', 'час_UTC', 'азимут_солнца', 'G_совпадение', 'G_сила', 'контролей', 'контроль_совпадение', 'перевёрнутый_совпадение', 'верный_лучше', 'контроль_сила_мин', 'контроль_сила_середина', 'контролей_слабее_G', 'вставка_полная', 'вставка_половина', 'вставка_четверть']
    with open(A / 'tables/g1951.csv', 'w', encoding='utf-8', newline='') as f:
        w = csv.writer(f, lineterminator='\n'); w.writerow(H)
        for o, _ in R:
            for q in o: q = [round(float(v), 2) if isinstance(v, (float, np.floating)) else v for v in q]; w.writerow(q + [''] * (15 - len(q))); print(*q) if len(q) > 5 else None
            print('  G по всем часам: совпадение до %.2f, сила до %.0f' % (max(q[3] for q in o), max(q[4] for q in o)))
    import matplotlib; matplotlib.use('Agg'); import matplotlib.pyplot as plt
    D = only_pit(np.load(W / 'g1951.npy')); im = R[0][1]; s = (slice(GY - 50, GY + 50), slice(GX - 60, GX + 60)); lo, hi = np.percentile(im[s], [.5, 99.5]); fig, ax = plt.subplots(1, 3, figsize=(17, 5.4))
    for a, k, t in zip(ax, (0, 1, .5), ('Снимок 25.07.1951, как есть', 'Расчёт: так выглядела бы нынешняя G', 'Расчёт: яма вдвое мельче')):
        a.imshow((im + 90 * shade(D * k, 11, False))[s], cmap='gray', vmin=lo, vmax=hi, extent=(-30, 30, -25, 25), interpolation='bicubic'); a.set_title(t, fontsize=14, loc='left'); a.set_axis_off(); a.plot([-28, -18], [-23] * 2, color='#ff3b30', lw=4); a.text(-23, -21.8, '10 м', color='#ff3b30', ha='center', fontsize=12)
    fig.tight_layout(); fig.savefig(A / 'figures/g1951.jpg', dpi=85, pil_kwargs={'quality': 88})
