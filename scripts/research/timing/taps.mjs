/** Measure timing tolerance independently of the player's dive policy.
 * Provide charts exported by the full production --recording --chart path.
 * The output deliberately contains neither recording names nor raw audio. */
import { strict as assert } from 'node:assert'
import { readFileSync as file } from 'node:fs'
import { rhythm, scenePulse } from '../../../src/analysis.ts'
import { Course } from '../../../src/course.ts'
import { boostGrade } from '../../../src/physics.ts'

const inputs=process.argv.slice(2)
assert.ok(inputs.length,'Provide at least one production chart.')
const step=.002
const groups=['fast','other','return','transition','free']
const blank=()=>Object.fromEntries(groups.map(k=>[k,{
  samples:0,formerWindow:0,perfect:0,great:0,good:0,offbeat:0,flow:0
}]))
const totals=blank()
const songs=inputs.map(path=>{
  const c=JSON.parse(file(path))
  assert.ok(c.tracking.neural&&c.timing.length&&c.beatWeight.length)
  const course=new Course(c),stats=blank()
  let previous,edges=0,maxChange=0,maxReduced=0,recharges=0
  for(let i=0;i*step<c.duration;i++){
    const t=i*step,b=rhythm(c,t)
    const group=b.mode!=='beat'?b.mode:b.lock<.99999?'return':b.period<=60/123?'fast':'other'
    const s=stats[group],grade=boostGrade(b)
    s.samples++
    // Compare the published 2.0 tolerance *on the same clock*. An
    // earlier version of the tracker could also produce another grid.
    s.formerWindow+=Number(b.distance<=Math.min(.145,b.period*.298))
    s[grade]++
    if(b.mode!=='beat')assert.equal(grade,'flow')
    if(previous&&previous.mode!==b.mode){
      edges++
      maxChange=Math.max(maxChange,Math.abs(scenePulse(b)-scenePulse(previous)))
      maxReduced=Math.max(maxReduced,Math.abs(scenePulse(b,true)-scenePulse(previous,true)))
    }
    if(i%25===0||previous&&previous.mode!==b.mode){
      const charge=course.chargeFrom(t,b.nearest)
      assert.ok(Number.isFinite(charge.time)&&charge.time>t)
      if(b.mode!=='beat'){
        assert.equal(charge.blend,0)
        assert.equal(charge.time,t+course.timeline(t).span)
      }
      recharges++
    }
    previous=b
  }
  for(const name of groups)for(const k of Object.keys(stats[name]))totals[name][k]+=stats[name][k]
  return {seconds:c.duration,stats,edges,maxChange,maxReduced,recharges}
})
console.log(JSON.stringify({step,method:'Charged press. The 2.0 tolerance and 2.1 grades use the same final clock. Fast means at least 123 BPM at full lock. Return includes either direction of a partial lock inside Beat. Inspect the response on both sides of each mode edge. Sample charge deadlines every 50 ms and at edges.',songs,totals},null,2))
