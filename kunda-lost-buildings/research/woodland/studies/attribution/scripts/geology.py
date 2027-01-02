"""Планы геологов 1957 и 1970-71 годов против ям: привязка, сравнение с лазером, таблицы и рисунок.

Нужны OJ_WORK с laz/<лист>_2022_tava.laz (597639-598641, 599639, 599640), laz/598639_2018_tava.laz, laz/598639_2021_madal.laz и egf/ с файлами фонда:
EGF920-kd-003-nr-004-joonis.pdf и EGF3200-kd-009-nr-004-joonis.pdf (https://fond.egt.ee/fond/egf/920 и /3200).
Скважины читаются из tables/boreholes.csv, столбцы рельефа в нём пересчитываются.
"""
import csv, os, subprocess
from pathlib import Path
import laspy, numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageOps
from pyproj import Transformer
from scipy.interpolate import griddata
from scipy.ndimage import gaussian_filter, minimum_filter

Image.MAX_IMAGE_PIXELS = None
H = Path(__file__).resolve().parents[1]; W = Path(os.environ['OJ_WORK']); T = H / 'tables'
read = lambda p: list(csv.DictReader(open(p, encoding='utf-8-sig')))
OBJ = {r['id']: np.array([float(r['E_m']), float(r['N_m'])]) for r in read(T / 'index75.csv') if r['main'] == '1'}
P57, P71 = W / 'egf/EGF920-kd-003-nr-004-joonis.pdf', W / 'egf/EGF3200-kd-009-nr-004-joonis.pdf'

def clip(pdf, x, y, w, h):
    o = W / 'clip'; subprocess.run(['pdftoppm', '-r', '300', '-x', str(x), '-y', str(y), '-W', str(w), '-H', str(h), '-singlefile', '-png', str(pdf), str(o)], check=True)
    return ImageOps.autocontrast(Image.open(f'{o}.png').convert('RGB').split()[1], cutoff=(1, 40))

# --- план 1957 года, 1:2000, СК-42. Точки скана 300 т/д: четыре пересечения рамки и ямы со штрихами и глубиной
FRAME = np.array([(849.07, 598.09), (7907.09, 612.34), (862.48, 10142.03), (7907.09, 10098.44)])
GRID = np.array([(0, 1600), (1200, 1600), (0, 0), (1200, 0)], float)      # от 5469600, 6598800
PITS = {'K1': (352, 240, 1.0), 'K2': (352, 475, .7), 'K3': (446, 545, .8), 'K4': (284, 588, 1.0),
        'K5': (314, 645, .7), 'K6': (348, 650, .7), 'K7': (856, 1320, 1.0), 'K8': (1284, 1668, 1.0)}
SIZE = {'K1': (37, 30), 'K2': (50, 35), 'K3': (45, 30), 'K4': (38, 32), 'K5': (38, 20), 'K6': (34, 18), 'K7': (60, 30), 'K8': (38, 22)}
CX, CY, Z = 3192.06, 7082.39, 1.1                                       # начало и увеличение рабочего кадра
bil = lambda p: np.c_[p, p[:, 0] * p[:, 1], np.ones(len(p))]
S57 = np.linalg.solve(bil(FRAME), GRID); TR = Transformer.from_crs(28405, 3301, always_xy=True)
def sk(px): return bil(np.atleast_2d(np.array(px, float))) @ S57
def lest(px):
    w = sk(px); return np.c_[TR.transform(w[:, 0] + 5469600, w[:, 1] + 6598800)]
full = lambda x, y: (CX + x / Z, CY + y / Z)
K = {i: lest(full(x, y))[0] for i, (x, y, _) in PITS.items()}

# --- план 1970-71 годов, 1:10 000: подобие с общей аффинной матрицей по 14 скважинам каталога
TIE = {'1058': (560, 508), '1062': (620, 986), '1061': (219, 1093), '1065': (733, 1439), '407': (759, 1552), '1018': (458, 1560),
       '1022': (1107, 1418), '1059': (1094, 1838), '1063': (1034, 1001), '1064': (1287, 990), '1021': (1416, 1481),
       '1020': (1318, 1747), '1048': (161, 1212), '603': (122, 1397)}
