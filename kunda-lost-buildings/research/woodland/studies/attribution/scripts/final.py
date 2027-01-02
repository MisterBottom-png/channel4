"""Сборка objects.csv и objects.geojson из готовых таблиц. Запуск: python scripts/final.py. Сеть не нужна."""
import csv,json
from pathlib import Path
H=Path(__file__).resolve().parents[1]
def rd(p):return list(csv.DictReader(open(H/'tables'/p,encoding='utf-8-sig')))
IDS=[f'N{i}'for i in range(1,10)]+[f'L{i}'for i in range(1,10)]+list('ABCDEFG')
C={r['id']:r for r in rd('index75.csv')if r['main']=='1'}
G={r['id']:r for r in rd('ground-check.csv')if r['year']=='2021'}
B={r['id']:r for r in rd('baseline.csv')if r['year']=='2021'}
Z={r['id']:r for r in rd('laz-dates.csv')}
K={r['id']:r for r in rd('parcels.csv')}
M={r['id']:float(r['distance'])for r in rd('sport-assignments.csv')if r['map']=='1992'and r['method']=='архив'and r['radius']=='25'}
NO='Не установлено';PR='Вероятно';OK='Установлено'
def group(k):return k[0]if k[0]in'NL'else('G'if k=='G'else'A–F')
V={
'N':dict(
 origin='Выкопана людьми. Рядом отвал, в группе девять похожих ям',
 function='Точное назначение неизвестно. Ведущая версия: глубокое укрытие для людей или крытое хранилище',
 alternatives='Погреб или склад того же размера; разные назначения у разных ям',
 against='Нет найденных брёвен, печи, подписи на плане. Такой же профиль бывает у склада и у орудийной позиции',
 decisive='Различимый снимок этого места до или после стройки либо план или акт с этим участком',
 docs='manuals.md; benchmark.md; rims.md; map9210.md; dates-laser.md; geology.md; sand.md; forest.md; satellites.md'),
'L':dict(
 origin='Выкопана людьми. Узкая форма повторяется, низкий край у большинства обращён к дороге',
 function='Точное назначение неизвестно. Ведущая версия: место с въездом для повозки, машины или груза',
 alternatives='Малое хранилище; стрелковое или иное узкое укрытие',
 against='Полный уставной габарит грузовика 4,5 × 2,5 м внизу ни у одной не помещается при допуске 40 см',
 decisive='План стоянки или склада с узнаваемыми местами либо снимок с открытыми въездами',
 docs='access.md; aims.md; manuals.md; map9210.md; dates-laser.md; geology.md; sand.md; forest.md; satellites.md'),
'A–F':dict(
 origin='Вероятно выкопана людьми. Единого происхождения шести ям не доказано',
 function='Назначение неизвестно. Возможны укрытия и хранилища, у каждой ямы отдельно',
 alternatives='Погреб; картофельная яма; лесные работы; военное укрытие',
 against='Ямы разного размера. Общий план не найден',
 decisive='Датированный план или дело по лесному кварталу 79 с этими ямами либо снимок с открытой землёй',
 docs='family.md; trail.md; woods.md; dates-laser.md; geology.md; sand.md; satellites.md'),
'G':dict(
 origin='Вероятно выкопана людьми. Один торец пологий, второй крутой',
 function='Точное назначение неизвестно. Ведущая версия: хозяйственная траншея с заездом, возможно для силоса',
 alternatives='Добыча песка; укрытие крупной техники, для 1941–1944 годов маловероятно',
 against='Дно намного уже силосных траншей из смет. На плане 1970–71 годов через яму идёт линия электропередачи. Хозяйственной записи нет',
 decisive='План или акт хозяйства с траншеей на участке Тийги A46 либо снимок самой выемки во время работ',
 docs='gdate.md; silage.md; tiigi.md; farm.md; photos.md; last-checks.md; geology.md; sand.md; satellites.md'),
}
EX={
'N1':'На карте 1992 года знак в 21 м, привязка слабее',
'N4':'До 2014–2018 годов часть дна была глубже. Нынешняя глубина занижена',
'N7':'Низкий край смотрит на запад, у остальных N в основном на юг. Форма ближе к огневым позициям из сравнения',
'N3':'В 2009 году видна, но только по отражениям, помеченным в файле как шум',
'L2':'Знаки L2 и L3 на карте стоят рядом, опознание каждой слабее',
'L3':'Знаки L2 и L3 на карте стоят рядом, опознание каждой слабее',
'L7':'Низкий край хуже совпадает с направлением на дорогу',
'L8':'Своего знака на карте 1992 года нет. Дата по карте не переносится',
'A':'Дно поднялось между 2013 и 2014 годами. Нынешний размер не исходный',
'C':'Западный проём изменился между 2014 и 2018 годами. Исходным входом считать нельзя',
'F':'Крупнее A–E и ближе по размеру к N',
'G':'На снимке 25 июля 1951 года место открыто и ровное. Светлое пятно 1959 года шире ямы и рытьё не датирует'}
R=[]
for k in IDS:
    c,g,b,z,p=C[k],G[k],B[k],Z[k],K[k];q=group(k);v=V[q];y=int(z['first'][:4]);m=M.get(k)
    on=m is not None and m<=15
    R.append(dict(id=k,группа=q,E_LEST97_м=f"{float(c['E_m']):.1f}",N_LEST97_м=f"{float(c['N_m']):.1f}",долгота_WGS84=c['lon'],широта_WGS84=c['lat'],
     длина_м_2021=f"{float(g['length']):.1f}",ширина_м_2021=f"{float(g['width']):.1f}",глубина_м_2021=f"{float(g['depth']):.2f}",объём_м3_2021=f"{float(g['volume_cut']):.0f}",
     низкий_край_град=''if k=='G'else f"{float(b['low_deg']):.0f}",участок=p['name'],
     происхождение=v['origin'],статус_происхождения=PR,
     назначение=v['function'],статус_назначения=NO,
     когда_выкопана='После 25 июля 1951 года, точный год неизвестен'if k=='G'else'Год неизвестен',статус_даты_рытья=PR if k=='G'else NO,
     видна_лазером_с_года=y,статус_видимости_лазером=OK,была_к_1991_1992='да'if on else'не доказано',статус_на_1991_1992=PR if on else NO,знак_карты_1992_м=''if m is None else f'{m:.1f}',знак_карты_1970='нет',
     кто_выкопал='Неизвестно',статус_строителя=NO,поздний_пользователь='Неизвестно',статус_пользователя=NO,
     другие_версии=v['alternatives'],главное_возражение=v['against'],решающее_свидетельство=v['decisive'],особенность=EX.get(k,''),
     уровень_вывода='Назначение и строитель оценены для группы. Размер, место и срок существования измерены отдельно',записки=v['docs']))
with open(H/'objects.csv','w',encoding='utf-8',newline='')as f:
    w=csv.DictWriter(f,R[0].keys(),lineterminator='\n');w.writeheader();w.writerows(R)
num={'E_LEST97_м','N_LEST97_м','длина_м_2021','ширина_м_2021','глубина_м_2021','объём_м3_2021','низкий_край_град','знак_карты_1992_м'}
F=[dict(type='Feature',id=r['id'],geometry=dict(type='Point',coordinates=[float(r['долгота_WGS84']),float(r['широта_WGS84'])]),
   properties={a:(float(x)if x!=''else None)if a in num else x for a,x in r.items()if a not in('долгота_WGS84','широта_WGS84')})for r in R]
(H/'objects.geojson').write_text(json.dumps(dict(type='FeatureCollection',name='Ojakyla_25',features=F),ensure_ascii=False,indent=1)+'\n',encoding='utf-8')
print(len(R))
