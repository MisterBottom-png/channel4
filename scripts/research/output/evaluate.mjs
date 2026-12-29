/** Compare the browser-side crossings with markers at the separate FIFO
 * consumer. Unpaired runs are never shifted to force an alignment. */
import { readFileSync as file,writeFileSync as save } from 'node:fs'
import { strict as assert } from 'node:assert'
import { join } from 'node:path'
import { digest } from '../../benchmark-bundle.mjs'
import { quantile,offsets,sum } from '../../statistics.mjs'
const [prefix,out]=process.argv.slice(2)
const input=['chromium','firefox','webkit'].map(k=>JSON.parse(file(prefix+'-'+k+'.json')))
const summary={description:'Onset at independent 48 kHz consumer versus first browser callback at/past a crest. Negative means early. No display scanout, physical output or GPU performance measurement.',
  protocol:'scripts/research/output/PROTOCOL.md',hashes:input[0].hashes,seconds:input[0].cutoff,units:'ms',engines:{}}
for(const [p,h] of Object.entries(summary.hashes))assert.equal(digest(file(p)),h,p)
for(const src of input){
  assert.deepEqual(src.hashes,summary.hashes)
  assert.equal(src.pilot,false)
  assert.equal(src.cutoff,42)
  assert.equal(src.capacity,4096)
  assert.equal(src.runs.length,12)
  const {engine,version}=src
  const comparisons=summary.engines[engine]={version}
  for(const name of ['previous','game']){
    const all=src.runs.filter(r=>r.name===name)
    const expected=JSON.parse(file('reports/'+name+'.json')).data.tracks
    const keys=Object.keys(expected).filter(k=>expected[k].path.startsWith('assets/'))
    assert.deepEqual(all.map(r=>r.key).sort(),keys.sort())
    const complete=all.filter(r=>r.full)
    for(const a of all){
      assert.equal(a.hash,expected[a.key].audioSha256)
      assert.equal(a.full,a.markers.length===a.scheduled.length+2&&a.frames.length===a.scheduled.length)
      assert.equal(a.rate,48000)
      if(!a.full){assert.deepEqual(a.errorsMs,[]);continue}
      const first=a.markers[0],last=a.markers.at(-1),s=a.diagnostics
      const length=(src.cutoff+.5)*1000
      assert.equal(last.at-first.at-length,s.endpointDrift)
      assert.equal((last.frame-first.frame)/48-length,s.sampleDrift)
      assert.ok(Math.abs(s.wallChange)<2,'Host wall time changed during run')
      for(let i=0;i<a.frames.length;i++){
        assert.equal(a.frames[i].t,a.scheduled[i])
        assert.equal(a.errorsMs[i],a.frames[i].seen-a.markers[i+1].at)
      }
    }
    const collect=rows=>{
      const delta=rows.flatMap(a=>a.errorsMs)
      const signed=offsets(delta.map(t=>t/1000))
      const q=key=>quantile(rows.map(r=>Math.abs(r.diagnostics[key])),1)
      return {seconds:src.cutoff,observed:signed,drift:q('endpointDrift'),sampleDrift:q('sampleDrift'),
        hostWallChange:q('wallChange'),virtualStall:q('stalled'),maxBlock:q('maxBlock'),
        above1ms:sum(rows,r=>r.diagnostics.lateBlocks),frames:sum(rows,r=>r.intervals.count),
        medianFrame:quantile(rows.map(r=>r.intervals.median)),worstP95:quantile(rows.map(r=>r.intervals.p95),1),
        within1msOfCold:sum(rows,r=>+(r.maxDelta!==null&&r.maxDelta<=1)),
        timingAgreement:sum(rows,r=>+r.exact)}
    }
    const result=comparisons[name]={...collect(complete),trials:all.length,verified:complete.length,
      scheduled:sum(all,r=>r.scheduled.length),pulses:sum(all,r=>r.markers.length),
      signals:sum(all,r=>r.scheduled.length+2),recordings:all.map(r=>({key:r.key,hash:r.hash,ctxRate:r.ctxRate,full:r.full,
        measured:r.markers.length,expected:r.scheduled.length+2,crossings:r.frames.length,exact:r.exact,maxDelta:r.maxDelta,
        intervals:r.intervals,timerOffset:r.timerOffset,diagnostics:r.diagnostics,err:r.errorsMs,markers:r.markers.map(x=>x.at),
        seen:r.frames.map(x=>x.seen),schedule:r.scheduled}))}
    const m=result.observed
    console.log(engine,name,result.verified,m.measured,m.median,m.p95,m.onTime,result.drift,result.worstP95)
  }
}
save(out,JSON.stringify(summary,null,2)+'\n')
