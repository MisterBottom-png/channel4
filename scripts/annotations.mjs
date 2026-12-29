/** Optional independent references. Call after the offline browser is closed.
 * No assumed meter, automatically fitted offset, inferred labels, or bar
 * phase voting. Time is in seconds from the first decoded sample. */
import { strict as assert } from 'node:assert'
import { pair,summary } from './score.mjs'

export function evaluateAnnotations(song,ref) {
  const {duration,audioSha256}=song
  if(ref.audioSha256)assert.equal(ref.audioSha256,audioSha256,'Different recording or transfer')
  assert.ok(ref&&typeof ref==='object','Expected a JSON object')
  const start=ref.start??0, end=ref.end??duration
  assert.ok(Number.isFinite(start)&&Number.isFinite(end)&&start>=0&&start<end&&end<=duration+.001,'Invalid evaluation interval')
  const measured=xs=>xs.filter(t=>t>=start&&t<end)
  const report={audioSha256,duration,start,end}
  function match(name,key,estimates,tolerance){
    if(!(key in ref))return
    const list=ref[key]
    assert.ok(Array.isArray(list)&&list.every((v,i)=>Number.isFinite(v)&&v>=0&&v<=duration+.001&&(!i||list[i-1]<v)),
      'Expected increasing seconds in the recording for '+key)
    const result=pair(measured(list),measured(estimates),tolerance)
    report[name]={tolerance,...summary(result)}
  }
  match('beats','beats',song.beats,.07)
  match('downbeats','downbeats',song.downbeats,.07)
  match('sections','sections',song.sections.slice(1),.5)
  match('broadSections','sections',song.sections.slice(1),3)
  match('phrases','phrases',song.phrases.slice(1),.5)
  match('detectedEvents','events',song.cues.map(x=>x.time),.25)
  match('crests','events',song.crests.slice(1),.15)
  match('rider','events',song.passes.slice(1),.15)
  match('launches','launches',song.triggers,.15)
  if(ref.meter){
    const periods=typeof ref.meter==='string'?[{start,end,meter:ref.meter}]:ref.meter
    assert.ok(Array.isArray(periods)&&periods.length)
    let known=0,correct=0,last=0
    for(const period of periods) {
      const {start:a,end:b,meter:m}=period
      assert.ok(Number.isFinite(a)&&Number.isFinite(b)&&a>=last&&b>a&&b<=duration+.001&&/^[1-9][0-9]*\/[1-9][0-9]*$/.test(m),'Invalid meter interval')
      last=b
      known+=Math.max(0,Math.min(end,b)-Math.max(start,a))
      for(const [x,y,actual] of song.bars)if(actual===m)correct+=Math.max(0,Math.min(end,b,y)-Math.max(start,a,x))
    }
    assert.ok(known>0,'No meter intervals in range')
    report.meter={correct,known,coverage:correct/known,dominant:song.meter}
  }
  assert.ok(Object.keys(report).length>4,'No evaluation annotations')
  const inputs=measured(song.controls.presses).length
  report.play={inputs,divesPerMinute:inputs*60/(end-start),
    fullSongContacts:song.play.apex,smoothing:song.smoothing,fallback:song.fallback}
  return report
}
