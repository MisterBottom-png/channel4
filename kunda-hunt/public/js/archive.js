import {EVENTS,EVENT} from './chronicle.js';
import {SOURCES,REPORTS,SHEET_SOURCES} from './war-sources.js';
import {EXHIBIT,EXHIBITS,OCTOBER} from './exhibits.js';
import {PL} from './places.js';
import {sheetYears} from './edition.js';
import {STORY} from './stories.js';
import {lang,t} from './text.js';
import {sign} from './tokens.js';

const tr = (en,ru)=>lang()==='ru' ? ru : en;
const byId = Object.fromEntries(PL.map(p=>[p.id,p]));
const title = id=>lang()==='ru' ? STORY[id].ru.name : byId[id].name;
const topics = {
  front:['Forces & fighting','Войска и бои'],town:['Life in town','Жизнь города'],
  works:['Works & railway','Завод и железная дорога'],coast:['Harbour & coast','Порт и побережье'],
  memory:['Persecution & remembrance','Преследования и память'],woods:['Ojaküla & evidence','Оякюла и исследования']
};
const kinds = {
  record:['Documented','В источниках'],witness:['Recollection','Воспоминание'],
  inference:['Interpretation','Версия'],disputed:['Conflicting accounts','Расхождения в источниках'],
  open:['Unresolved','Открытый вопрос']
};
const years = [1940,1941,1942,1943,1944,1945,0];
const period = y=>y || tr('Research','Анализ');
const yearLabel = y=>y || tr('Undated features · later research','Объекты без датировки · исследования');
const esc = s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const out = (url,label)=>`<a href="${esc(url)}" target="_blank" rel="noopener noreferrer">${label}<span aria-hidden="true"> ↗</span></a>`;
const source = ([en,ru,url])=>out(url,esc(tr(en,ru)));
const refs = items=>`<ul class="references">${items.map(item=>`<li>${source(item)}</li>`).join('')}</ul>`;
const kind = e=>`<span class="evidence ${e.kind}">${tr(...kinds[e.kind])}</span>`;
const nav = (path,label,cls='')=>`<a class="${cls}" href="#${esc(path)}">${label}</a>`;
const timeline = ()=>tr('Timeline','Хроника');
const images = ()=>tr('Pictures','Снимки');
const library = ()=>tr('Maps & files','Карты и файлы');
const heading = ()=>tr('Kunda · WWII archive','Кунда · Архив войны');
const related = id=>EVENTS.filter(e=>e.places.includes(id));
const license = ()=>out('https://creativecommons.org/licenses/by/4.0/','CC BY 4.0');

export function entrance() {
  return `<nav class="archive-launch" aria-label="${heading()}">
    ${nav('archive',sign('book')+tr('WWII archive','Архив войны'),'archive-link')}
    ${nav('photos',images())}${nav('maps',tr('Maps','Карты'))}</nav>`;
}
export function archiveLink(p) {
  return nav('records/'+p.id,sign('book') + tr('Related records','Материалы архива') + ' · '+related(p.id).length+' ›','to-records');
}
export function mapLinks(p) {
  const years = sheetYears(p.at);
  if (!years.length) return '';
  return `<nav class="then-here"><span>${tr('Wartime maps here','Карты военных лет')}</span>
    ${years.map(y=>nav('map-'+y+'/'+p.id,y+' ›')).join('')}</nav>`;
}

export function storyPicture(p) {
  const preferred = {'workers-house':'house','repair-shop':'works','school':'school','station':'rail','museum':'works',
    'blucher':'orders','port-railway':'harbour','harbour':'harbour','toolse-crossing':'diary','river-power':'dam',
    'kunda-manor':'manor','toolse-castle':'orders','lighthouse':'beacon'};
  const key = preferred[p.id];
  return key ? illustration(EXHIBIT[key]) : '';
}

