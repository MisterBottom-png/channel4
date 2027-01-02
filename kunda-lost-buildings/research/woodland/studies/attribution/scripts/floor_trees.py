"""Растут ли деревья на дне 25 ям. Ствол на дне моложе ямы. Лазер 2021 года, листы 598640 и 597640 (OJ_WORK/laz)."""
import csv, os, laspy, numpy as np
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path
from scipy.ndimage import distance_transform_edt
A = Path(__file__).resolve().parents[1]; W = Path(os.environ['OJ_WORK'])
PT = {q['id']: (float(q['E_m']), float(q['N_m'])) for q in csv.DictReader(open(A / 'tables/index75.csv', encoding='utf-8-sig')) if q['main'] == '1'}
def load(t):
    o = {i: [] for i in PT}
    with laspy.open(str(W / f'laz/{t}_2021_madal.laz'), laz_backend=laspy.LazBackend.Lazrs) as f:
        for k in f.chunk_iterator(5000000):
            x, n, z, c = np.array(k.x), np.array(k.y), np.array(k.z), np.asarray(k.classification)
            for i, (e, m) in PT.items():
                j = (abs(x - e) < 12) & (abs(n - m) < 12)
                if j.any(): o[i].append(np.c_[x[j] - e, n[j] - m, z[j], c[j]])
    return {i: np.concatenate(v) for i, v in o.items() if v}
def ground(P):
    a = np.zeros((48, 48)); c = a.copy(); g = P[P[:, 3] == 2]; i = (np.clip(((12 - g[:, 1]) * 2).astype(int), 0, 47), np.clip(((g[:, 0] + 12) * 2).astype(int), 0, 47)); np.add.at(a, i, g[:, 2]); np.add.at(c, i, 1)
    return (a / np.maximum(c, 1))[tuple(distance_transform_edt(c == 0, return_distances=False, return_indices=True))]
def pit(P):
    """Самый полный столбик шириной 0,7 м над землёй ниже края на 0,8 м и больше. Верх: до первой пустоты в 3 м."""
    Z = ground(P); g = np.arange(-11.75, 12, .5); X, Y = np.meshgrid(g, -g); R = np.hypot(X, Y); rim = np.median(Z[(R > 7.5) & (R < 10)]); best = None
    for x in np.arange(-5, 5.1, .2):
        for y in np.arange(-5, 5.1, .2):
            z = Z[int((12 - y) * 2), int((x + 12) * 2)]
            if rim - z < .8: continue
            d = np.hypot(P[:, 0] - x, P[:, 1] - y); h = P[d < .35, 2] - z; n = sum(((h > a) & (h <= a + 1)).any() for a in range(1, 11))
            if best is None or (n, len(h)) > best[:2]: w = np.sort(P[d < 1, 2] - z); w = w[w > .5]; s = np.nonzero(np.diff(w) > 3)[0]; best = (n, len(h), x, y, rim - z, float(w[s[0]] if len(s) else w[-1]) if len(w) else 0.)
    return best
if __name__ == '__main__':
    with ProcessPoolExecutor(4) as ex:
        a, b = ex.map(load, ('598640', '597640')); D = {i: max((a.get(i, []), b.get(i, [])), key=len) for i in PT}; R = list(zip(PT, ex.map(pit, [D[i] for i in PT])))
    with open(A / 'tables/floor-trees.csv', 'w', encoding='utf-8', newline='') as f:
        w = csv.writer(f, lineterminator='\n'); w.writerow(['яма', 'слоёв_из_10', 'E_m', 'N_m', 'ниже_края_м', 'верх_без_разрыва_м', 'ствол'])
        for i, q in R:
            row = [i] + (['', '', '', '', '', 'нет'] if q is None else [q[0], round(PT[i][0] + q[2], 1), round(PT[i][1] + q[3], 1), round(q[4], 2), round(q[5], 1), 'да' if q[0] >= 7 else 'нет']); w.writerow(row); print(*row)
