/** Run npm run benchmark -- --report from game/. Requires Chromium.
 * Each song follows the same Web Audio decode, worker and game code as the
 * local music picker. Only after the run is complete are references opened. */
import { seal } from './research/listening/inputs.mjs'
import { bundle } from './benchmark-bundle.mjs'
import { basename,extname,join } from 'node:path'
import { chromium } from 'playwright'
import { existsSync, readFileSync, readdirSync, writeFileSync,renameSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { strict as assert } from 'node:assert'
import { scores, summary, combine } from './score.mjs'

const argv=process.argv.slice(2)
const clocks={'afterglow':128,'iron-tide':168,'neon-current':124,'paper-skies':96,'void-signal':138,'wild-horizon':110}
const sets=['assets','tests/fixtures','tests/recordings','tests/holdout']
const baseline=argv.includes('--baseline')
const quick=argv.includes('--quick')
if(quick&&baseline)throw Error('Use --quick with the current release only.')
const recording=argv.includes('--recording')?argv[argv.indexOf('--recording')+1]:null
const corpus=argv.includes('--corpus')?argv[argv.indexOf('--corpus')+1]:null
const save=argv.includes('--save')?argv[argv.indexOf('--save')+1]:null
const chartPath=argv.includes('--chart')?argv[argv.indexOf('--chart')+1]:null
if(chartPath&&!recording)throw Error('Use --chart with a single --recording.')
if(corpus&&(!save||recording))throw Error('Use --corpus with --save and no --recording.')
const evidence=argv.includes('--evidence')?argv[argv.indexOf('--evidence')+1]:null
if(evidence&&(!recording||baseline||quick))throw Error('Use --evidence only with --recording on the current hybrid')
const inputs=recording?[recording]:corpus?readdirSync(corpus).filter(s=>/\.(?:mp3|wav|flac|ogg|m4a)$/i.test(s)).sort()
  .map(s=>join(corpus,s)):sets.flatMap(dir=>readdirSync(dir).filter(x=>x.endsWith('.mp3')).sort().map(x=>dir+'/'+x))
assert.ok(inputs.length,'No recordings in the collection')
assert.equal(inputs.length,new Set(inputs.map(s=>basename(s,extname(s)))).size,'Use distinct file stems')
const hash=file=>createHash('sha256').update(readFileSync(file)).digest('hex')
const lines=path=>readFileSync(path,'utf8').trim().split('\n').map(l=>l.trim().split(/\s+/))
const pipeline=baseline?Object.fromEntries(lines('tests/pipeline.sha256').map(([sum,file])=>[file,sum])):
  Object.fromEntries([...readdirSync('src').filter(x=>x.endsWith('.ts')).map(x=>'src/'+x),
    ...readdirSync('src/music').filter(x=>x.endsWith('.ts')||x.endsWith('.json')).map(x=>'src/music/'+x),
    ...readdirSync('engine').filter(x=>/\.(?:bin|wasm|json)$/.test(x)).map(x=>'engine/'+x)].map(file=>[file,hash(file)]))
const changed=lines('tests/pipeline.sha256').filter(([sum,file])=>pipeline[file]!==sum).map(([,file])=>file)
if(changed.length)console.log('Changed since original holdout freeze:',changed)
const data={version:4,baseline,quick,pipeline,changed,tracks:{},
  harness:hash('scripts/benchmark-entry.ts')}
if(evidence)data.ablation={logits:hash(evidence),filename:basename(evidence)}
const cadence=argv.includes('--cadence')
if(cadence&&(baseline||quick||evidence))throw Error('Run --cadence with the normal production path.')
if(cadence)data.cadence=hash('scripts/research/cadence.ts')
// Optionally preserve a blinded, private prediction snapshot before
// opening any labels. This also replays the board on 3.3 and 3.4.
const inspected=argv.includes('--inspect-ride')
if(inspected&&(evidence||baseline||!save||existsSync(save+'.predictions')))throw Error('Use --inspect-ride with a fresh --save on the checkout to be measured')
const {overlay,observer}=inspected?await import('./research/listening/bench-overlay.mjs'):{}
if(inspected)data.observer=observer
const code=inspected?await overlay(cadence):await bundle(baseline,!!evidence,cadence?'scripts/research/cadence.ts':undefined)
const executablePath=process.env.CHROMIUM_PATH||(existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined)
const browser=await chromium.launch({executablePath,args:['--disable-dev-shm-usage']})
data.browser=browser.version()
try {
  if(corpus&&argv.includes('--resume')&&existsSync(save)){
    const saved=JSON.parse(readFileSync(save,'utf8')).data
    for(const key of ['quick','baseline','browser','version','pipeline','cadence','harness','observer'])assert.deepEqual(saved[key],data[key])
    for(const path of inputs){
      const name=basename(path,extname(path))
      if(saved.tracks[name]?.audioSha256===hash(path))data.tracks[name]=saved.tracks[name]
    }
  }
  const page=await browser.newPage()
  const errors=[]
  let workers=0
  page.on('worker',()=>workers++)
  page.on('pageerror',e=>errors.push(String(e)))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
  await page.context().setOffline(true)
  await page.setContent('<!DOCTYPE html><html><body><input type="file"></body></html>')
  if(evidence){
    await page.evaluate(()=>document.body.insertAdjacentHTML('beforeend','<input id="posterior" type="file">'))
    await page.setInputFiles('#posterior',evidence)
  }
  await page.addScriptTag({type:'module',content:code})
  await page.waitForFunction(()=>typeof window.runFile==='function',undefined,{timeout:15000})
  let used=0
  for(const path of inputs){
    const name=basename(path,extname(path))
    if(Object.hasOwn(data.tracks,name))continue
    await page.setInputFiles('input:first-of-type',path)
    const r=await page.evaluate(([skip,chart])=>window.runFile(skip,chart),[quick,!!chartPath])
    if(chartPath){
      const csv=await page.evaluate(()=>JSON.stringify(window.measuredChart,(_,v)=>
        v instanceof Float32Array?Array.from(v,x=>+x.toFixed(5)):v))
      writeFileSync(chartPath,csv)
    }
    assert.ok(workers>used,'Expected production worker')
    if(evidence)assert.equal(await page.evaluate(()=>window.loadedEvidence),true,'Missing ablation')
    r.workerCount=workers-used
    used=workers
    if(quick)assert.ok(!r.tracking?.neural,'Quick scan ran neural worker for '+name)
    if(!quick&&!baseline&&!argv.includes('--allow-fallback')&&r.duration>=2.8)assert.ok(r.tracking?.neural,'Neural worker failed on '+name)
    assert.deepEqual(errors,[])
    if(!recording&&!corpus&&name in clocks)assert.ok(Math.abs(r.bpm-clocks[name])<1.6,name+' measured '+r.bpm)
    assert.ok(r.phrases.length>=1&&r.beats.length>1)
    Object.defineProperty(data.tracks,name,{enumerable:true,value:{...r,audioSha256:hash(path),path:recording||corpus?basename(path):path}})
    if(corpus){
      writeFileSync(save+'.partial',JSON.stringify({data}))
      renameSync(save+'.partial',save)
    }
    console.log(name,r.bpm,r.meter,r.phrases.length+' phrases',r.play.apex,'plan',r.smoothing,Math.round(r.ms)+'ms')
    if(argv.includes('--verbose'))console.log('  Boundaries',r.sections.map(t=>t.toFixed(2)).join(' '),'lifts',r.launches.map(t=>t.toFixed(2)).join(' '))
  }
} finally {await browser.close()}

if(inspected)seal(save+'.predictions',data)
if(corpus)process.exit(0)
if(recording){
  let audit
  if(argv.includes('--labels')){
    const { evaluateAnnotations }=await import('./annotations.mjs')
    const file=argv[argv.indexOf('--labels')+1]
    audit=evaluateAnnotations(Object.values(data.tracks)[0],JSON.parse(readFileSync(file,'utf8')))
    console.log(JSON.stringify(audit,null,2))
  }
  if(argv.includes('--save'))writeFileSync(argv[argv.indexOf('--save')+1],JSON.stringify({data,audit}))
  process.exit(0)
}
const labelled=[]
for(const group of ['reference','holdout'])for(const [stamp,file] of lines('tests/'+group+'.sha256')){
  assert.equal(hash(file),stamp,'Frozen reference changed')
  const ref=JSON.parse(readFileSync(file,'utf8'))
  const key=ref.filename.replace('.mp3','')
  const track=data.tracks[key]
  assert.equal(hash(track.path),ref.audioSha256,'Reference audio changed')
  const metrics=scores(track,ref)
  labelled.push({key,metrics,ref,group})
}
const columns=['beats','downbeats','rawBeat','rawBar','sections','sectionLoose','cue','type','typeLoose','crest','passage','rideClock','lift','clock']
function aggregate(items){
  const result={}
  for(const key of columns){
    const merged=combine(items.map(l=>l.metrics[key]))
    result[key]=summary(merged)
  }
  const seconds=items.reduce((s,l)=>s+l.metrics.seconds,0)
  const total=items.reduce((s,l)=>s+l.metrics.pulseEnd,0)
  result.meter={seconds,total,ratio:seconds/total,correct:items.filter(l=>l.metrics.meter).length,count:items.length}
  return result
}
const overall=aggregate(labelled)
const groups=Object.fromEntries(['reference','holdout'].map(g=>[g,aggregate(labelled.filter(l=>l.group===g))]))
const table={}
for(const {key,metrics,ref} of labelled){
  table[key]={truth:ref.meter,observed:data.tracks[key].meter,
    meter:100*metrics.seconds/metrics.pulseEnd}
  for(const field of columns.filter(c=>!c.startsWith('raw'))){
    const s=summary(metrics[field])
    table[key][field]=+(100*(['crest','passage','lift'].includes(field)?s.recall:s.f1)).toFixed(1)
  }
}
console.table(table)
for(const g in groups){console.log(g);console.table(groups[g])}
const saved={data,overall,labelled,groups}
if(argv.includes('--report')){
  const { writeReport }=await import('./verification.mjs')
  writeReport(saved)
}
if(argv.includes('--save'))writeFileSync(argv[argv.indexOf('--save')+1],JSON.stringify(saved))