X71, Y71, K71 = 7705, 673, 2095 / 1991
holes = read(T / 'boreholes.csv'); HC = {r['номер']: np.array([float(r['E_м']), float(r['N_м'])]) for r in holes}
A = np.array([HC[i] for i in TIE]); B = np.array(list(TIE.values())) * K71 + [X71, Y71]
S71 = np.linalg.lstsq(np.c_[A, np.ones(len(A))], B, rcond=None)[0]; SC = np.sqrt(abs(np.linalg.det(S71[:2])))
p71 = lambda q: np.append(q, 1.) @ S71
back = lambda p: np.linalg.solve(S71[:2].T, np.array(p, float) - S71[2])
LINE = [(8634.0, 2752.25), (8671.5, 2749.5), (8720.25, 2745.0), (8749.0, 2748.0), (8809.0, 2759.25), (8841.5, 2766.0)]

def cloud():
    f = W / 'geology-2022.npy'
    if f.exists(): return np.load(f)
    P = []
    for s in ('597639', '597640', '597641', '598639', '598640', '598641', '599639', '599640'):
        with laspy.open(W / 'laz' / f'{s}_2022_tava.laz', laz_backend=laspy.LazBackend.Lazrs) as r:
            for c in r.chunk_iterator(2000000):
                m = np.asarray(c.classification) == 2; x, y, z = np.array(c.x)[m], np.array(c.y)[m], np.array(c.z)[m]
                j = (x > 639400) & (x < 641400) & (y > 6597200) & (y < 6599400); P.append(np.c_[x[j], y[j], z[j]])
    P = np.concatenate(P); np.save(f, P); return P
P = cloud()
def grid(x0, x1, y0, y1, s=.5):
    q = P[(P[:, 0] > x0) & (P[:, 0] < x1) & (P[:, 1] > y0) & (P[:, 1] < y1)]
    X, Y = np.meshgrid(np.arange(x0 + s / 2, x1, s), np.arange(y1 - s / 2, y0, -s)); G = griddata(q[:, :2], q[:, 2], (X, Y))
    return gaussian_filter(np.where(np.isnan(G), np.nanmedian(G), G), 1)
AN = np.linspace(0, 2 * np.pi, 36, endpoint=False); BA = np.c_[np.cos(AN), np.sin(AN), np.ones(36)]
def find(x0, x1, y0, y1, low):
    """Местные впадины: центр ниже плоскости кольца 4-8 м больше чем на low, кольцо ровное. Один порядок для всех мест."""
    G = grid(x0, x1, y0, y1); out = []
    for i, j in zip(*np.where(minimum_filter(G, 9) == G)):
        if min(i, j) < 20 or i > G.shape[0] - 21 or j > G.shape[1] - 21: continue
        v = []
        for r in range(4, 9):
            R = G[(i + 2 * r * np.sin(AN)).round().astype(int), (j + 2 * r * np.cos(AN)).round().astype(int)]
            c = np.linalg.lstsq(BA, R, rcond=None)[0]; v.append((c[2] - G[i, j], R.min() - G[i, j], np.std(R - BA @ c), np.hypot(*c[:2]) / r))
        b = max(v, key=lambda q: q[0] - 2 * q[2])
        if b[0] > low and b[1] > low / 2 and b[2] < .25 and b[3] < .12: out.append((x0 + j * .5 + .25, y1 - i * .5 - .25, b[0]))
    return np.array(out)

def check(f, q):
    """Сырые точки земли: сколько ниже плоскости кольца 5-9 м на 0,2 м и больше, наибольшая глубина."""
    d = np.hypot(*(f[:, :2] - q).T); R = f[(d > 5) & (d < 9)]; k = f[d < 4.5]; D = lambda v: np.c_[v[:, :2] - q, np.ones(len(v))]
    h = k[:, 2] - D(k) @ np.linalg.lstsq(D(R), R[:, 2], rcond=None)[0]; low = h < -.2
    return int(low.sum()), round(float(-h.min()), 2)
