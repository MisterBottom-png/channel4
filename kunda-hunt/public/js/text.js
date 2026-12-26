// Every word of the page itself, in English and Russian. Street names stay as they are on the signs.
const EN = {
  title: 'Wartime Kunda', all: 'All', found: (n, m) => `${n} of ${m} found`, close: 'Close', back: 'Back', more: 'More', story: 'Story', walk: 'Walk here', carry: n => `Carry on: ${n}`, endOld: 'End that walk',
  spot: 'Exact spot', area: 'Somewhere around here', likely: 'Not proven', s: 'Soviet', g: 'German', u: 'Unknown army', pow: 'German prisoners', today: 'Today',
  me: 'My location', town: 'Kunda centre', tapMap: 'or tap the map', looking: 'Looking for you…', go: 'Go', preview: 'Watch a preview', steps: 'Steps', here: 'I’m there', end: 'End', play: 'Play', pause: 'Pause', slide: 'How far along the walk',
  left: 'left', years: 'Year', kundaTown: 'Kunda town',
  cars: m => `Road with cars for ${m}`, port: 'Working port. Stay outside the gates', gates: 'Gate or “eramaa” (private) sign: turn back', offPath: m => `The last ${m} are off the path`, near: m => `The path stops ${m} from the X`,
  hit: 'Found it!', hitArea: 'Area found!', quiet: 'You are here', year: y => `The year is ${y}`, noYear: 'The year is not known', dig: 'Look, don’t dig. Old shells: call 112', next: 'Next', visited: d => `You were here on ${d}`, wasPreview: 'That was the preview',
  gmaps: 'Open in Google Maps', sources: 'Sources', nearby: 'You are close to it', stepsTo: n => `Steps to ${n}`,
  toPath: d => `To the path, ${d}`, toSpot: d => `To the spot, ${d}`, seek: 'Looking for your position…', newWay: 'New way',
  denied: 'I can’t see your location. Allow it for this site, or tap the map.', deniedWalk: 'I can’t see your location. Allow it in your phone’s settings.', noFix: 'I can’t find you. Go outside, or tap the map.', noSky: 'No position yet. Go where you can see the sky.', noGps: 'This device can’t share its location. Tap the map.', far: km => `You are ${km} km from Kunda. The walk starts in the centre.`, farWalk: km => `You are ${km} km from Kunda. Watch the preview.`, framed: 'This preview page can’t see your location. The real website can.',
  noWay: 'No path from there. Tap somewhere else.', loading: 'Loading the paths…', broken: 'The map did not load. Check your signal and open the page again.',
  locate: 'Show where I am', zin: 'Zoom in', zout: 'Zoom out', old: 'Pre-war map', now: 'Today’s map', info: 'Good to know', lang: 'По-русски', group: (n, l) => `${n} places close together: ${l}. Zoom in.`, mapLabel: 'Map of Kunda and the coast around it', period: 'Choose a period', credit: 'Maps: Maa- ja Ruumiamet',
  saved: 'The whole map is saved on this phone. It works without signal.', part: 'The map is only partly saved. Open this page with signal once more.', saving: n => `Saving the map for places without signal: ${n}%`,
  turn: {start: 'Start', on: 'Straight on', left: 'Left', right: 'Right', 'keep-left': 'Keep left', 'keep-right': 'Keep right', back: 'Turn back', end: 'You are there'},
  road: {hw: r => `highway ${r}`, slip: () => 'slip road', main: r => `road ${r}`, side: r => `road ${r}`, street: () => 'street', small: () => 'small road', gravel: () => 'gravel road', dirt: () => 'dirt track', path: () => 'path', bike: () => 'foot and bike path'},
  dir: ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'], off: (m, d) => `Off the path, ${m} ${d}`,
  m: 'm', km: 'km', min: 'min', h: 'h', dot: '.', date: 'en-GB',
  past: [['21 September 1944', 'The German occupation ends. Soviet marines land in the harbour.'], ['7 August 1941, 15:30', 'German infantry takes Kunda.'], ['July 1941', 'Kunda becomes a small Soviet naval base.'], ['July 1940', 'Soviet border guards take over this coast.']]
};
const RU = {
  title: 'Военная Кунда', all: 'Все', found: (n, m) => `Найдено ${n} из ${m}`, close: 'Закрыть', back: 'Назад', more: 'Подробнее', story: 'История', walk: 'Идти сюда', carry: n => `Дальше: ${n}`, endOld: 'Закончить тот поход',
  spot: 'Точное место', area: 'Где-то здесь', likely: 'Не доказано', s: 'Советские', g: 'Немецкие', u: 'Неизвестно чьи', pow: 'Пленные немцы', today: 'Сейчас',
  me: 'Где я', town: 'Центр Кунды', tapMap: 'или нажмите на карту', looking: 'Ищу вас…', go: 'Пошли', preview: 'Посмотреть путь', steps: 'Шаги', here: 'На месте', end: 'Конец', play: 'Пуск', pause: 'Пауза', slide: 'Сколько пройдено',
  left: 'осталось', years: 'Год', kundaTown: 'Город Кунда',
  cars: m => `Дорога с машинами, ${m}`, port: 'Порт работает. За ворота не заходите', gates: 'Ворота или знак «eramaa»: поверните назад', offPath: m => `Последние ${m} без тропы`, near: m => `Тропа кончается в ${m} от креста`,
  hit: 'Нашли!', hitArea: 'Нашли район!', quiet: 'Вы на месте', year: y => `Сейчас ${y} год`, noYear: 'Год неизвестен', dig: 'Смотрите, но не копайте. Нашли снаряд: звоните 112', next: 'Дальше', visited: d => `Вы были здесь ${d}`, wasPreview: 'Это был просмотр',
  gmaps: 'Открыть в Google Картах', sources: 'Источники', nearby: 'Это совсем рядом', stepsTo: n => `Шаги: ${n}`,
  toPath: d => `К тропе, на ${d}`, toSpot: d => `К месту, на ${d}`, seek: 'Ищу, где вы…', newWay: 'Новый путь',
  denied: 'Не вижу, где вы. Разрешите геолокацию или нажмите на карту.', deniedWalk: 'Не вижу, где вы. Разрешите геолокацию в настройках телефона.', noFix: 'Не могу вас найти. Выйдите на улицу или нажмите на карту.', noSky: 'Пока не вижу, где вы. Встаньте под открытым небом.', noGps: 'Это устройство не показывает место. Нажмите на карту.', far: km => `До Кунды ${km} км. Путь начнётся в центре города.`, farWalk: km => `До Кунды ${km} км. Посмотрите путь на экране.`, framed: 'Эта страница не видит, где вы. Настоящий сайт видит.',
  noWay: 'Оттуда нет пути. Нажмите в другом месте.', loading: 'Загружаю тропы…', broken: 'Карта не загрузилась. Проверьте связь и откройте страницу снова.',
  locate: 'Показать, где я', zin: 'Ближе', zout: 'Дальше', old: 'Довоенная карта', now: 'Карта сегодня', info: 'Полезно знать', lang: 'In English', group: (n, l) => `Рядом ${n} мест: ${l}. Приблизить.`, mapLabel: 'Карта Кунды и берега вокруг', period: 'Выберите время', credit: 'Карты: Maa- ja Ruumiamet',
  saved: 'Вся карта сохранена в телефоне. Она работает без связи.', part: 'Карта сохранена не полностью. Откройте страницу ещё раз при хорошей связи.', saving: n => `Сохраняю карту, чтобы работала без связи: ${n}%`,
  turn: {start: 'Старт', on: 'Прямо', left: 'Налево', right: 'Направо', 'keep-left': 'Держитесь левее', 'keep-right': 'Держитесь правее', back: 'Развернитесь', end: 'Вы на месте'},
  road: {hw: r => `шоссе ${r}`, slip: () => 'съезд', main: r => `дорога ${r}`, side: r => `дорога ${r}`, street: () => 'улица', small: () => 'узкая дорога', gravel: () => 'гравийная дорога', dirt: () => 'грунтовка', path: () => 'тропа', bike: () => 'пешеходная дорожка'},
  dir: ['север', 'северо-восток', 'восток', 'юго-восток', 'юг', 'юго-запад', 'запад', 'северо-запад'], off: (m, d) => `С тропы, ${m} на ${d}`,
  m: 'м', km: 'км', min: 'мин', h: 'ч', dot: ',', date: 'ru-RU',
  past: [['21 сентября 1944', 'Конец немецкой оккупации. В порту высаживается советская морская пехота.'], ['7 августа 1941, 15:30', 'Немецкая пехота берёт Кунду.'], ['Июль 1941', 'Кунда становится небольшой советской морской базой.'], ['Июль 1940', 'Берег переходит к советским пограничникам.']]
};
export const WORDS = {en: EN, ru: RU};
let L = 'en'; export const lang = () => L, setLang = l => { L = WORDS[l] ? l : 'en'; };
export const t = (k, ...a) => { const v = WORDS[L][k]; return typeof v === 'function' ? v(...a) : v; };
const num = (x, d) => x.toFixed(d).replace('.', t('dot'));
export const compass = b => t('dir')[Math.round(b / 45) % 8];
export const metres = d => d < 20 ? `${Math.max(1, Math.round(d))} ${t('m')}` : d < 950 ? `${Math.round(d / 10) * 10} ${t('m')}` : `${num(d / 1000, 1)} ${t('km')}`;
export const minutes = d => { const q = Math.max(1, Math.round(d / 75)); return q < 60 ? `${q} ${t('min')}` : `${Math.floor(q / 60)} ${t('h')}${q % 60 ? ` ${q % 60} ${t('min')}` : ''}`; };
/** A road key from routes.js as words: "=Jaama" is a name, "side|17170" a kind and a number. */
export const road = k => { if (k[0] === '=') return k.slice(1); const [a, b] = k.split('|'); return t('road')[a](b || '').trim(); };
export const stepText = s => s.off ? t('off', metres(s.off), compass(s.dir)) : s.last ? t('turn').end : `${t('turn')[s.icon]}, ${road(s.road)}`;

