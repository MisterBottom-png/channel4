"""Поиск нашего участка среди кадров Fotoladu, у которых не указано место.
Рисунок полей, дорог и леса на уменьшенной копии сравнивается со снимками 1951 и 1959 годов: перебираются сторона кадра, поворот и место.
OJ_WORK: photos/<номер>.jpg. Запуск: list <год>; control крупный|мелкий; find <год> крупный|мелкий <каждый_N>; check <год> крупный|мелкий <порог>; report; figure"""
import collections, csv, os, re, sys, time, cv2, requests, numpy as np
from concurrent.futures import ProcessPoolExecutor, ThreadPoolExecutor
from pathlib import Path
from PIL import Image, ImageOps
Image.MAX_IMAGE_PIXELS = None; cv2.setNumThreads(1); A = Path(__file__).resolve().parents[1]; W = Path(os.environ['OJ_WORK']) / 'frames'; W.mkdir(exist_ok=True); U = 'https://fotoladu.maaruum.ee/'
MT = {q['frame']: np.array([float(q[f'H{i}']) for i in range(9)]).reshape(3, 3) for q in csv.DictReader(open(A / 'tables/photo-matrices.csv'))}
# шаг карты, м; размер карты, точек; западный и северный край; стороны кадра, м
MODE = {'крупный': (16, 420, 637400, 6601200, 2300 * 1.065 ** np.arange(15)), 'мелкий': (12, 340, 638660, 6600040, 1500 * 1.06 ** np.arange(12))}
TURN = [q + a for q in (0, 90, 180, 270) for a in (-8, -4, 0, 4, 8)]; REF = {'1951': ('214643', '214644', '218587', '214613'), '1959': ('141951', '141950')}; Z = None

def raw(k): return np.asarray(ImageOps.exif_transpose(Image.open(W.parent / f'photos/{k}.jpg')).convert('L'))
def feat(a): a = a.astype('f4'); h = cv2.GaussianBlur(a, (0, 0), 1) - cv2.GaussianBlur(a, (0, 0), 9); return np.clip(h / (np.sqrt(cv2.GaussianBlur(h * h, (0, 0), 14)) + 2), -2.5, 2.5)
def rect(k, x0, y1, n, px):
    im = raw(k); s = np.sqrt(abs(np.linalg.det(MT[k][:2, :2]))) * px; h, w = im.shape; im = cv2.GaussianBlur(im, (0, 0), max(.5, s * .4)); M = MT[k] @ np.array([[px, 0, x0 + px / 2 - 640000], [0, px, 6598800 - y1 + px / 2], [0, 0, 1.]]); m = np.zeros(im.shape, 'u1'); m[int(.05 * h):int(.95 * h), int(.05 * w):int(.95 * w)] = 255; f = cv2.WARP_INVERSE_MAP
    return cv2.warpPerspective(im, M, (n, n), flags=f | cv2.INTER_LINEAR), cv2.warpPerspective(m, M, (n, n), flags=f | cv2.INTER_NEAREST) > 0
def ref(mode, yr):
    px, n, x0, y1, _ = MODE[mode]; o = np.zeros((n, n), 'f4'); c = o.copy()
    for k in REF[yr]:
        a, m = rect(k, x0, y1, n, px); m = cv2.erode(m.astype('u1'), np.ones((15, 15))) > 0; a = a.astype('f4'); a[~m] = np.median(a[m]); f = feat(a); u = m & (c == 0); o[u] = f[u]; c[u] = 1
    return o, c
def load(mode, old):
    """Образец: для кадров до 1951 года сначала карта 1951, её дополняет 1959. Для поздних только 1959."""
    b, cb = ref(mode, '1959')
    if not old: return b, cb
    a, ca = ref(mode, '1951'); return np.where(ca > 0, a, b), np.maximum(ca, cb)