function illustration(x) {
  return `<figure class="document"><button data-picture="${x.id}" aria-label="${tr('Enlarge','Увеличить')} · ${esc(x[lang()])}"><img src="${x.src}" alt="${esc(x[lang()])}"><span aria-hidden="true">＋</span></button>
    <figcaption>${x.date ? `<b>${x.date}</b> · ` : ''}${esc(x[lang()])}${x.photo ? `<small>${[x.photo[3],x.photo[2],x.photo[1]].filter(Boolean).join(' · ')} · ${license()}</small>` : ''}</figcaption></figure>`;
}

function creditFor(x) {
  if (x.photo) {
    const [original,ref,holder,author,url] = x.photo;
    return `<span lang="et">${esc(original)}</span> · ${author ? author+' · ' : ''}${holder} · ${out(url,ref)} · ${license()} · ${tr('Converted to WebP','Преобразовано в WebP')}`;
  }
  return `${x.credit}${x.finland ? ' · National Land Survey of Finland (2008, 2011, 2013, 2016) · '+license()+' · '+tr('Gridded and cropped','Данные преобразованы в сетку и обрезаны') : ''} · ${out(x.url,tr('Source image','Исходное изображение'))}`;
}

function showPicture(x) {
  const dialog = document.getElementById('exhibit'), index = EXHIBITS.indexOf(x);
  const next = delta=>showPicture(EXHIBITS[(index+delta+EXHIBITS.length)%EXHIBITS.length]);
  dialog.innerHTML = `<div class="viewer">
    <div class="viewer-bar"><button data-previous aria-label="${tr('Previous image','Предыдущее изображение')}">‹</button>
    <span>${index+1} / ${EXHIBITS.length}</span><button data-next aria-label="${tr('Next image','Следующее изображение')}">›</button>
    <button data-zoom aria-pressed="false">${tr('Enlarge','Увеличить')}</button>
    <button data-close aria-label="${t('close')}">${sign('close')}</button></div>
    <div class="viewer-pane" tabindex="0"><img src="${x.src}" alt="${esc(x[lang()])}"></div>
    <div class="viewer-note"><h3 id="picture-title">${x.date ? x.date+' · ' : ''}${esc(x[lang()])}</h3>
      <p>${creditFor(x)}</p></div></div>`;
  const zoom = dialog.querySelector('[data-zoom]'), pane = dialog.querySelector('.viewer-pane');
  zoom.onclick = ()=>{
    const large = pane.classList.toggle('large');
    zoom.textContent = large ? tr('Fit','Вписать') : tr('Enlarge','Увеличить');
    zoom.setAttribute('aria-pressed',String(large));
    pane.scrollTo(0,0);
  };
  pane.querySelector('img').onclick = ()=>zoom.click();
  dialog.querySelector('[data-close]').onclick = ()=>dialog.close();
  dialog.querySelector('[data-previous]').onclick = ()=>next(-1);
  dialog.querySelector('[data-next]').onclick = ()=>next(1);
  dialog.onkeydown = e=>{
    if (pane.classList.contains('large')) return;
    if (e.key==='ArrowRight') next(1);
    if (e.key==='ArrowLeft') next(-1);
  };
  if (!dialog.open) dialog.showModal();
  dialog.querySelector('[data-close]').focus({preventScroll:true});
}

