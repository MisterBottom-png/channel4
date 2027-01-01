// Generate a GitHub-readable edition from the same material as the phone app.
// Use --check to catch an outdated edition in the working tree.
import fs from 'node:fs';
import {EVENTS} from '../public/js/chronicle.js';
import {PL} from '../public/js/places.js';
import {STORY} from '../public/js/stories.js';
import {EXHIBITS,OCTOBER} from '../public/js/exhibits.js';
import {SOURCES,REPORTS,SHEET_SOURCES} from '../public/js/war-sources.js';

const url = 'https://treasure.vitautas.eu/';
const dest = new URL('../research/',import.meta.url);
const md = s=>s.replaceAll('[','\\[').replaceAll(']','\\]').replaceAll('|','\\|');
const link = (a,b)=>`[${md(a)}](${b})`;
const kind = {
  record:['Documented','В источниках'],inference:['Interpretation','Версия'],
  witness:['Recollection','Воспоминание'],disputed:['Conflicting accounts','Расхождения в источниках'],
  open:['Unresolved','Открытый вопрос']
};
const en = PL.map(p=>[p.id,p.name]), ru = PL.map(p=>[p.id,STORY[p.id].ru.name]);
const names = [Object.fromEntries(en),Object.fromEntries(ru)];
function write(file,rows) {
  const target = new URL(file,dest), text = rows.join('\n').trimEnd()+'\n';
  if (!process.argv.includes('--check')) fs.writeFileSync(target,text);
  else if (fs.readFileSync(target,'utf8')!==text) throw new Error('Refresh '+file+' with node tools/research_index.mjs');
}
for (const [i,lang] of ['en','ru'].entries()) {
  const pick = (a,b)=>i ? b : a;
  const go = (text,hash)=>link(text,url+'?lang='+lang+'#'+hash);
  const study = [
    pick('# Wartime Kunda, 1940–1945','# Кунда в годы войны, 1940–1945'),
    '',pick('[Русская версия](russian.md)','[English edition](README.md)')+' · '+go(pick('Open the archive','Открыть архив'),'archive')+' · '+go(pick('Walking map','Карта прогулок'),'all'),
    '',pick('Each entry links to the map and its sources. Records without a reliable location stay in the timeline. The last section covers undated woodland features and later surveys.',
       'Каждая запись содержит ссылки на карту и источники. Если место неизвестно, запись остаётся в хронике. В конце собраны исследования лесных объектов без установленной датировки.'),
    '',pick('[Locations and uncertainty](stops.md) · [Wartime map alignment](sheets.md) · [Historic photographs and illustrations](pictures.md)',
      '[Привязка мест](stops.md) · [Совмещение карт](sheets.md) · [Фотографии и иллюстрации](pictures.md)'),
    '',pick('For the source files and reproducible calculations see the [research library](#research-library). The earliest images of the Ojaküla pits remain unresolved. The July 1941 and June 1944 flight plots provide catalogue leads. They cannot establish a construction date.',
      'Исходные материалы и расчёты собраны в разделе [Архив и отчёты](#архив-и-отчёты). Снимки ям в Оякюла военного времени пока не найдены. По схемам полётов июля 1941 и июня 1944 года можно искать кадры. Определить по ним время появления ям нельзя.')
  ];
  let group = -1;
  for (const e of EVENTS) {
    const y = e.id==='port-damage' ? 1944 : e.years[0], row=e[lang];
    if (y!==group) {
      study.push('','## '+(y || pick('Undated earthworks and later surveys','Земляные сооружения без датировки и поздние съёмки')));
      group=y;
    }
    study.push('','### '+go(row.title,'archive/'+e.id),'','**'+row.date+'** · '+kind[e.kind][i],'',row.lead,'',row.note,'');
    if (e.image) {
      const x = EXHIBITS.find(x=>x.id===e.image);
      study.push(link([x.date,x[lang]].filter(Boolean).join(' · '),'../public/'+x.src)+' · '+link(pick('Credit','Источник'),'pictures.md#'+e.image),'');
    }
    if (e.id==='survey-1944') study.push(go(pick('All 20 photographs','Все 20 фотографий'),'photos/1944'),'');
    if (e.places.length) study.push('**'+pick('Related walks','Связанные прогулки')+'** · '+e.places.map(id=>go(names[i][id],id)).join(' · '),'');
    study.push('**'+pick('Sources','Источники')+'**','',...e.sources.map(k=>'- '+link(SOURCES[k][i],SOURCES[k][2])));
  }
  study.push('',pick('## Research library','## Архив и отчёты'),'',...Object.values({...REPORTS,...SHEET_SOURCES}).map(v=>'- '+link(v[i],v[2])));
  write(pick('README.md','russian.md'),study);
}
const rows = ['# Kunda photographs and illustrations','',
  link('Open the gallery',url+'#photos')+' · [Museum records and original file checksums](museum.csv) · [Map scans](sheets.md)','',
  'The captions date the images themselves. A picture beside a later event may show the same building before the war. The museum views were converted to WebP for offline use. The originals are held by the museums credited below.','',
  '## October 1944 · Estonian National Archives','',
  'The 20 individual photographs in this survey are hosted by Rahvusarhiiv. Follow a reference to see its photograph. The archive text appears alongside the English and Russian descriptions.','',
  '| Reference | Estonian title | English | Русский |','| --- | --- | --- | --- |',
  ...OCTOBER.map(x=>`| ${link(x.ref,x.url)} | ${x.et} | ${x.en} | ${x.ru} |`),
  '','## Offline collection','',
  'NARA is the US National Archives and Records Administration. The research figures combine scans with annotations and measurements. See the [credits](https://github.com/MisterBottom-png/channel4/blob/claude/funny-mayer-ndx5lw/kunda-lost-buildings/research/woodland/investigation/rights/README.md) for the underlying material.'];
for (const x of EXHIBITS) {
  rows.push('','### '+x.id,'',link([x.date,x.en,x.ru].filter(Boolean).join(' · '),'../public/'+x.src),'');
  if (x.photo) {
    const [original,ref,holder,author,catalogue] = x.photo;
    rows.push([original,author,holder,link(ref,catalogue),'[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)'].filter(Boolean).join(' · '));
  } else rows.push(x.credit+(x.finland ? ' · National Land Survey of Finland, 2008, 2011, 2013, 2016, cropped and gridded · [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)' : '')+' · '+link('Source',x.url));
}
write('pictures.md',rows);