/* The "good to know" sheet */
const DB = 'https://db.esap.ee/object/', a = (u, s) => `<a href="${u}">${s}</a>`;
export const INFO = {
en: (S, n) => `<h2>Before you go</h2><ul class="tips"><li>Look, don’t dig. Don’t touch old shells. ${a('https://www.rescue.ee/et/demineerimine', 'Call 112')}.</li><li>A metal detector outside town needs ${a('https://www.muinsuskaitseamet.ee/teatised-taotlused-load-ja-toetused/teatised-taotlused-ja-load/otsinguvahendi-luba', 'a permit')} and the landowner’s consent.</li><li>Tracks can cross private land. Turn back at gates and “eramaa” signs.</li><li>Keep the screen on while you walk.</li></ul><p id="saved"></p>
<details><summary>What happened here</summary><dl><dt>July 1940</dt><dd>Soviet border guards take over the coast.</dd><dt>July 1941</dt><dd>Kunda becomes a small Soviet naval base.</dd><dt>7 August 1941</dt><dd>German infantry takes the town at 15:30. Many of the men in German service here were Estonians.</dd><dt>21 September 1944</dt><dd>Soviet marines land in the harbour. The German occupation ends.</dd></dl></details>
<details><summary>Still a mystery</summary><ul><li>Which other houses in town soldiers lived in, and the commandant’s address.</li><li>Who dug the camp at Ojaküla, and when.</li><li>Where the second Soviet gun battery stood. A navy paper only says west of Kunda.</li><li>Where Soviet troops lived in Kunda after September 1944.</li></ul></details>
<details><summary>Easy to mistake for wartime sites</summary><p>The four U-shaped banks at Kutsala were ${a(DB + 'lv-1210', 'a spare site of a Cold War missile base')}. The flat field in Malla was ${a(DB + 'lv-1310', 'a Soviet reserve airfield')} after the war.</p></details>
<details><summary>Maps and sources</summary><p>Today’s map and paths: Estonian Topographic Database, Estonian Land and Spatial Development Board (Maa- ja Ruumiamet), December 2026. Pre-war map: Estonian topographic maps 1:25 000 (1923–35) and 1:50 000 (1935–39), same source. It can be some tens of metres off. Dates: ${a(S.war[1], 'Estonian War Museum')}, ${a(S.y44[1], 'War History Guide')}. Each of the ${n} places lists its own sources. Typeface: Sofia Sans, SIL Open Font License.</p></details>`,
ru: (S, n) => `<h2>Перед дорогой</h2><ul class="tips"><li>Смотрите, но не копайте. Не трогайте старые снаряды. ${a('https://www.rescue.ee/et/demineerimine', 'Звоните 112')}.</li><li>Для металлоискателя за городом нужны ${a('https://www.muinsuskaitseamet.ee/teatised-taotlused-load-ja-toetused/teatised-taotlused-ja-load/otsinguvahendi-luba', 'разрешение')} и согласие хозяина земли.</li><li>Тропы могут идти по частной земле. Перед воротами и знаком «eramaa» поверните назад.</li><li>В пути не выключайте экран.</li></ul><p id="saved"></p>
<details><summary>Что здесь было</summary><dl><dt>Июль 1940</dt><dd>Берег переходит к советским пограничникам.</dd><dt>Июль 1941</dt><dd>Кунда становится небольшой советской морской базой.</dd><dt>7 августа 1941</dt><dd>В 15:30 город берёт немецкая пехота. Среди тех, кто служил здесь у немцев, было много эстонцев.</dd><dt>21 сентября 1944</dt><dd>В порту высаживается советская морская пехота. Немецкая оккупация заканчивается.</dd></dl></details>
<details><summary>Что пока неизвестно</summary><ul><li>В каких ещё домах жили солдаты и где была комендатура.</li><li>Кто и когда вырыл лагерь у Оякюла.</li><li>Где стояла вторая советская батарея. В документе флота сказано только, что к западу от Кунды.</li><li>Где жили советские войска в Кунде после сентября 1944 года.</li></ul></details>
<details><summary>Что легко принять за следы войны</summary><p>Четыре вала в форме буквы U у Кутсала: ${a(DB + 'lv-1210', 'запасная позиция ракетной базы холодной войны')}. Ровное поле в Малла: ${a(DB + 'lv-1310', 'советский запасной аэродром')} после войны.</p></details>
<details><summary>Карты и источники</summary><p>Карта сегодня и тропы: Эстонская топографическая база данных, Департамент земли и пространства (Maa- ja Ruumiamet), декабрь 2026. Довоенная карта: эстонские топографические карты 1:25 000 (1923–35) и 1:50 000 (1935–39), тот же источник. Она может расходиться с местностью на десятки метров. Даты: ${a(S.war[1], 'Эстонский военный музей')}, ${a(S.y44[1], 'путеводитель по военной истории')}. У каждого из ${n} мест свой список источников. Шрифт: Sofia Sans, SIL Open Font License.</p></details>`
};