const fold = s=>s.toLowerCase().normalize('NFD').replace(/\p{M}/gu,'').replace(/[^\p{L}\p{N}]+/gu,' ').trim();
const index = new Map(EVENTS.map(e=>[e.id,fold([
  e.id,...Object.values(e.en),...Object.values(e.ru),...e.years,
  ...e.places.flatMap(p=>[byId[p].name,STORY[p].ru.name,p]),
  ...e.tags.flatMap(k=>topics[k]),...e.sources.flatMap(k=>SOURCES[k].slice(0,2)),
  ...(EXHIBIT[e.image]?.photo?.slice(0,4)||[]),
  ...(e.id==='survey-1944' ? OCTOBER.flatMap(x=>[x.et,x.en,x.ru,x.ref]) : [])
].join(' '))]));
export function filtered({y=null,topic='',evidence='',place='',q=''}={}) {
  const words = fold(q).split(' ').filter(Boolean);
  return EVENTS.filter(e=>(y===null||e.years.includes(y)) && (!topic||e.tags.includes(topic)) &&
      (!place||e.places.includes(place)) && (!evidence||e.kind===evidence) && words.every(word=>index.get(e.id).includes(word)));
}
const filters = path=>{
  const [base,query] = path.split('?'), args = new URLSearchParams(query), y = Number(args.get('y'));
  const place = base.startsWith('records/') ? base.slice(8) : '';
  return {place:Object.hasOwn(byId,place)?place:'',y:args.has('y')&&years.includes(y)?y:null,
    evidence:Object.hasOwn(kinds,args.get('evidence'))?args.get('evidence'):'',
    topic:Object.hasOwn(topics,args.get('topic'))?args.get('topic'):'',q:(args.get('q')||'').slice(0,180)};
};
function resultsPath({y,topic,q,place,evidence}) {
  const params = new URLSearchParams();
  if (y!==null) params.set('y',y);
  if (topic) params.set('topic',topic);
  if (evidence) params.set('evidence',evidence);
  if (q) params.set('q',q);
  const query = params.toString();
  return (place?'records/'+place:'archive')+(query?'?'+query:'');
}
function choices(state) {
  return `<div class="finder">
    ${state.place ? `<div class="place-filter"><b>${title(state.place)}</b>${nav('archive',tr('All places','Все места'))}</div>` : ''}
    <div class="query-row"><input id="query" type="search" maxlength="180" value="${esc(state.q)}" placeholder="${tr('Search records','Поиск по архиву')}" aria-label="${tr('Search records','Поиск по архиву')}">
      <select id="topic" aria-label="${tr('Topic','Тема')}"><option value="">${tr('All topics','Все темы')}</option>${Object.entries(topics).map(([key,label])=>`<option value="${key}"${state.topic===key?' selected':''}>${tr(...label)}</option>`).join('')}</select>
      <select id="evidence" aria-label="${tr('Evidence','Основание')}"><option value="">${tr('All evidence','Все основания')}</option>${Object.entries(kinds).map(([key,label])=>`<option value="${key}"${state.evidence===key?' selected':''}>${tr(...label)}</option>`).join('')}</select>
    </div>
    <div class="years" role="group" aria-label="${tr('Year','Год')}">${[null,...years].map(y=>`<button data-year="${y??''}" aria-pressed="${y===state.y}">${y===null?t('all'):period(y)}</button>`).join('')}</div>
    </div><div id="results"></div>`;
}
function results(state) {
  const matches = filtered(state);
  let group = -1;
  return `<div class="summary"><span role="status">${tr('Records','Записи')} · ${matches.length} / ${EVENTS.length}</span>
    ${state.q || state.topic || state.evidence || state.y!==null || state.place ? nav('archive',tr('Clear filters','Сбросить фильтры')) : ''}</div>
    ${matches.length ? matches.map(e=>{
      const row = e[lang()], x = EXHIBIT[e.image];
      const y = state.y ?? (e.id==='port-damage'?1944:e.years[0]), newGroup = group!==y;
      group = y;
      return (newGroup ? `<h3 class="year-heading">${yearLabel(y)}</h3>` : '') +
        nav('archive/'+e.id,`<div><div class="event-date">${row.date} ${kind(e)}</div><h3>${esc(row.title)}</h3>
          <p>${esc(row.lead)}</p></div>${x ? `<img loading="lazy" src="${x.src}" alt="">` : '<span aria-hidden="true">›</span>'}`,'entry');
    }).join('') : `<p class="empty">${tr('No matching records. Try another year or a shorter name.','Ничего не найдено. Измените год или сократите запрос.')}</p>`}`;
}

