/** Per-song and per-error view of the blind run. Descriptive, after the freeze.
 * usage: songs.mjs BLINDDIR OUT.json SUBCLASS_ANNOTATION_DIR */
import {readFileSync as file,writeFileSync as save,readdirSync as ls} from 'node:fs'
import {pair} from '../metrics.mjs'
const [dir,out,labels]=process.argv.slice(2),rows=ls(dir).filter(f=>/^blind-\d+\.json$/.test(f)).flatMap(f=>JSON.parse(file(dir+'/'+f,'utf8')).rows)
const f=c=>c[1]+c[2]?+(200*c[0]/(c[1]+c[2])).toFixed(2):null,add=(a,b)=>a.map((v,i)=>v+b[i]),names=['kick','snare','cymbal']
const table=rows.filter(r=>r.set==='mdb').sort((a,b)=>a.clip<b.clip?-1:1).map(r=>({song:r.clip.replace('MusicDelta_',''),events:r.truth.flat().length,...Object.fromEntries(['t6','loose','t7'].map(a=>{
 const c=[0,1,2].map(k=>[pair(r.truth[k],r.est[a][k],.05).matches.length,r.est[a][k].length,r.truth[k].length]);return [a,{f1:f(c.reduce(add)),classes:c.map(f),counts:c}]}))}))
// What a wrong T7 call sits on: another drum class within 50 ms, or nothing.
const wrong=[0,1,2].map(()=>({otherClass:0,sameClassRepeat:0,nothing:0})),missed=[0,1,2].map(()=>({calledOther:0,silent:0}))
for(const r of rows.filter(r=>r.set==='mdb'))for(const k of [0,1,2]){
 const m=pair(r.truth[k],r.est.t7[k],.05).matches,used=new Set(m.map(q=>q.j)),got=new Set(m.map(q=>q.i)),near=(x,t)=>x.some(v=>Math.abs(v-t)<=.05),rest=[0,1,2].filter(q=>q!==k)
 r.est.t7[k].forEach((t,j)=>{if(!used.has(j))wrong[k][near(r.truth[k],t)?'sameClassRepeat':rest.some(q=>near(r.truth[q],t))?'otherClass':'nothing']++})
 r.truth[k].forEach((t,i)=>{if(!got.has(i))missed[k][rest.some(q=>near(r.est.t7[q],t))?'calledOther':'silent']++})
}
// Where false calls land in the full MDB annotation, including labels the score ignores.
const places=Object.fromEntries(['t6','t7'].map(a=>{const o=names.map(()=>({falseCalls:0,otherScoredDrum:0,tom:0,sideStick:0,tambourine:0,nothingAnnotated:0}))
 for(const r of rows.filter(r=>r.set==='mdb')){const sub=file(`${labels}/${r.clip}_subclass.txt`,'utf8').trim().split('\n').map(x=>x.trim().split(/\s+/)),at=c=>sub.filter(e=>c.includes(e[1])).map(e=>+e[0]),near=(x,t)=>x.some(v=>Math.abs(v-t)<=.05)
  const tom=at(['HIT','MHT','HFT','LFT']),stick=at(['SST']),tamb=at(['TMB'])
  for(const k of [0,1,2]){const used=new Set(pair(r.truth[k],r.est[a][k],.05).matches.map(m=>m.j));r.est[a][k].forEach((t,j)=>{if(used.has(j))return;o[k].falseCalls++
   o[k][[0,1,2].some(q=>q!==k&&near(r.truth[q],t))?'otherScoredDrum':near(tom,t)?'tom':near(stick,t)?'sideStick':near(tamb,t)?'tambourine':'nothingAnnotated']++})}}
 return [a,Object.fromEntries(names.map((n,k)=>[n,o[k]]))]}))
const name=x=>Object.fromEntries(names.map((n,k)=>[n,x[k]]))
save(out,JSON.stringify({songs:table,falseCalls:name(wrong),misses:name(missed),falseCallPlaces:places},null,1)+'\n')
for(const q of table)console.log(q.song.padEnd(13),String(q.events).padStart(5),'T6',q.t6.f1,'loose',q.loose.f1,'T7',q.t7.f1,q.t7.classes.join('/'))
console.log('T7 better than T6 on',table.filter(q=>q.t7.f1>q.t6.f1).length,'of',table.length,'\nfalse',name(wrong),'\nmissed',name(missed))
