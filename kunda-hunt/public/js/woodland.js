// Field plates for the Ojaküla stories. Each label points to a surveyed feature.
// Only the two walking pins, both on tracks, are destinations.
import {plates} from './plates.js';
import {RESEARCH} from './places.js';
import {lang} from './text.js';

const words = {
  en: {
    layers: ['2021 LiDAR', '2019 LiDAR', '2014 photo', '2025 photo'],
    sets: {north: ['Broad pits', 'Narrow cuts'], south: ['Pits A–G', 'Other hollows']},
    off: 'No labels', north: 'N', unit: 'm', deep: 'deep', key: 'Walking stop',
    private: 'Private land', mark: 'Select a label for its 2021 measurements.',
    map: 'Ojaküla field map', layer: 'Image layer', features: 'Labels', details: 'Approximate 2021 dimensions',
    credit: 'Ground relief and aerial imagery', archive: 'Read the research on GitHub',
    alt: {north: 'Nine broad pits and nine narrow cuts in the northern wood', south: 'Six pits around a path junction and a long cut on private land'},
    note: {north: 'Switch between broad pits and narrow cuts to see the two patterns.', south: 'The other hollows are possible features identified in both scans. Keep to the paths and outside the striped parcel.'}
  },
  ru: {
    layers: ['2021 лидар', '2019 лидар', '2014 фото', '2025 фото'],
    sets: {north: ['Широкие ямы', 'Узкие выемки'], south: ['Ямы A–G', 'Другие ямы']},
    off: 'Без меток', north: 'С', unit: 'м', deep: 'глубина', key: 'Конец маршрута',
    private: 'Частная земля', mark: 'Нажмите на метку, чтобы увидеть размеры по съёмке 2021 года.',
    map: 'Карта леса у Оякюла', layer: 'Слой карты', features: 'Метки', details: 'Примерные размеры по съёмке 2021 года',
    credit: 'Рельеф и аэрофотоснимки', archive: 'Материалы исследования на GitHub',
    alt: {north: 'Девять широких ям и девять узких выемок в северной части леса', south: 'Шесть ям вокруг перекрёстка троп и длинная выемка на частной земле'},
    note: {north: 'Сравните расположение широких ям и узких выемок, переключая метки.', south: 'Другие ямы выделены по двум съёмкам. Оставайтесь на тропах и не заходите на заштрихованный участок.'}
  }
};
const years = [2021, 2019, 2014, 2025];
// Label centres, in plate metres. Leader lines and circles share the image coordinate system.
const labels = {
  N1:[77,42], N2:[219,63], N3:[61,73], N4:[28,158], N5:[180,112],
  N6:[108,194], N7:[252,193], N8:[221,250], N9:[117,240],
  L1:[261,84], L2:[32,107], L3:[101,100], L4:[170,133], L5:[100,139],
  L6:[277,183], L7:[68,185], L8:[167,206], L9:[250,230],
  A:[206,107], B:[135,132], C:[62,159], D:[231,178], E:[91,224],
  F:[79,276], G:[192,343], T51:[148,52], T66:[225,196], T67:[184,255], T68:[45,236]
};
const available = (id, group) => group === Number(/^[LT]/.test(id));
const position = (x, y, d) => `left:${100*x/d.w}%;top:${100*y/d.h}%`;
const buttons = (title, items, type) => `<div class="plate-bar" role="group" aria-label="${title}">${items.map((s, i) => `<button data-${type}="${i}" aria-pressed="${i===0}">${s}</button>`).join('')}</div>`;
const photo = (area, i) => `img/woods-${area}-${years[i]}.webp`;
const alt = (area, i, w) => `${w.layers[i]} · ${w.alt[area]}`;

function markers(d, group) {
  const ids = Object.keys(d.marks).filter(id => available(id, group));
  const lines = ids.map(id => {
    const [x,y] = d.marks[id], [x1,y1] = labels[id], r = id === 'G' ? 12 : 7.5;
    const k = r / Math.hypot(x1-x, y1-y);
    return `<g data-ring="${id}"><path d="M${x+k*(x1-x)} ${y+k*(y1-y)}L${x1} ${y1}"/><circle cx="${x}" cy="${y}" r="${r}"/></g>`;
  }).join('');
  return `<svg aria-hidden="true" viewBox="0 0 ${d.w} ${d.h}">${lines}</svg>` +
    ids.map(id => `<button class="plate-mark" data-mark="${id}" aria-pressed="false" style="${position(...labels[id], d)}">${id}</button>`).join('');
}

export function woodland(p) {
  const area = p.woods, w = words[lang()], d = plates[area];
  const parcel = d.private ? `<svg aria-hidden="true" viewBox="0 0 ${d.w} ${d.h}"><defs><pattern id="eramaa" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="2.5" height="7" fill="#b92617" opacity=".55"/></pattern></defs><polygon points="${d.private.join(' ')}" fill="url(#eramaa)" stroke="#a51f10" stroke-width="1"/></svg>` : '';
  return `<section class="plate" data-area="${area}" aria-label="${w.map}">
    ${buttons(w.layer,w.layers,'layer')}
    <div class="plate-image" style="aspect-ratio:${d.w}/${d.h}">
      <img src="${photo(area,0)}" alt="${alt(area,0,w)}">
      ${parcel}<span class="stop-symbol" style="${position(p.e-d.west,d.north-p.n,d)}"></span>
      <div class="plate-points">${markers(d,0)}</div>
      <b class="plate-north">↑ ${w.north}</b>
      <span class="plate-scale" style="width:${5000/d.w}%">50 ${w.unit}</span>
    </div>
    ${buttons(w.features, [...w.sets[area],w.off], 'labels')}
    <div class="plate-read" aria-live="polite">${w.mark}</div>
    <div class="plate-key"><span class="stop-symbol"></span>${w.key}${d.private ? `<i class="bars"></i>${w.private}` : ''}</div>
    <p>${w.note[area]}</p><small>${w.credit} © Maa- ja Ruumiamet</small>
    <a class="map" href="${RESEARCH}" target="_blank" rel="noopener">${w.archive} ↗</a>
  </section>`;
}

export function selectPlate(button) {
  const el = button.closest('.plate'), area = el.dataset.area, w = words[lang()], d = plates[area];
  const readout = el.querySelector('.plate-read');
  for (const other of button.parentElement.querySelectorAll('button')) other.setAttribute('aria-pressed', String(other === button));
  if (button.hasAttribute('data-layer')) {
    const img = el.querySelector('img'), i = +button.dataset.layer;
    img.src = photo(area,i);
    img.alt = alt(area,i,w);
  } else if (button.hasAttribute('data-labels')) {
    const group = +button.dataset.labels;
    el.querySelector('.plate-points').innerHTML = markers(d,group);
    readout.hidden = group === 2;
    readout.textContent = w.mark;
  } else {
    const id = button.dataset.mark;
    const [length,width,depth] = d.marks[id].slice(2).map(v => v.toFixed(1).replace('.', lang() === 'ru' ? ',' : '.'));
    for (const g of el.querySelectorAll('[data-ring]')) g.classList.toggle('picked', g.dataset.ring === id);
    const dep = lang() === 'ru' ? `${w.deep} ${depth} ${w.unit}` : `${depth} ${w.unit} ${w.deep}`;
    readout.innerHTML = `<b>${id} · ${length} × ${width} ${w.unit} · ${dep}</b><small>${w.details}${id==='G' ? ' · '+w.private : ''}</small>`;
    readout.scrollIntoView({block:'nearest'});
  }
}