function record(e,returnTo) {
  const x = e[lang()], file = EXHIBIT[e.image];
  const adjacent = filtered(filters(returnTo)), i = adjacent.indexOf(e);
  const links = e.places.map(id=>nav(id,title(id)+' ›','map-place')).join('');
  const gallery = e.id==='survey-1944' ? nav('photos/1944',tr('All 20 photographs from October 1944','Все 20 фотографий октября 1944 года')+' ›','a-button') : '';
  const seeAlso = {
    'west-bridge':['works-bridge','capture','which-army'],'works-bridge':['west-bridge','survey-1944'],
    'capture':['west-bridge','staff'],'workers':['battalion','survey-1944'],'manor-fire':['taarde','evacuation'],
    'labour':['vilnius','kaunas','camp-guard','evacuation-camp'],'defences':['pits','blucher','survey'],
    'blucher':['survey','naval-map','alternate','pits'],'naval-map':['blucher','alternate'],
    'pits':['which-army','shape','ramps','earliest','scans'],'july-flights':['june-flight','earliest'],
    'june-flight':['july-flights','earliest'],'which-army':['change-orders','west-bridge','defences','alternatives']
  };
  const also = seeAlso[e.id] || [];
  return `<article class="record">
    ${nav(returnTo,'‹ '+tr('Back to records','К записям'),'a-back')}
    <div class="event-date">${x.date} ${kind(e)}</div>
    <h2 tabindex="-1">${esc(x.title)}</h2><p class="lead">${esc(x.lead)}</p>
    ${file ? illustration(file) : ''}
    ${x.note ? `<p>${esc(x.note)}</p>` : ''}${gallery}
    ${links ? `<h3>${tr('On the walking map','На карте прогулок')}</h3><div class="map-links">${links}</div>` :
      `<p class="unlocated">${tr('The sources do not locate this event precisely enough to mark it on the map.','Источники не позволяют достаточно точно отметить место на карте.')}</p>`}
    ${also.length ? `<h3>${tr('Read alongside','По этой теме')}</h3><div class="also">${also.map(id=>nav('archive/'+id,esc(EVENT[id][lang()].title)+' ›')).join('')}</div>` : ''}
    <h3>${tr('Sources','Источники')}</h3>${refs(e.sources.map(k=>SOURCES[k]))}
    <div class="next-record">${i>0?nav('archive/'+adjacent[i-1].id,'‹ '+tr('Previous','Назад')):''}
    ${i>=0 && adjacent[i+1]?nav('archive/'+adjacent[i+1].id,tr('Next record','Следующая запись')+' ›'):''}</div></article>`;
}

const thumbnails = photos=>`<div class="gallery">${EXHIBITS.filter(x=>!!x.photo===photos).map(x=>`<button data-picture="${x.id}">
  <img loading="lazy" src="${x.src}" alt=""><b>${esc(x[lang()])}</b>${x.date?`<span>${x.date}</span>`:''}</button>`).join('')}</div>`;

