import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {EVENTS,EVENT} from '../public/js/chronicle.js';
import {SOURCES,SHEET_SOURCES} from '../public/js/war-sources.js';
import {PL,QUIET} from '../public/js/places.js';
import {WAR_PLACES} from '../public/js/war-stops.js';
import {EXHIBIT,EXHIBITS,OCTOBER} from '../public/js/exhibits.js';
import {SHEETS} from '../public/js/sheets.js';
import {sheetYears} from '../public/js/edition.js';
import {filtered} from '../public/js/archive.js';
import {setLang} from '../public/js/text.js';

const pub = path=>new URL('../public/'+path,import.meta.url);
const file = path=>fs.readFileSync(pub(path));
const numbers = row=>Object.values(row).join(' ').match(/\d{2,}/g)?.sort() || [];
const ids = result=>result.map(e=>e.id);
const places = new Set(ids(PL));
test('the bilingual timeline uses known places, sources and evidence labels',()=>{
  assert.equal(places.size,38);
  assert.equal(places.size,PL.length);
  assert.equal(EVENTS.length,69);
  assert.equal(EVENTS.length,Object.keys(EVENT).length);
  for (const e of EVENTS) {
    assert.match(e.id,/^[a-z0-9-]+$/);
    for (const text of [e.en,e.ru]) {
      for (const prop of ['date','title','lead','note']) assert.ok(text[prop],e.id+' '+prop);
      assert.doesNotMatch(JSON.stringify(text),/<[a-z]+>|undefined/i);
    }
    assert.match(e.ru.title,/[а-яё]/i,e.id);
    assert.deepEqual(numbers(e.en),numbers(e.ru),e.id);
    assert.ok(['open','witness','disputed','record','inference'].includes(e.kind),e.id);
    assert.ok(e.tags.length && e.tags.every(t=>['front','town','works','coast','woods','memory'].includes(t)),e.id);
    assert.ok(e.years.length && e.years.every(y=>[0,1940,1941,1942,1943,1944,1945].includes(y)),e.id);
    assert.ok(e.sources.length && e.sources.every(k=>Object.hasOwn(SOURCES,k)),e.id);
    assert.ok(e.places.every(id=>places.has(id)),e.id);
    assert.ok(!e.image || EXHIBIT[e.image],e.id);
  }
  for (const place of places) assert.ok(filtered({place}).length,place);
  assert.deepEqual(ids(EVENTS.filter(e=>!e.places.length)),['reburial','foundations','piterna','remember']);
  for (const [en,ru,url] of Object.values(SOURCES)) {
    assert.ok(en && ru); assert.match(ru,/[а-яё]/i);
    assert.equal(new URL(url).protocol,'https:');
    assert.doesNotMatch(url,/undefined|&amp;|\s/);
  }
});
test('archive search and year filters work in either language',()=>{
  for (const l of ['ru','en']) {
    setLang(l);
    assert.deepEqual(ids(filtered({q:'blucher'})),ids(filtered({q:'Blücher'})));
    for (const q of ['Blücher','Блюхер']) assert.ok(ids(filtered({q})).includes('blucher'));
    assert.ok(ids(filtered({q:'EFA.217.0.175111'})).includes('survey-1944'));
    assert.ok(ids(filtered({q:'GX 4129'})).includes('june-flight'));
    assert.ok(ids(filtered({q:'Ojakula'})).includes('pits'));
    assert.ok(ids(filtered({topic:'memory',place:'manor-mill',y:1941})).includes('taarde'));
    assert.equal(filtered({y:0}).length,9);
    // The Poland–Lithuania comparison only used the southern group.
    assert.equal(filtered({place:'ojakyla-camp',y:0}).length,8);
    assert.ok(ids(filtered({place:'ojakyla-south',y:0})).includes('baltic'));
    assert.equal(filtered({q:'azqdx3379'}).length,0);
    assert.deepEqual(ids(filtered({topic:'front',y:1941,evidence:'inference',q:'254'})),['west-bridge']);
  }
});
test('flight candidates and undated studies stay distinct from dated operations',()=>{
  for (const k of ['june-flight','july-flights']) {
    assert.equal(EVENT[k].kind,'open'); assert.equal(EVENT[k].image,'flight');
  }
  assert.equal(EVENT.pits.kind,'open');
  for (const e of filtered({y:0})) {
    assert.deepEqual(e.years,[0]);
    assert.ok(e.tags.includes('woods'));
  }
  assert.deepEqual(EVENT['west-bridge'].years,[1941]);
  assert.ok(EVENT['west-bridge'].places.includes('toolse-crossing'));
  assert.ok(!EVENT['west-bridge'].places.includes('works-bridge'));
  assert.ok(EVENT['works-bridge'].places.includes('works-bridge'));
  assert.equal(EVENT['manor-fire'].kind,'disputed');
  assert.equal(WAR_PLACES.length,16);
  assert.ok(WAR_PLACES.every(p=>p.viewpoint));
  for (const id of ['memorial','manor-mill','cement-plant-camp','vanamoisa-camp','kunda-post']) assert.ok(QUIET.has(id));
});
test('all 22 illustrations have local files, a record and a credit',()=>{
  assert.equal(EXHIBITS.length,22);
  assert.equal(EXHIBITS.filter(x=>x.photo).length,11);
  for (const x of EXHIBITS) {
    assert.ok(x.en && x.ru);
    assert.ok(EVENTS.some(e=>e.image===x.id),x.id);
    assert.equal(file(x.src).toString('ascii',8,12),'WEBP');
    if (x.photo) {
      const [original,ref,holder,,url] = x.photo;
      assert.ok(original && ref && holder && url.includes('www.muis.ee/museaalview/'));
    } else assert.ok(x.url.startsWith('https://') && x.credit);
  }
  assert.equal(fs.readdirSync(pub('img/archive')).length,EXHIBITS.length);
});
test('each October 1944 photograph has its own original caption and archive viewer',()=>{
  assert.equal(OCTOBER.length,20);
  assert.equal(new Set(OCTOBER.map(x=>x.url)).size,20);
  for (const [i,x] of OCTOBER.entries()) {
    assert.ok(x.en && x.ru && x.et);
    assert.equal(x.ref,'EFA.217.0.'+(175092+i));
    assert.equal(new URL(x.url).searchParams.get('id'),String(232779+i));
  }
  for (const k of ['boiler','office','hydro','bridge']) assert.ok(OCTOBER.some(x=>x.url===SOURCES[k][2] && SOURCES[k][0].includes(x.ref)));
});
test('the four cropped sheets have independent transforms and known map references',()=>{
  const yearsAt = id=>{
    const p = PL.find(x=>x.id===id);
    return sheetYears([p.e-626000,6607000-p.n]);
  };
  assert.deepEqual(yearsAt('workers-house'),[1942,1944]);
  assert.deepEqual(yearsAt('ojakyla-camp'),[1944]);
  assert.deepEqual(yearsAt('ojakyla-south'),[1944]);
  assert.deepEqual(yearsAt('kunda-manor'),[1942]);
  assert.deepEqual(yearsAt('haljala'),[]);
  assert.deepEqual(SHEETS.map(s=>s.year).sort(),[1942,1944,1944,1944]);
  for (const s of SHEETS) {
    assert.ok(SHEET_SOURCES[s.slug]);
    const [a,b,c,d,e,f] = s.matrix;
    assert.ok(a*d-b*c>0 && s.clip.length===4);
    assert.equal(file(s.image).toString('ascii',8,12),'WEBP');
    const points = s.clip.map(([x,y])=>[a*x+c*y+e,b*x+d*y+f]);
    assert.ok(points.every(([x,y])=>x>=0 && y>=0 && x<35000 && y<25000));
    const corner = s.slug==='ostland' ? null : points.find(([x,y])=>Math.hypot(x-15400,y-8220)<450);
    if (s.year===1944) assert.ok(corner,s.slug+' junction');
  }
});