def look(q, mode, R, C):
    px, n0, x0, y1, sides = MODE[mode]; best = (-1,)
    for side in sides:
        n = int(side * .86 / px); f = feat(cv2.resize(q, (n, n), interpolation=cv2.INTER_AREA)); c = int(n * .45)
        if 2 * c >= n0: continue
        ok = cv2.boxFilter(C, -1, (2 * c, 2 * c), anchor=(0, 0), borderType=cv2.BORDER_CONSTANT)[:n0 - 2 * c + 1, :n0 - 2 * c + 1] > .6
        for a in TURN:
            g = cv2.warpAffine(f, cv2.getRotationMatrix2D((n / 2 - .5, n / 2 - .5), a, 1), (n, n))[n // 2 - c:n // 2 + c, n // 2 - c:n // 2 + c]; m = cv2.matchTemplate(R, g, cv2.TM_CCOEFF_NORMED); m[~ok] = -1; _, v, _, l = cv2.minMaxLoc(m)
            if v > best[0]: best = (round(float(v), 3), int(side), a, int(x0 + (l[0] + c) * px), int(y1 - (l[1] + c) * px))
    return best
def crop(im): h, w = im.shape; return im[int(.07 * h):int(.93 * h), int(.07 * w):int(.93 * w)]
def page(y, s, l=''):
    for _ in range(3):
        try: return requests.get(U + 'otsing_arhiiv.php', params=dict(foto_nr='', aasta=y, kaardileht='', lennu_nr=l, foto_tyyp='', allikas='', sailiku_nr='', w=1400, h=900, start=s, lkcount=1), timeout=40).text
        except requests.RequestException: time.sleep(1)
    return ''
def listing(y):
    N = int(re.search(r'Leitud fotosid: ([\d ]+)', page(y, 0))[1].replace(' ', '')); pat = r"src='(data/archive[^']+)'.*?kuvapiltfuncarhiiv\('(\d+)','(\d+)',[\d.]+,[\d.]+,'\d+','\d+','\d+','[^']*','([^']*)','[^']*','([^']*)','([^']*)','([^']*)'"
    with ThreadPoolExecutor(4) as ex: R = {x[1]: x for p in ex.map(lambda s: re.findall(pat, page(y, s), re.S), range(0, N, 120)) for x in p}
    csv.writer(open(W / f'{y}.csv', 'w')).writerows(R.values()); print(y, N, len(R), collections.Counter(x[4] for x in R.values() if x[6] == 'xxx'))
def get(x):
    for _ in range(3):
        try:
            b = requests.get(U + x[0], timeout=30)
            if b.ok and len(b.content) > 2000: return x, b.content
        except requests.RequestException: time.sleep(1)
    return x, None
def start(mode, old): global Z; Z = (mode,) + load(mode, old)
def one(a): x, b = a; im = None if b is None else cv2.imdecode(np.frombuffer(b, 'u1'), 0); return x[1:3] + [x[4], x[5]] + (['нет файла'] if im is None else list(look(crop(im), *Z)))
def find(y, mode, step):
    L = sorted((x for x in csv.reader(open(W / f'{y}.csv')) if x[6] == 'xxx'), key=lambda x: (x[4], x[5].zfill(7)))[::int(step)]
    with ThreadPoolExecutor(6) as th, ProcessPoolExecutor(4, initializer=start, initargs=(mode, int(y) < 1951)) as ex, open(W / f'found-{y}.csv', 'w') as f:
        for s in range(0, len(L), 160): csv.writer(f).writerows(ex.map(one, th.map(get, L[s:s + 160]), chunksize=4)); print(y, s, len(L), flush=True)
def parts(q, mode, R, C, l):
    """Кадр делится на 3×3 части. Каждая ищется отдельно в пределах 180 м от места, на которое указал весь кадр."""
    px, n0, x0, y1, _ = MODE[mode]; side, rot, E, N = map(float, l); best = (-1,); cx, cy, r = (E - x0) / px, (y1 - N) / px, int(180 / px)
    for ds in (.96, .98, 1, 1.02, 1.04):
        n = int(side * ds * .86 / px); f = feat(cv2.resize(q, (n, n), interpolation=cv2.INTER_AREA)); c = int(n * .45); t = 2 * c // 3
        for da in (-2, 0, 2):
            g = cv2.warpAffine(f, cv2.getRotationMatrix2D((n / 2 - .5, n / 2 - .5), rot + da, 1), (n, n)); D = []
            for i in range(3):
                for j in range(3):
                    a, b = n // 2 - c + i * t, n // 2 - c + j * t; xa, ya = int(round(cx - c + j * t)) - r, int(round(cy - c + i * t)) - r; xb, yb = xa + t + 2 * r, ya + t + 2 * r
                    if min(xa, ya) >= 0 and max(xb, yb) <= n0 and C[ya:yb, xa:xb].mean() >= .97: D.append(cv2.matchTemplate(R[ya:yb, xa:xb], g[a:a + t, b:b + t], cv2.TM_CCOEFF_NORMED))
            if len(D) < 3: continue
            m = np.stack([cv2.dilate(d, np.ones((3, 3))) for d in D]).mean(0); _, v, _, p = cv2.minMaxLoc(m); z = round(float((v - m.mean()) / m.std()), 1); P = [cv2.minMaxLoc(d)[3] for d in D]; ok = sum(abs(u[0] - p[0]) <= 2 and abs(u[1] - p[1]) <= 2 for u in P)
            if (ok / len(D), v) > best[:2]: best = (ok / len(D), float(v), ok, len(D), z)
    return [] if len(best) < 2 else [best[2], best[3], round(best[1], 3), best[4], round(best[0] * best[1] * best[4] * best[3] ** .5, 2)]
def two(a): (x, b), l = a; return None if b is None else l + parts(crop(cv2.imdecode(np.frombuffer(b, 'u1'), 0)), *Z, l[5:9])
def check(y, mode, low):
    """Вторая проверка кадров, у которых первое совпадение не ниже порога."""
    D = {x[1]: x for x in csv.reader(open(W / f'{y}.csv'))}; L = sorted((q for q in csv.reader(open(W / f'found-{y}.csv')) if len(q) == 9 and float(q[4]) >= float(low)), key=lambda q: -float(q[4]))
    with ThreadPoolExecutor(8) as th, ProcessPoolExecutor(4, initializer=start, initargs=(mode, y < '1951')) as ex, open(W / f'parts-{y}.csv', 'w') as f:
        for s in range(0, len(L), 200): csv.writer(f).writerows(r for r in ex.map(two, zip(th.map(get, [D[l[0]] for l in L[s:s + 200]]), L[s:s + 200]), chunksize=5) if r)
def known(a):
    k, e, n, side, yr, mode = a; p, _ = rect(k, e - side * .43, n + side * .43, int(side * .86 / 6), 6); R, C = ref(mode, yr); v, s, t, x, z = look(p, mode, R, C); return [k, yr, e, n, side, v, s, t, x, z, round(float(np.hypot(x - e, z - n)))] + (parts(p, mode, R, C, (side, 0, e, n)) or [''] * 5)
def control(mode):
    """Куски снимков с известным местом против карты другого года."""
    J = {'крупный': [('218587', 640700, 6598000, 3000, '1959'), ('214644', 641200, 6597600, 3000, '1959'), ('214643', 640600, 6597900, 2800, '1959'), ('218587', 640500, 6597700, 3400, '1959'), ('214644', 640800, 6596800, 3400, '1959'), ('214643', 641300, 6597000, 2600, '1959'), ('141951', 640200, 6597900, 3600, '1951'), ('141951', 640700, 6597500, 4200, '1951'), ('141951', 639900, 6597300, 3600, '1951'), ('141951', 641300, 6596800, 3200, '1951')],
         'мелкий': [('227887', 640234, 6598431, 1950, '1959'), ('40246', 640265, 6598300, 2260, '1959'), ('40148', 640908, 6597213, 2260, '1959'), ('40149', 640130, 6597189, 2260, '1959'), ('40247', 639506, 6598272, 2260, '1959'), ('181975', 640161, 6598484, 2960, '1959')]}[mode]
    with ProcessPoolExecutor(4) as ex: R = list(ex.map(known, [j + (mode,) for j in J]))
    p = A / 'tables/frame-control.csv'; old = [q for q in csv.reader(open(p, encoding='utf-8'))][1:] if p.exists() else []; old = [q for q in old if q[0] != mode]
    with open(p, 'w', encoding='utf-8', newline='') as f: w = csv.writer(f, lineterminator='\n'); w.writerow(['размер', 'кадр', 'год_образца', 'E', 'N', 'сторона_м', 'совпадение', 'найдена_сторона_м', 'поворот', 'найдено_E', 'найдено_N', 'ошибка_м', 'частей_согласно', 'частей_всего', 'совпадение_частей', 'выделенность', 'показатель']); w.writerows(old + [[mode] + r for r in R])
    for r in R: print(*r)
def report():
    """Сводка по годам, лучшие кадры и лучшие пары соседних кадров, согласно указавшие на одно место."""
    S, T, P = [], [], []
    for p in sorted(W.glob('found-*.csv')):
        y = p.stem[6:]; A_ = list(csv.reader(open(W / f'{y}.csv'))); L = [q for q in csv.reader(open(p))]; G = [q for q in L if len(q) == 9]; D = {(q[2], int(re.sub(r'\D', '', q[3]) or -1)): q for q in G}; pp = []
        for (s, n), a in D.items():
            for d in range(1, 5):
                b = D.get((s, n + d))
                if b and n > 0:
                    e = np.hypot(float(a[7]) - float(b[7]), float(a[8]) - float(b[8])); side = float(a[5])
                    if abs((float(a[6]) - float(b[6]) + 180) % 360 - 180) <= 8 and abs(np.log(side / float(b[5]))) < .13 and .15 * d * side < e < .7 * d * side: pp.append([y, s, n, n + d, round(float(a[4]) + float(b[4]), 3), a[4], b[4], *a[5:], *b[5:]])
        G.sort(key=lambda q: -float(q[4])); pp.sort(key=lambda q: -q[4]); T += [[y] + q for q in G[:10]]; P += pp[:5]; S.append([y, len(A_), sum(q[6] == 'xxx' for q in A_), len(L), len(L) - len(G), G[0][4], pp[0][4] if pp else '']); print(*S[-1])
    Q = [[p.stem[6:]] + q for p in W.glob('parts-*.csv') for q in csv.reader(open(p))]; full = sorted((q for q in Q if len(q) == 15), key=lambda q: -float(q[14])); print('вторая проверка', len(Q), 'хватило карты', len(full), [q[3:5] + q[14:] for q in full[:4]])
    for n, h, r in (('frame-parts', ['набор', 'id', 'год', 'серия', 'номер', 'совпадение', 'сторона_м', 'поворот', 'E', 'N', 'частей_согласно', 'частей_всего', 'совпадение_частей', 'выделенность', 'показатель'], full[:30]), ('frame-years', ['набор', 'кадров_в_каталоге', 'без_места', 'проверено', 'файл_не_открылся', 'лучшее_совпадение', 'лучшая_пара'], S), ('frame-best', ['набор', 'id', 'год', 'серия', 'номер', 'совпадение', 'сторона_м', 'поворот', 'E', 'N'], T), ('frame-pairs', ['набор', 'серия', 'номер_1', 'номер_2', 'сумма', 'совпадение_1', 'совпадение_2', 'сторона_1', 'поворот_1', 'E_1', 'N_1', 'сторона_2', 'поворот_2', 'E_2', 'N_2'], P)):
        with open(A / f'tables/{n}.csv', 'w', encoding='utf-8', newline='') as f: w = csv.writer(f, lineterminator='\n'); w.writerow(h); w.writerows(r)
def figure():
    L = list(csv.reader(open(A / 'tables/frame-parts.csv', encoding='utf-8')))[1:6]; o = []; w = 380; k = cv2.createCLAHE(2, (4, 4)); from PIL import ImageDraw, ImageFont; T = ImageFont.truetype('DejaVuSans.ttf', 17)
    for q in L:
        x = next(x for x in csv.reader(open(W / f'{q[0]}.csv')) if x[1] == q[1]); s, t, e, n = map(float, q[6:10]); a = cv2.resize(crop(cv2.imdecode(np.frombuffer(get(x)[1], 'u1'), 0)), (w, w), interpolation=cv2.INTER_AREA); a = cv2.warpAffine(a, cv2.getRotationMatrix2D((w / 2, w / 2), t, 1), (w, w)); m, _ = rect('141951', e - s * .43, n + s * .43, w, s * .86 / w); o.append(np.vstack([np.full((34, w), 255, 'u1'), k.apply(a), np.full((34, w), 255, 'u1'), k.apply(m)])); o.append(np.full((2 * w + 68, 8), 255, 'u1'))
    I = Image.fromarray(np.hstack(o[:-1])); d = ImageDraw.Draw(I)
    for i, q in enumerate(L): d.text((i * (w + 8) + 4, 7), f'{q[2]}, {q[3]} № {q[4]}: {q[14].replace(".", ",")}', 0, T); d.text((i * (w + 8) + 4, w + 41), 'Указанное место в 1959 году', 0, T)
    I.save(A / 'figures/frames.jpg', quality=88)
if __name__ == '__main__': {'list': listing, 'find': find, 'control': control, 'report': report, 'check': check, 'figure': figure}[sys.argv[1]](*sys.argv[2:])