function gallery(oct) {
  const actions = `<div class="album-choice">${nav('photos',tr('Saved pictures','Снимки на устройстве'),oct?'':'chosen')}${nav('photos/1944',tr('October 1944','Октябрь 1944'),oct?'chosen':'')}</div>`;
  if (oct) return actions + `<section class="collection"><h2>${tr('The commission’s 20 photographs','20 снимков комиссии')}</h2>
    <p>${tr('The Estonian National Archives holds the damage survey. Select a title to see the original photograph online. The Estonian caption and reference follow each title.','Фотосъёмка ущерба хранится в Национальном архиве Эстонии. Нажмите на название, чтобы открыть оригинал в интернете. Ниже приведены эстонская подпись и архивный шифр.')}</p>
    ${nav('archive/survey-1944',tr('What the photographs tell us','Что видно на снимках')+' ›','a-back')}
    <ol class="october">${OCTOBER.map(x=>`<li>${out(x.url,`<b>${x[lang()]}</b><span lang="et">${x.et}</span><small>${x.ref}</small>`)}</li>`).join('')}</ol>
    <h3>${tr('Other wartime photographs','Другие фотографии военных лет')}</h3>
    ${refs(['before','post1','post2','after','reburial','victims'].map(k=>SOURCES[k]))}</section>`;
  return actions+`<section class="collection"><h2>${tr('Kunda before the fighting','Кунда до начала боёв')}</h2>
    <p>${tr('Eleven museum photographs show the town, its people and the buildings in the records. Select an image for a closer look and its catalogue entry.','Одиннадцать музейных фотографий показывают город, его жителей и здания. Нажмите на снимок, чтобы увеличить его и посмотреть данные каталога.')}</p>
    ${thumbnails(true)}
    <h2>${tr('Documents and field studies','Документы и полевые исследования')}</h2>
    <p>${tr('The 1941 and 1944 flight diagrams indicate possible camera coverage. No wartime frame showing the hollows has been verified.','Схемы полётов 1941 и 1944 годов показывают возможное покрытие съёмки. Снимка военных лет, где были бы видны ямы, пока нет.')}</p>
    ${thumbnails(false)}</section>`;
}
function maps() {
  const group = (en,ru,keys)=>`<h3>${tr(en,ru)}</h3>${refs(keys.split(' ').map(k=>REPORTS[k]))}`;
  const keys = Object.keys(SOURCES).filter(k=>!(k in SHEET_SOURCES || k in REPORTS))
    .sort((a,b)=>tr(...SOURCES[a]).localeCompare(tr(...SOURCES[b]),lang()));
  return `<section class="collection library"><h2>${tr('Compare wartime maps','Сравнение карт военных лет')}</h2>
    <p>${tr('Move the slider to compare the German army maps with today. The dates belong to the printed editions. Both used earlier surveys. Use the modern map for walking.','Передвигайте ползунок, чтобы сравнить немецкие военные карты с современной. Годы относятся к изданиям карт. Оба издания использовали более ранние съёмки. Для прогулки пользуйтесь современной картой.')}</p>
    <div class="map-choices">
      ${nav('map-1942',`<img src="img/sheet-ostland.webp" alt=""><b>1942 · 1∶100,000</b><span>${tr('Town, works and manor','Город, завод и мыза')}</span>`)}
      ${nav('map-1944',`<img src="img/sheet-karepa.webp" alt=""><b>1944 · 1∶50,000</b><span>${tr('Toolse, Ojaküla and port','Тоолсе, Оякюла и порт')}</span>`)}
    </div>
    <div class="map-links area-links">${nav('map-1944/ojakyla-camp',tr('Ojaküla · 1944','Оякюла · 1944')+' ›','map-place')}
      ${nav('map-1944/toolse-castle',tr('Toolse · 1944','Тоолсе · 1944')+' ›','map-place')}
      ${nav('map-1942/kunda-manor',tr('Manor · 1942','Мыза · 1942')+' ›','map-place')}</div>
    <p class="map-caution">${tr('At six checks, landmarks differ by 11 to 149 metres. Individual pits are smaller than the printed symbols. The 1942 sheet misses Ojaküla. In 1944, the area south-east of the sheet junction stays modern.','В шести точках смещения составили от 11 до 149 м. Ямы мельче условных знаков. Лист 1942 года не охватывает Оякюла. В подборке 1944 года к юго-востоку от стыка листов видна современная карта.')}</p>
    <details><summary>${tr('Original sheets and alignment','Исходные карты и привязка')}</summary>${refs(Object.values(SHEET_SOURCES))}</details>
    <h2>${tr('Research library','Материалы исследования')}</h2>
    <p>${tr('The archive text, gallery and map extracts work offline once saved. The links below open the full reports, scans and data online. Start with the latest findings. Earlier reports preserve the hypotheses tested along the way.','После сохранения тексты, галерея и фрагменты карт доступны без сети. Ссылки ниже открывают полные отчёты, сканы и данные в интернете. Начните с последних выводов. В старых отчётах сохранены и проверявшиеся по ходу работы версии.')}</p>
    ${group('Kunda and the war','Кунда и война','fire tracks life captions photoIndex places library atlas kdoc')}
    ${group('Ojaküla · current findings','Оякюла · итоги исследования','latest field fieldmap figures archive priorities compare how docs flighttable sections index')}
    ${group('Earlier reports','Ранние отчёты','soviet july june file airphotos test est abroad')}
    <details><summary>${tr('Other sources','Остальные источники')} · ${keys.length}</summary>${refs(keys.map(k=>SOURCES[k]))}</details></section>`;
}

