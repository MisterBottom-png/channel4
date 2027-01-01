"""One-sheet comparison to view or print at phone width, using the same SVGs as the dossier."""
from report import *
pos={'N1':(828,1387),'N2':(860,1393),'N3':(815,1398),'N4':(808,1410),'N5':(866,1405),'N6':(816,1420),'N7':(871,1418),'N8':(865,1430),'N9':(823,1433),'A':(911,1465),'B':(892,1468),'C':(877,1479),'D':(923,1480),'E':(878,1492),'F':(879,1504),'G':(914,1517)}
lines='';dots='';txt=''
for r in pts65:
 n=r['id'];x,y=float(r['ax']),float(r['ay']);xx,yy=pos[n]; col='#aa3019' if n[0]=='N' else '#00675e'
 lines+=f'<path d="M{x} {y}L{xx} {yy}" stroke="white" stroke-width="1.45"/><path d="M{x} {y}L{xx} {yy}" stroke="{col}" stroke-width=".58"/>'
 dots+=f'<circle cx="{x}" cy="{y}" r="1.65" fill="{col}" stroke="white" stroke-width=".59"/>'
 txt+=f'<text x="{xx}" y="{yy+2.06}" text-anchor="middle" font-size="5.9" font-weight="bold" fill="{col}" stroke="white" stroke-width="2.7" paint-order="stroke">{n}</text>'
ann='''<g font-size="5" font-weight="bold" fill="#263832" stroke="white" stroke-width="2" paint-order="stroke"><path d="M804 1427L815 1425" stroke="white" stroke-width="1.6"/><path d="M804 1427L815 1425" stroke="#263832" stroke-width=".58"/><path d="M815 1425l-3.1 -0.7l0.5 2.4Z" stroke-width=".4" fill="#263832"/><text x="788" y="1431">Селья</text><text x="788" y="1437">— Кунда</text><path d="M789 1513h28.5" stroke="#fff" stroke-width="1.85"/><path d="M789 1513h28.5" stroke="#263832" stroke-width=".92"/><text x="789" y="1520">≈ 200 м</text></g>'''
def p(k):
 z=secs[k]
 return f'''<div><b>{k}</b> {num(z['cut_L'])} × {num(z['cut_W'])} м{plate(k,2021)}</div>'''
one=f'''<!doctype html><html lang="ru"><head><meta charset="UTF-8"><meta name="viewport" content="width=720"><title>Кунда · 16 ям</title><style>
*{{box-sizing:border-box}}body,figure,h1,p,figcaption{{margin:0}}body{{width:720px;color:#163438;font:20px/1.36 "DejaVu Sans",Arial,sans-serif}}main{{padding:30px;background:#fffefa}}.eyebrow{{border-top:6px solid #163438;padding-top:16px;letter-spacing:1.55px;font-weight:bold;font-size:16px;color:#086456}}h1{{font:700 36px/1.21 "DejaVu Serif",Georgia,serif;letter-spacing:-.7px;margin:9px 0 7px}}p{{margin:10px 0 13px}}.grid{{display:grid;grid-template-columns:repeat(4,1fr);gap:10px;font-size:16px;font-variant-numeric:tabular-nums}}.grid b{{font-size:21px}}svg{{display:block;width:100%;height:auto}}.grid figure{{margin-top:5px}}.grid figcaption{{display:none}}.key{{display:flex;justify-content:space-between;font-size:17px;font-weight:bold;margin:8px 0 15px}}.lead{{border-top:1px solid #c2cec6;margin-top:12px;padding-top:13px;font-size:20px;font-weight:bold}}.desc{{font-size:17px;line-height:1.4}}.note{{background:#e5f1eb;border-left:5px solid #056452;padding:14px 17px;font-size:19px}}footer{{color:#3f5b5f;font-size:15px;margin-top:15px}}a{{color:inherit}}
</style></head><body><main>
<div class="eyebrow">КУНДА &nbsp; / &nbsp; ОЯКЮЛА &nbsp; • &nbsp; 5 МАЯ 1944 ГОДА</div>
<h1>16 ям на кальке 113-го полка</h1>
<p>Кайзер упоминает путь к Оякюла через ручей Тоолсе. Калька показывает опасные для высадки участки берега. Все цветные точки добавлены по данным LiDAR.</p>
{fig(65,(783,1378,157,148),False,ann+lines+txt+dots)}
<div class="key"><span style="color:#aa3019">● N1–N9 &nbsp; севернее дороги</span><span style="color:#00675e">● A–G &nbsp; южнее дороги</span></div>
<p class="desc">Масштаб оригинала 1∶50 000. Проверка по 12 ориентирам дала ошибку около 59 м. От N3 до дороги примерно 170 м. От F и G до неё около 320 и 340 м.</p>
<p class="lead">Лазерная съёмка 2021 года &nbsp; / &nbsp; четыре примера</p>
<div class="grid">{''.join(p(k)for k in ('N3','C','F','G'))}</div>
<p class="desc">Показаны окна 28 × 28 м, север вверху. Синим выделены впадины, охрой — валы. Размеры даны на глубине 20 см от местного уровня земли. Пунктир отмечает радиус 12 м.</p>
<div class="note"><b>Ни у одной из 16 ям</b> понижение на 20 см не доходит непрерывно до пунктира в съёмках 2019 и 2021 годов. Это ослабляет версию о сохранившихся ходах сообщения. Дату и назначение ям установить пока нельзя.</div>
<footer>Источники &nbsp;·&nbsp; NARA T314-1018, кадры 55, 58, 61, 65 &nbsp;·&nbsp; № 529/44 geh.<br>Planpause a &nbsp;·&nbsp; Maa- ja Ruumiamet, листы 597640 и 598640</footer></main></body></html>'''
(root/'Kunda-16.html').write_text(one)
