// Landmarks drawn from the Kunda building atlas. Locations identify
// what to look towards from the path. See research/stops.md.
import {EVENT} from './chronicle.js';
import {SOURCES} from './war-sources.js';

const stops = [
  ['workers-house','house',1941,643870,6598759,'59.501968,26.540742','likely',0,
    ['Workers’ House','Workers’ House','The director’s villa and a battalion staff'],
    ['Рабочий дом','Рабочий дом','Бывший дом директора и штаб батальона'],
    [[1,'s','workers'],[1,'s','battalion']]],
  ['tondiloss','house',1940,643528,6598722,'59.501752,26.534683','spot',0,
    ['Tondiloss, the “ghost castle”','Tondiloss','Workers move into the foremen’s house'],
    ['Тондилосс, «замок с привидениями»','Тондилосс','Семьи рабочих переехали в дом мастеров'],
    [[1,'s','tondiloss']]],
  ['manor-mill','mill',1941,643362,6596887,'59.485349,26.530532','area',65,
    ['The Taarde family mill','Manor mill','Renate-Marie’s home before the June deportation'],
    ['Мельница семьи Таарде','Мельница','Дом Ренате-Марие до июньской депортации'],
    [[1,'s','taarde']]],
  ['repair-shop','works',1941,643735,6598475,'59.499467,26.538170','likely',0,
    ['The repair workshops','Repair shops','Machines taken east in 1941, replacements in 1942'],
    ['Ремонтные мастерские','Мастерские','Эвакуация станков в 1941-м и замена в 1942-м'],
    [[1,'s','evacuation'],[2,'g','kiln']]],
  ['toolse-crossing','bridge',1941,640149,6598318,'59.499261,26.474802','area',180,
    ['Selja road over the Toolse','Toolse crossing','A possible match for the bridge taken at 14:30'],
    ['Через Тоолсе по дороге из Селья','Мост через Тоолсе','Возможное место захвата моста в 14:30'],
    [[2,'g','west-bridge']]],
  ['works-bridge','bridge',1941,643822,6598414,'59.498890,26.539664','area',115,
    ['Kunda River by the works','Factory bridge','A reported demolition attempt on the Kunda River'],
    ['Река Кунда у завода','Мост у завода','Сообщение о попытке подрыва моста на реке Кунда'],
    [[1,'s','works-bridge'],[3,'s','survey-1944']]],
  ['lighthouse','beacon',1941,644042,6600586,'59.518297,26.545000','area',150,
    ['Kunda lighthouse','Lighthouse','A lookout recorded by a war artist'],
    ['Маяк Кунда','Маяк','Наблюдательный пост на рисунке военного художника'],
    [[2,'g','lighthouse']]],
  ['port-railway','bridge',1944,643594,6600101,'59.514099,26.536768','spot',0,
    ['Harbour railway bridge','Port railway','A surviving link to the narrow-gauge line'],
    ['Мост портовой железной дороги','Портовая ветка','Сохранившийся мост узкоколейки'],
    [[2,'g','port-damage']]],
  ['joe-school','school',1944,643920,6598310,'59.497924,26.541324','likely',0,
    ['Temporary school on Jõe Street','Jõe school','Classrooms across the river during the occupation'],
    ['Школа на улице Йыэ','Школа на Йыэ','Временные классы за рекой во время оккупации'],
    [[2,'g','lessons'],[3,'s','return-school']]],
  ['blucher','gun',1943,643243,6598520,'59.500037,26.529520','area',330,
    ['Blücher and the sawmill track','Blücher','A landmark in the railway battery order'],
    ['«Блюхер» и путь у лесопилки','Блюхер','Ориентир из приказа о железнодорожной батарее'],
    [[2,'g','blucher'],[2,'g','naval-map'],[2,'g','alternate']]],
  ['toolse-castle','tower',1943,639643,6602247,'59.534671,26.468427','likely',0,
    ['Toolse castle survey','Toolse castle','The ruins mentioned in a fire-control survey'],
    ['Обмеры у замка Тоолсе','Замок Тоолсе','Развалины в записи о разведке для управления огнём'],
    [[2,'g','survey']]],
  ['station','train',1944,643371,6598511,'59.499913,26.531773','spot',0,
    ['Kunda railway station','Station','The engine crew and the burning wagons'],
    ['Станция Кунда','Вокзал','Машинист, его помощник и горящие вагоны'],
    [[2,'g','wagons'],[3,'s','recovery']]],
  ['river-power','mill',1943,643937,6598863,'59.502878,26.541993','spot',0,
    ['The old hydroelectric station','River power','Where the commission photographed the waterfall'],
    ['Старая гидроэлектростанция','ГЭС','Водопад на снимках комиссии'],
    [[2,'g','waterfall'],[3,'s','survey-1944']]],
  ['works-cinema','cinema',1945,643797,6598475,'59.499446,26.539264','likely',0,
    ['Cinema in the old works','Works cinema','A factory hall fitted with 144 cinema seats'],
    ['Кино в старом заводском корпусе','Кинозал','Заводской зал на 144 зрителя'],
    [[3,'s','cinema']]],
  ['memorial','monument',1940,642060,6598037,'59.496103,26.508331','spot',0,
    ['War of Independence memorial','Memorial','What happened to the cross during the occupation'],
    ['Памятник Освободительной войны','Памятник','Судьба памятного креста при оккупации'],
    [[1,'s','cross']]],
  ['museum','works',1940,643632,6598608,'59.500695,26.536442','spot',0,
    ['Factory office and cement museum','Cement museum','Three changes of government seen from the office'],
    ['Контора завода и музей цемента','Музей цемента','Три смены власти в истории завода'],
    [[1,'s','takeover'],[2,'g','air-raid'],[2,'g','fickert'],[3,'s','survey-1944']]]
];

export const WAR_PLACES = [], WAR_STORIES = {}, WAR_YEARS = {};
const outlying = new Set(['toolse-crossing','toolse-castle','manor-mill','lighthouse','port-railway']);
const full = a => [a.lead,a.note].filter(Boolean).join('</p><p>');
for (const [id,icon,year,e,n,ll,sure,r,en,ru,rows] of stops) {
  const events = rows.map(row => EVENT[row[2]]);
  const refs = [...new Set(events.flatMap(x=>x.sources))].map(k=>SOURCES[k]);
  const stays = rows.map(([p,s,key])=>({p,s,w:EVENT[key].en.date,t:full(EVENT[key].en)}));
  WAR_PLACES.push({id,e,n,ll,sure,r,stays,viewpoint:true,town:!outlying.has(id),
    name:en[0],lab:en[1],sub:en[2],src:refs.map(([name,,url])=>[name,url])});
  WAR_STORIES[id] = {icon, main:Math.max(0,events.findIndex(x=>x.years.includes(year))),
    en:{hi:en[2],b:events.map(x=>x.en.lead)},
    ru:{name:ru[0],lab:ru[1],hi:ru[2],b:events.map(x=>x.ru.lead),
      w:events.map(x=>x.ru.date),t:events.map(x=>full(x.ru))}};
  WAR_YEARS[id] = year;
}
