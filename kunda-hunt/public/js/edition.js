// The printed sheets form an optional view of the present map. They never
// supply a walking route. Each clipping path follows that sheet's neatline.
import {SHEETS} from './sheets.js';
import {t,lang} from './text.js';
import {sign} from './tokens.js';
const tr = (en,ru)=>lang()==='ru' ? ru : en;
// Transform each neatline once, so stop links appear only inside a scan.
const bounds = SHEETS.map(({year,clip,matrix:[a,b,c,d,e,f]})=>({
  year, edge:clip.map(([x,y])=>[a*x+c*y+e,b*x+d*y+f])
}));
export function sheetYears([x,y]) {
  const covers = edge=>edge.every(([u,v],i)=>{
    const [p,q] = edge[(i+1)%edge.length];
    return (p-u)*(y-v)-(q-v)*(x-u)>=0;
  });
  return [...new Set(bounds.filter(s=>covers(s.edge)).map(s=>s.year))].sort();
}
export function editions(map, jump, focusArea) {
  const box = document.getElementById('edition'), credit = document.getElementById('credit');
  const cache = new Map();
  let selected = [], year = 0, opacity = 100, pins = false, target = null;
  function paint(cx) {
    if (!year || !opacity) return;
    cx.save();
    cx.translate(map.X(0),map.Y(0));
    cx.scale(map.v.s,map.v.s);
    cx.globalAlpha = opacity / 100;
    for (const {image,matrix,clip} of selected) {
      const img = cache.get(image);
      if (!img?.naturalWidth) continue;
      cx.save();
      cx.transform(...matrix);
      cx.beginPath();
      for (const [x,y] of clip) cx.lineTo(x,y);
      cx.closePath();
      cx.clip();
      cx.drawImage(img,0,0);
      cx.restore();
    }
    cx.restore();
    return opacity >= 55 && selected.every(s=>cache.get(s.image)?.naturalWidth);
  }
  map.wartime = paint;
  function status() {
    const msg = box.querySelector('[role=status]');
    if (!year || !msg) return;
    const items = selected.map(s=>cache.get(s.image));
    msg.textContent = items.some(i=>i.complete && !i.naturalWidth) ?
      tr('Some scans failed to load. Reopen with signal.','Виден не весь лист. Откройте снова с интернетом.') :
      items.some(i=>!i.complete) ? tr('Loading scans…','Загрузка карт…') :
      (year===1942 ? tr('East of 26°30′. Offsets of 21–23 m.','Восточнее 26°30′. Смещения 21–23 м.') :
                     tr('Three sheets. Offsets of 11–149 m.','Три листа. Смещения 11–149 м.')) +
      tr(' Gaps show today.',' Вне листов — современная карта.');
    map.draw();
  }
  function draw() {
    document.body.classList.toggle('has-edition',!!year);
    box.hidden = !year;
    credit.textContent = t('credit') + (!year ? '' : year===1942 ? ' · RaRa' : ' · RaRa, RA, Berkeley');
    if (!year) { box.replaceChildren(); map.draw(); return; }
    box.innerHTML = `<div class="editions">
        ${[1942,1944].map(y=>`<button data-edition="${y}" aria-pressed="${year===y}">${y}</button>`).join('')}
        <button data-edition="pins" aria-pressed="${pins}">${tr('Pins','Метки')}</button>
        <button data-edition="fit">${tr('Centre','Центр')}</button>
        <button data-edition="exit" aria-label="${t('close')}">${sign('close')}</button>
      </div>
      <label class="ed-fade">${tr('Today','Сегодня')} <input type="range" min="0" max="100" step="1" value="${opacity}" aria-label="${tr('Map opacity','Непрозрачность карты')}"> ${year}</label>
      <div class="ed-info"><span role="status"></span><button data-edition="maps">${tr('Sources','Источники')}</button></div>`;
    status();
  }
  box.addEventListener('input',e=>{ if (e.target.type==='range') { opacity = e.target.valueAsNumber; map.draw(); } });
  box.addEventListener('click',e=>{
    const action = e.target.closest('button')?.dataset.edition;
    if (!action) return;
    if (action==='fit') return focusArea();
    if (action==='pins') {
      pins = !pins;
      box.querySelector('[data-edition=pins]').setAttribute('aria-pressed',String(pins));
      map.draw(); return;
    }
    jump(action);
  });
  function show(y,stop=null) {
    const previous = year;
    if (stop && target!==stop) pins = true;
    target = stop;
    year = y;
    selected = SHEETS.filter(s=>s.year===year);
    for (const {image} of selected) {
      if (cache.has(image) && !(cache.get(image).complete && !cache.get(image).naturalWidth)) continue;
      const i = new Image();
      i.onload = i.onerror = status;
      cache.set(image,i);
      i.src = image;
    }
    if (!previous) { pins = !!target; opacity = 100; }
    draw();
  }
  return {show,draw,get target(){return target;},get year(){return year;},get hidePins(){return year && !pins;}};
}
