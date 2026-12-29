/** Compare two browser bench runs of the same, verified public domain
 * transfer. No annotations are available to the decoder or game. */
import { readdirSync,readFileSync as file,writeFileSync,existsSync } from 'node:fs'
import { join } from 'node:path'
import { strict as assert } from 'node:assert'
import { pair,summary } from '../score.mjs'
import { playability } from '../statistics.mjs'
const [root,prior,now,dest,ablation]=process.argv.slice(2)
const read=p=>JSON.parse(file(p,'utf8'))
const original=read(prior).data,release=read(now).data
assert.equal(Object.keys(original.tracks).length,1)
const key=Object.keys(original.tracks)[0]
const extra=key==='st_louis_blues'
const expectedFold=extra?7:4
const rootPredictions=extra?'stlouis':'pd'
assert.ok(extra||key==='livery_stable_blues')
assert.ok(original.baseline&&!release.baseline&&!release.ablation&&!release.quick)
const before=original.tracks[key],after=release.tracks[key]
assert.equal(before.audioSha256,after.audioSha256)
assert.equal(before.duration,after.duration)
const calibration=read(join(root,'pd',key+'.timing.json'))
const rejected=read(join(root,'pd/dippermouth_blues.timing.json'))
// Timing and correlation are computed without readings of reference labels.
const verified=x=>x.agreement>.3&&x.medianMs<25
assert(verified(calibration))
assert(!verified(rejected))
// JAAH's pychord_tools CSV uses the start of each unpadded frame. The
// comparison STFT is centred. Confirm the displacement on isolated pulses,
// never by maximizing a score against any of the beat annotations.
const centre=read('reports/frame-centre.json')
assert.equal(centre.offsetSeconds,8192/44100)
assert.ok(centre.offsets.every(n=>n===8192))
const warp=t=>calibration.offset+(t-centre.offsetSeconds)*calibration.rate
const truth=read(join(root,'jaah/annotations',key+'.json'))
const dir=join(root,'human/jaah/annotations/beats')
const name=readdirSync(dir).find(x=>x.endsWith(key+'.beats'))
const split=file(join(root,'human/jaah/8-folds.split'),'utf8').trim().split('\n')
const holdout=+split.find(x=>x.startsWith(name.slice(0,-6)+'\t')).split('\t')[1]
assert.equal(holdout,expectedFold)
const revised=file(join(dir,name),'utf8').trim().split(/\r?\n/).map(x=>x.trim().split(/\s+/).map(Number))
const musical=truth.parts.flatMap(p=>p.beats)
const down=truth.parts.flatMap(p=>{
  const count=Number((p.metre||truth.metre).split('/')[0])
  if(!extra)assert.equal(p.beats.length%count,0)
  return p.beats.filter((_,i)=>!(i%count))
})
const active=x=>x.map(warp).filter(t=>t>=0&&t<before.duration)
const db=active(down),grid=active(musical)
const hand=active(revised.map(x=>x[0]))
const corrected=active(revised.filter(r=>r[1]===1).map(x=>x[0]))
const mainBeats=extra?hand:grid,mainBars=extra?corrected:db
if(extra){
  assert.equal(musical.length-grid.length,1)
  assert.equal(hand.length,209)
}
const phrases=truth.parts.slice(1).map(p=>warp(p.beats[0]))
assert.ok(grid.at(-1)<after.duration)
function estimate(row){
  const evaluate=(ref,pred,tol=.07)=>summary(pair(ref,pred,tol))
  const result={
    beats:evaluate(grid,row.beats),downbeats:evaluate(db,row.downbeats),
    correctedBeats:evaluate(hand,row.beats),
    correctedDownbeats:evaluate(corrected,row.downbeats)
  }
  if(row.meter)Object.assign(result,{meter:row.meter,correctMeter:row.meter===truth.metre})
  if(row.sections)Object.assign(result,{sections:evaluate(phrases,row.sections.slice(1),.5),broad:evaluate(phrases,row.sections.slice(1),3)})
  if(row.bars){
    const times=row.sections.slice(1)
    const span=mainBeats.at(-1)-mainBeats[0]
    const covered=row.bars.reduce((sum,[a,b,m])=>sum+(m===truth.metre?Math.max(0,Math.min(mainBeats.at(-1),b)-Math.max(mainBeats[0],a)):0),0)
    const {safeguards,results,byType,outliers}=playability({[key]:row})
    Object.assign(result,{
      motor:results.apex,safeguards,byType,
      outliers:outliers.filter(x=>x.lost||x.type!=='phrase'),
      completed:Object.values(results).filter(r=>r.completed===1).length,
      controllerCount:Object.keys(results).length,
      meter:row.meter,correctMeter:row.meter===truth.metre,coverage:covered/span,
      sections:evaluate(phrases,times,.5),broad:evaluate(phrases,times,3),
      phraseEdges:evaluate(phrases,row.phrases.slice(1),.5),
      actualCrossingToForm:evaluate(phrases,row.passes.slice(1),.15),
      actualCrossingToBar:evaluate(mainBars,row.passes.slice(1),.15),
      actualCrossingToBeat:evaluate(mainBeats,row.passes.slice(1),.07),
      crestClock:evaluate(row.crests.slice(1),row.passes.slice(1),.15),
      waves:row.crests.length,presses:row.controls.presses.length,
      gesturesPerMinute:60*row.controls.presses.length/row.duration,
      launches:row.launches.length,landingScore:row.play.apex,smoothed:row.smoothing,
      fallback:row.fallback,attempts:row.attempts,tracking:row.tracking||null,
    })
  }
  return result
}
const scores={previous:estimate(before),current:estimate(after)}
if(ablation){
  const where=read(ablation)
  const replacement=where.data.tracks[key]
  assert.equal(where.data.ablation.filename,key+'-fold'+holdout+'.logits')
  assert.equal(before.audioSha256,replacement.audioSha256)
  scores.withheldHybrid=estimate(replacement)
}
for(const model of ['fold'+holdout,'small0','final0','barpointer','allin1']){
  const filename=join(root,rootPredictions,'predictions',key+'-'+model+'.json')
  if(!existsSync(filename))continue
  const data=read(filename)
  assert(Math.abs(data.duration-before.duration)<.001)
  scores[model]=estimate(data)
}
const centreCheck={}
for(const [name,row] of Object.entries({previous:before,current:after})){
  const ablate=(ref,offset)=>summary(pair(ref.map(t=>t+offset),row.beats,.07))
  centreCheck[name]={withoutCentre:ablate(mainBeats,centre.offsetSeconds*calibration.rate),
    minusHop:ablate(mainBeats,-2048/44100),plusHop:ablate(mainBeats,2048/44100)}
}
const result={source:'Jazz Audio-Aligned Harmony, original beats, part starts and indicated meter. Second evaluation uses the CPJKU corrections.',
  primaryClock:extra?'CPJKU-corrected':'JAAH',
  counts:{original:musical.length,usable:grid.length,corrected:hand.length,originalDownbeats:db.length,correctedDownbeats:corrected.length,changes:phrases.length},
  pipeline:release.pipeline,recording:key,holdout,sha256:before.audioSha256,seconds:before.duration,meter:truth.metre,
  calibration,rejectedTransfer:rejected,centreSeconds:centre.offsetSeconds,intercept:warp(0),centreCheck,scores}
console.table(Object.fromEntries(Object.entries(scores).map(([m,t])=>[m,{beat:(extra?t.correctedBeats:t.beats).f1,down:(extra?t.correctedDownbeats:t.downbeats).f1,
  group:t.meter,section:t.sections?.f1,full:t.broad?.f1,contacts:t.landingScore}])))
if(dest)writeFileSync(dest,JSON.stringify(result,null,2)+'\n')