def part(s):
    with laspy.open(W / 'laz' / f'598639_{s}.laz', laz_backend=laspy.LazBackend.Lazrs) as r:
        Q = []
        for c in r.chunk_iterator(2000000):
            x, y = np.array(c.x), np.array(c.y); j = (np.asarray(c.classification) == 2) & (x > 639740) & (x < 639960) & (y > 6598820); Q.append(np.c_[x[j], y[j], np.array(c.z)[j]])
    return np.concatenate(Q)

def match(C, O, tol, R=8):
    best = 0
    for c in C:
        for o in O[np.hypot(*(O - c).T) < R]:
            best = max(best, sum(np.hypot(*(O - k - o + c).T).min() < tol for k in C))
    return best

if __name__ == '__main__':
    r = np.hypot(*(np.c_[A, np.ones(len(A))] @ S71 - B).T) / SC
    print('1957: скв. 116 по плану', sk(full(1153, 1155))[0].round(1), 'по журналу 577.0 334.0')
    print('1971: невязка опор', r.min().round(1), '-', r.max().round(1), 'м; проверка скв. 433', np.hypot(*(back((8932.5, 2893.5)) - HC['433'])).round(1), 'м')
    O = find(639600, 640100, 6598600, 6599250, .3); print('впадин 2022 года', len(O))
    C = np.array([K[i] for i in ('K4', 'K5', 'K6', 'K7')]); rng = np.random.default_rng(1)
    for tol in (1.6, 2.5):
        hit = match(C, O[:, :2], tol); n = 0
        for _ in range(20000):
            a = rng.uniform(0, 2 * np.pi); M = np.array([[np.cos(a), -np.sin(a)], [np.sin(a), np.cos(a)]])
            n += match((C - C.mean(0)) @ M + [rng.uniform(639700, 640000), rng.uniform(6598700, 6599150)], O[:, :2], tol) >= hit
        print(f'допуск {tol} м: совпало {hit} из 4, случайно не хуже {n} из 20000')
    SH = np.mean([O[np.hypot(*(O[:, :2] - K[i] - [5, 3]).T).argmin(), :2] - K[i] for i in ('K4', 'K5', 'K7')], 0); print('общий сдвиг', SH.round(1))
    dense, mid = part('2021_madal'), part('2018_tava')
    rows = []; fate = {'K1': 'не видна, рядом борт карьера', 'K2': 'не видна, рядом борт карьера', 'K3': 'не видна, рядом борт карьера', 'K6': 'отдельно от K5 не видна', 'K8': 'не видна, на плане 1971 года внутри границы карьера'}
    px = np.linalg.norm(FRAME[1] - FRAME[0]) / 1200 * Z
    for i, (x, y, d) in PITS.items():
        q = K[i] + SH; o = O[np.hypot(*(O[:, :2] - q).T).argmin()]; ok = i in ('K4', 'K5', 'K7')
        rows.append({'яма': i, 'E_м': round(q[0], 1), 'N_м': round(q[1], 1), 'длина_на_плане_м': round(SIZE[i][0] / px, 1), 'ширина_на_плане_м': round(SIZE[i][1] / px, 1),
            'глубина_1957_м': d, 'глубина_2021_м': check(dense, o[:2])[1] if ok else '', 'точек_ниже_0,2_2018_2021_2022': '/'.join(str(check(f, o[:2])[0]) for f in (mid, dense, P)) if ok else '', 'остаток_после_сдвига_м': round(float(np.hypot(*(o[:2] - q))), 1) if ok else '',
            'сейчас': 'видна' if ok else fate[i], 'ближайшая_из_25': min(OBJ, key=lambda k: np.hypot(*(OBJ[k] - q))), 'расстояние_м': round(min(np.hypot(*(v - q)) for v in OBJ.values()))})
    def save(name, R):
        with open(T / name, 'w', encoding='utf-8', newline='') as f: w = csv.DictWriter(f, R[0].keys(), lineterminator='\n'); w.writeheader(); w.writerows(R)
    save('plan1957.csv', rows); [print(*q.values()) for q in rows]
    own = []
    for i, c in OBJ.items():
        o = find(c[0] - 22, c[0] + 22, c[1] - 22, c[1] + 22, .1); o = o[np.hypot(*(o[:, :2] - c).T) < 6]; own.append((i, round(float(o[:, 2].max()), 2)))
    print('тем же способом', own)
    for h in holes:
        if not (639430 < float(h['E_м']) < 641370 and 6597230 < float(h['N_м']) < 6599370): h['впадина_в_12_м'] = 'не считали'; continue
        c = np.array([float(h['E_м']), float(h['N_м'])]); o = find(c[0] - 22, c[0] + 22, c[1] - 22, c[1] + 22, .2)
        o = o[np.hypot(*(o[:, :2] - c).T) < 12] if len(o) else o; h['впадина_в_12_м'] = round(float(o[:, 2].max()), 2) if len(o) else 'нет'
    save('boreholes.csv', holes); print('у скважин', [(h['номер'], h['впадина_в_12_м']) for h in holes if h['впадина_в_12_м'] not in ('нет', 'не считали')], 'из', len(holes))
    L = [back(q) for q in LINE]; g = OBJ['G']
    def seg(a, b): t = np.clip((g - a) @ (b - a) / ((b - a) @ (b - a)), 0, 1); return np.hypot(*(g - a - t * (b - a)))
    print('линия 1971 до центра G', min(seg(L[i], L[i + 1]) for i in range(5)).round(1), 'м; излом', np.hypot(*(L[2] - g)).round(1), 'м')

    F = lambda s: ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf', s)
    o = Image.new('RGB', (2400, 1330), 'white'); d = ImageDraw.Draw(o)
    def ring(im, pts, col, rad):
        q = ImageDraw.Draw(im)
        for i, (x, y) in pts.items(): q.ellipse((x - rad, y - rad, x + rad, y + rad), outline=col, width=3); q.text((x + rad + 2, y - 14), i, fill=col, font=F(22))
        return im
    x0, y0, w, h = 639750., 6599060., 145., 195.; u = 5.9            # общее окно слева и в середине, м
    a = np.array([np.append(lest(q)[0], 1) for q in FRAME]); inv = np.linalg.lstsq(a, FRAME, rcond=None)[0]; pl = lambda q: np.append(q, 1.) @ inv
    c0 = np.array([x0, y0]) - SH; a0 = pl(c0).astype(int); m = clip(P57, *a0, int(w * u), int(h * u)).convert('RGB')
    o.paste(ring(m, {i: pl(v) - a0 for i, v in K.items() if 0 < (pl(v) - a0)[0] < w * u and 0 < (pl(v) - a0)[1] < h * u}, 'red', 34), (20, 130))
    keep = P; P = np.concatenate([dense[::3], keep[keep[:, 1] > 6598999.5]]); G = grid(x0, x0 + w, y0 - h, y0); P = keep; R = G - gaussian_filter(G, 14); m = Image.fromarray(np.clip((R + .5) * 255, 0, 255).astype('uint8')).resize((int(w * u), int(h * u)), 3).convert('RGB')
    o.paste(ring(m, {i: (K[i] + SH - [x0, y0]) * [u, -u] for i in ('K4', 'K5', 'K7')}, 'red', 34), (40 + int(w * u), 130)[0:2])
    q0 = p71(np.array([640290, 6598500])); m = clip(P71, int(q0[0]), int(q0[1]), 330, 575).convert('RGB').resize((660, 1150), 3)
    q = {i: (p71(v) - q0.astype(int)) * 2 for i, v in OBJ.items() if i[0] in 'NL'}; o.paste(ring(m, {i: v for i, v in q.items() if 0 < v[0] < 660 and 0 < v[1] < 1150}, 'red', 9), (60 + 2 * int(w * u), 130)); 
    for x, t in ((20, 'План июня 1957 года, 1:2000\nЯмы подписаны глубиной'), (40 + int(w * u), 'То же место, лазер 2021 года\nТемнее — ниже'), (60 + 2 * int(w * u), 'План 1970–71 годов, 1:10 000\nN и L нанесены нами, знаков ям нет')): d.multiline_text((x, 30), t, fill='black', font=F(28), spacing=8)
    o.save(H / 'figures/geology.jpg', quality=86); print(o.size)
