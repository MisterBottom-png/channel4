"""Видна ли G на снимке 28 сентября 1968 года (Fotoladu 227887). Запускать после g1951.py.
Сначала по рельефу вокруг, без G, измерен местный сдвиг снимка. Потом тень G ищется свободно. Совпали ли два сдвига?"""
import g1951 as g, csv, cv2, numpy as np
from g1951 import A, W, GX, GY, r, photo, only_pit, shade
from scipy.ndimage import gaussian_filter as gf, maximum_filter
Z = np.load(W / 'g1951.npy'); D = only_pit(Z); im = photo(227887)
def sun(el, az): g.sun = lambda ut: (np.radians(el), np.radians(az))
def hp(a, s): a = gf(a, s); return a - gf(a, 8)
I = hp(im, .7).astype('f4')
def find(t, cy, cx, R=30):
    h, w = t.shape[0] // 2, t.shape[1] // 2; m = cv2.matchTemplate(I[cy - h - R:cy + h + 1 + R, cx - w - R:cx + w + 1 + R], t.astype('f4'), cv2.TM_CCOEFF_NORMED); _, v, _, l = cv2.minMaxLoc(m); return v, (l[0] - R) * r, (R - l[1]) * r
def around():
    """Сдвиг снимка по окнам 40 м вокруг G; сама яма из рельефа убрана, окна рядом с ней не берутся."""
    T = hp(shade(Z - D, 0, False), .3); L = []
    for cy in range(GY - 200, GY + 241, 30):
        for cx in range(GX - 240, GX + 130, 30):
            if abs(cy - GY) < 45 and abs(cx - GX) < 60: continue
            t = T[cy - 40:cy + 41, cx - 40:cx + 41]
            if t.std() < .035 or im[cy - 70:cy + 71, cx - 70:cx + 71].min() < 25: continue
            v, e, n = find(t, cy, cx)
            if v > .33: L.append([(cx - GX) * r, (GY - cy) * r, v, e, n])
    L = np.array(L); k = max(((np.hypot(*(L[:, 3:] - q[3:]).T) < 3) for q in L), key=sum); M = np.c_[np.ones(k.sum()), L[k][:, :2]]; return L, k, np.linalg.lstsq(M, L[k][:, 3:], rcond=None)[0][0]
def halves():
    """Западная и восточная половины отдельно, у места, которое даёт рельеф вокруг (0; -6 м), допуск 2,5 м. Деление выбрано после первого просмотра."""
    ok = cv2.boxFilter((im > 30).astype('f4'), -1, (25, 29)) > .999; O = []
    for el, az in ((20, 140), (25, 150), (27, 155)):
        sun(el, az); F = hp(shade(D, 0, False), .3)
        for nm, a, b in (('западная', -24, 1), ('восточная', 0, 25)):
            for kind, q in (('яма', 1), ('перевёрнутая', -1)):
                m = maximum_filter(cv2.matchTemplate(I, F[GY - 14:GY + 15, GX + a:GX + b][::q].astype('f4'), cv2.TM_CCOEFF_NORMED), 11); w = ok[14:-14, 12:-12]; at = m[GY + 12 - 14, GX + a]; O.append([el, az, nm, kind, round(float(at), 2), round(100 * float((m[w] >= at).mean()), 3), int(w.sum())]); print(*O[-1])
    with open(A / 'tables/g1968-halves.csv', 'w', encoding='utf-8', newline='') as f: w = csv.writer(f, lineterminator='\n'); w.writerow(['высота_солнца', 'азимут_солнца', 'половина', 'форма', 'совпадение', 'случайных_мест_не_хуже_проц', 'проверено_мест']); w.writerows(O)
if __name__ == '__main__':
    halves()
    R = []; ok = cv2.boxFilter((im > 30).astype('f4'), -1, (49, 29))[14:-14, 24:-24] > .999; yy, xx = np.nonzero(ok); tone = gf(im, 8)[14:-14, 24:-24]; n0 = None
    for el, az in ((20, 140), (25, 150), (27, 155)):
        sun(el, az); L, k, s = around(); f = hp(shade(D, 0, False), .3)[GY - 14:GY + 15, GX - 24:GX + 25]; v, e, n = find(f, GY, GX); flip = find(f[::-1], GY, GX)[0]
        m = maximum_filter(np.where(ok, cv2.matchTemplate(I, f.astype('f4'), cv2.TM_CCOEFF_NORMED), -1), 11); y0, x0 = GY - 14 - round(s[1] / r), GX - 24 + round(s[0] / r); at = m[y0, x0]; same = abs(tone[yy, xx] - tone[y0, x0]) < 12; near = np.hypot(yy - y0, xx - x0) * r; ring = (near > 15) & (near < 60)
        q = m[yy, xx] >= at; R.append([el, az, len(L), int(k.sum()), *s.round(1), *(np.std(L[k][:, 3:], 0).round(1)), round(v, 2), e, n, round(float(at), 2), round(flip, 2), round(100 * q.mean(), 2), round(100 * q[same].mean(), 2), round(100 * q[ring].mean(), 2)]); print(*R[-1])
    with open(A / 'tables/g1968.csv', 'w', encoding='utf-8', newline='') as f: w = csv.writer(f, lineterminator='\n'); w.writerow(['высота_солнца', 'азимут_солнца', 'окон', 'согласных_окон', 'сдвиг_по_рельефу_E', 'сдвиг_по_рельефу_N', 'разброс_E', 'разброс_N', 'G_лучшее_совпадение', 'G_сдвиг_E', 'G_сдвиг_N', 'G_совпадение_у_ожидаемого_места', 'перевёрнутая_яма', 'случайных_мест_не_хуже_проц', 'то_же_при_том_же_тоне_проц', 'то_же_в_15_60_м_проц'] ); w.writerows(R)
    import matplotlib; matplotlib.use('Agg'); import matplotlib.pyplot as plt
    sun(25, 150); dx, dy = 0, -6; c = lambda a, x, y: a[GY - round(y / r) - 50:GY - round(y / r) + 50, GX + round(x / r) - 50:GX + round(x / r) + 50]; p = c(im, dx, dy); lo, hi = np.percentile(p, [.5, 99.5]); fig, ax = plt.subplots(1, 3, figsize=(17, 6)); E = (-25, 25, -25, 25)
    for a, q, t in zip(ax, (p, p, 150 * (1 + .6 * c(shade(D, 0, False), 0, 0))), ('28.09.1968, снимок с поправкой привязки', 'То же с контуром нынешней G', 'Рассчитанная тень G в тот день')):
        a.imshow(q, cmap='gray', vmin=lo, vmax=hi, extent=E, interpolation='bicubic'); a.set_title(t, fontsize=14, loc='left'); a.set_axis_off()
    u = (np.arange(-50, 50) + .5) * r; ax[1].contour(u, -u, -c(D, 0, 0), levels=[.4], colors='#ff3b30', linewidths=2); ax[0].plot([-23, -13], [-23] * 2, color='#ff3b30', lw=4); ax[0].text(-18, -22, '10 м', color='#ff3b30', ha='center', fontsize=12); fig.tight_layout(); fig.savefig(A / 'figures/g1968.jpg', dpi=85, pil_kwargs={'quality': 88})