export function createArchive(changeLanguage, close) {
  const box = document.getElementById('archive-panel'), viewer = document.getElementById('exhibit');
  let state = filters('archive'), lastList = 'archive', current = '', listTop = 0;
  function refresh(changed) {
    if (changed) {
      lastList = current = resultsPath(state);
      history.replaceState(null,'','#'+current);
      for (const b of box.querySelectorAll('[data-year]'))
        b.setAttribute('aria-pressed',String(b.dataset.year===String(state.y??'')));
    }
    box.querySelector('#results').innerHTML = results(state);
  }
  function open(path,retranslate=false) {
    const [base] = path.split('?'), [section,id] = base.split('/');
    if (viewer.open) viewer.close();
    if (!['archive','records','photos','maps'].includes(section)) {
      if (box.open) box.close();
      return false;
    }
    if (!box.open) { lastList='archive'; listTop=0; current=''; }
    if (current && box.querySelector('#results')) listTop=box.scrollTop;
    const top = box.scrollTop;
    const item = section==='archive' && Object.hasOwn(EVENT,id) ? EVENT[id] : null;
    const tab = section==='records'?'archive':section;
    const list = tab==='archive' && !item;
    if (list) {
      state = filters(path);
      if (path!==lastList) listTop=0;
      lastList=resultsPath(state);
    }
    const body = list ? choices(state) : item ? record(item,lastList) : tab==='photos' ? gallery(id==='1944') : maps();
    current = path;
    box.innerHTML = `<header class="file-top">
        <div><h2 id="archive-title" tabindex="-1">${heading()}</h2>
          <button data-switch aria-label="${t('lang')}" lang="${tr('ru','en')}">${tr('RU','EN')}</button>
          <button data-dismiss aria-label="${t('close')}">${sign('close')}</button>
        </div><nav>${[[lastList,timeline(),'archive'],['photos',images(),'photos'],['maps',library(),'maps']].map(([href,text,group])=>nav(href,text,group===tab?'chosen':'')).join('')}</nav>
      </header><div class="archive-body">${body}</div>`;
    if (list) refresh(false);
    if (!box.open) box.showModal();
    (box.querySelector('.record h2') || box.querySelector('#archive-title')).focus({preventScroll:true});
    box.scrollTop = retranslate ? top : list ? listTop : 0;
    return true;
  }
  box.addEventListener('input',e=>{
    if (e.target.id==='query') { state.q=e.target.value; refresh(true); }
  });
  box.addEventListener('change',e=>{
    if (['topic','evidence'].includes(e.target.id)) { state[e.target.id]=e.target.value; refresh(true); }
  });
  box.addEventListener('click',e=>{
    const button = e.target.closest('button');
    if (e.target===box || button?.hasAttribute('data-dismiss')) return close();
    if (button?.hasAttribute('data-switch')) { changeLanguage(); open(current,true); return; }
    if (button?.hasAttribute('data-year')) {
      const value = button.dataset.year;
      state.y = value==='' ? null : Number(value);
      refresh(true);
    }
    const a = e.target.closest('a.chosen');
    if (a?.hash===location.hash) { e.preventDefault(); box.scrollTop=0; }
  });
  box.addEventListener('cancel',e=>{ e.preventDefault(); close(); });
  document.addEventListener('click',e=>{
    const key = e.target.closest('[data-picture]')?.dataset.picture;
    if (Object.hasOwn(EXHIBIT,key)) showPicture(EXHIBIT[key]);
    if (e.target===viewer) viewer.close();
  });
  return {open,get active(){return box.open;}};
}
