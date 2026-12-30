/** Collect isolated offline browser trials. The 8,568 byte control also
 * has to match the older published worker byte for byte on both tracks.
 */
import {strict as assert} from 'node:assert'
import {join} from 'node:path'
import {gunzipSync} from 'node:zlib'
import {readFileSync as file,existsSync} from 'node:fs'
import {sha} from '../inputs.mjs'
import {root,out,lock,spec,hash,frozen,num,pct,rows,csv,zip} from './tables.mjs'
const prev=JSON.parse(gunzipSync(file(join(out,'ghost-performance.json.gz'))))
assert.equal(prev.lock,spec.lock)
const p=sha(file(new URL('../triple/bench6.mjs',import.meta.url)))
const modes={'phone-worker':'Phone worker','desktop-worker':'Desktop worker',main:'Main thread','slow-main':'Main thread 3×'}
const devices=['afterglow','iron-tide']
const complete=process.argv.includes('--complete')
const table=[['track','mode','detector','runs','cold_n','warm_n','median_ms','median_cpu_ms','cold_median_ms','min_warm_ms','max_warm_ms',
   'peak_private_mib','peak_private_increment_mib','peak_pss_mib','peak_rss_mib','max_sample_gap_ms','frames','proposals','kick','snare','cymbal','detections','ms_per_min','requests','clock','events_digest']]
const raw=[['track','mode','detector','cycle','run','cold','wall_ms','cpu_ms','input_ms','proposal_ms','classification_ms','total_elapsed_ms','private_mib','private_rise_mib','pss_mib','rss_mib','samples','gap_ms','http_requests','event_count','digest']]
const delta=[['track','mode','frozen_warm_ms','test_warm_ms','change_ms','relative_time_pct','relative_cpu_pct','frozen_private_mib','test_private_mib','relative_private_pct','frozen_peak_rise_mib','test_peak_rise_mib','peak_rise_change_mib','frozen_events','test_events']]
const checks=[],overview=[],costs=[],sizing=[],load=[],observations={}
const median=a=>{
 const v=a.slice().sort((x,y)=>x-y)
 return (v[Math.floor((v.length-1)/2)]+v[Math.floor(v.length/2)])/2
}
const at=(r,key)=>r.memory.peak.renderer[key]
const max=(arr,f)=>Math.max(...arr.map(f))
let browser,source,versions,program,measured=0,totalRequests=0,files=0,oldMatches=0
for(const [i,t] of devices.entries()){
 const label=i===0?'Afterglow':'Iron Tide',expected=prev.docs[i]
 assert.equal(t,expected.track)
 assert.equal(sha(file('assets/'+t+'.mp3')),expected.bill.source)
 const dig={},meta={}
 for(const [code,mode] of Object.entries(modes)){
   const fn='resource-'+t+'-'+code
   if(!existsSync(join(root,fn+'.json.seal'))&&!complete)continue
   const item=frozen(fn)
   assert.equal(item.primary,spec.selected)
   assert.equal(item.mode,code)
   assert.equal(item.source,expected.bill.source)
   assert.equal(item.registry,spec.digest)
   assert.equal(item.protocol,p)
   assert.equal(item.payload.bytes,10000)
   assert.equal(item.cases.length,4)
   assert.deepEqual(item.cases.map(v=>v.name),['base','test','test','base'])
   browser??=item.browser;source??=item.code;versions??=item.payload;program??=item.program
   assert.equal(browser,item.browser)
   assert.equal(source,item.code)
   assert.deepEqual(versions,item.payload)
   assert.deepEqual(program,item.program)
   observations[fn]={hash:hash(fn),browser,source:item.source,mode:item.mode,cases:item.cases}
   files++
   const report={}
   for(const [j,key] of ['base','test'].entries()){
      const det=j?'Export':'Frozen'
      const block=item.cases.filter(c=>c.name===key),cases=block.flatMap(c=>c.rows)
      const canonical=cases[0]
      if(key==='base'){
         assert.equal(canonical.digest,expected.proof.next.digest)
         assert.equal(canonical.events,expected.proof.next.events)
      }
      dig[key]??=canonical.digest
      for(const x of block){
        assert.equal(x.requests,0)
        totalRequests+=x.requests
        assert.equal(x.audio.rate,48000)
        assert.equal(x.rows.length,3)
        assert(Math.abs(x.audio.frames/48000-canonical.duration)<1/12000)
        for(const [k,q] of x.rows.entries()){
           assert.equal(q.cold,k===0)
           assert.equal(q.digest,dig[key])
           meta.clock??=q.clock;meta.n??=q.count
           assert.equal(q.count,meta.n)
           assert.equal(q.clock,meta.clock)
           assert.deepEqual(q.typed,canonical.typed)
           assert.equal(q.events,canonical.events)
           assert(q.cpu>0&&q.wall>0&&q.memory.captures>=2)
           for(const r of ['rss','private','pss'])assert(Number.isFinite(at(q,r))&&at(q,r)>0)
           assert.equal(q.privateIncrement,at(q,'private')-q.memory.first.renderer.private)
           measured++
           oldMatches+=+(key==='base')
           raw.push([label,mode,det,x.pass+1,k+1,q.cold,...[q.wall,q.cpu,q.buffers,q.proposals,q.decode,q.elapsed].map(v=>num(v,3)),
             ...[at(q,'private'),q.privateIncrement,at(q,'pss'),at(q,'rss')].map(v=>num(v/1024,3)),q.memory.captures,num(q.memory.gap),x.requests,q.events,q.digest])
        }
      }
      const cold=cases.filter(x=>x.cold),warm=cases.filter(x=>!x.cold),time=k=>median(warm.map(x=>x[k]))
      const ms=time('wall'),cpu=time('cpu'),start=median(cold.map(x=>x.wall))
      const peak=max(cases,x=>at(x,'private'))/1024,rise=max(cases,x=>x.privateIncrement)/1024
      const gap=max(cases,x=>x.memory.gap)
      report[key]={ms,cpu,start,peak,rise,gap,canonical}
      table.push([label,mode,det,cases.length,cold.length,warm.length,num(ms),num(cpu),num(start),num(Math.min(...warm.map(x=>x.wall))),num(max(warm,x=>x.wall)),
        num(peak),num(rise),num(max(cases,x=>at(x,'pss'))/1024),num(max(cases,x=>at(x,'rss'))/1024),num(gap),block[0].audio.frames,
        canonical.count,...canonical.typed,canonical.events,num(ms*60/canonical.duration),0,canonical.clock,canonical.digest])
      load.push([label,mode,det,num(start/1000),num(ms/1000),num(cpu/1000),num(time('buffers')),num(time('proposals')),num(time('decode')),num(ms*60/canonical.duration)])
   }
   const a=report.base,b=report.test
   delta.push([label,mode,num(a.ms),num(b.ms),num(b.ms-a.ms),pct(b.ms/a.ms-1),pct(b.cpu/a.cpu-1),num(a.peak),num(b.peak),pct(b.peak/a.peak-1),
      num(a.rise),num(b.rise),num(b.rise-a.rise),a.canonical.events,b.canonical.events])
   const relation=(u,v,d=1)=>num(u,d)+' → '+num(v,d)
   overview.push([label,mode,relation(a.ms/1000,b.ms/1000,2),pct(b.ms/a.ms-1),relation(a.cpu/1000,b.cpu/1000,2),
         relation(a.peak,b.peak),relation(a.rise,b.rise),num(Math.max(a.gap,b.gap),0)])
   costs.push([label,mode,relation(a.start/1000,b.start/1000,2),num(b.ms*60/b.canonical.duration),num(1000*b.canonical.duration/b.ms,1)+'×'])
   if(code==='phone-worker')checks.push([label,num(a.canonical.duration,1),meta.n,...[a,b].flatMap(m=>[m.canonical.typed.join(' / '),m.canonical.events])])
 }
}
assert(files>0)
if(complete)assert.equal(files,devices.length*Object.keys(modes).length)
assert.equal(measured,files*12)
assert.equal(totalRequests,0)
csv('browser-summary',table)
csv('browser-trials',raw)
csv('browser-deltas',delta)
const model=file(new URL('../triple/candidate.json',import.meta.url))
assert.equal(model.length,spec.bytes)
assert.equal(sha(model),spec.digest)
const size=(name,b)=>[name,b.bytes,b.gzip,b.brotli]
sizing.push(size('Exported detector',versions),size('Two-detector test program without model data',program))
zip('browser',{lock,model:spec.digest,program,versions,source,protocol:p,browser,measured,totalRequests,observations})
const report=rows()
report.text('# Offline browser measurements')
report.text('Chromium '+browser+' on a Linux cloud host, with network access blocked in each context. '+measured+' detector passes made '+totalRequests+' HTTP requests. All runs reproduced the candidate clock. For each detector and track, all detailed event digests matched across the tested modes. All '+oldMatches+' frozen runs also matched the published 8,568-byte detector. '+(complete?'All four modes completed on both recordings.':'The remaining modes are still running.'))
report.text('The phone viewport is 393 × 873 with touch enabled on this computer. The desktop viewport is 1280 × 800. The 3× mode uses Chromium’s CPU slowdown on the foreground thread. None of these measurements represents a physical phone.')
report.text('## Wall time, CPU and peak memory')
report.text('Pairs give the frozen control first, followed by the new experiment. Each detector used two fresh browser contexts per track and mode. Order reversed in the second cycle. Each context ran once cold and twice warm. Warm values are medians of four runs. Peak memory uses the maximum over all six passes. Wall time and CPU use seconds. Private memory uses MiB.')
report.table(['Track','Mode','Warm s','Change','Renderer CPU s','Peak private','Peak rise','Max gap ms'],overview)
report.table(['Track','Mode','Cold s','Export ms/min audio','Audio length / time'],costs)
report.text('The private peak includes the browser renderer, resident audio and script. Peak rise is the largest within-run increase from its starting value, after file decoding and payload transfer. Samples of the renderer processes were taken about every 50 ms. The longest actual gap is reported because sampling can miss brief peaks. CPU time comes from the renderer processes and includes overhead outside detector wall time. These short runs vary with host load and browser scheduling. A shorter median is not evidence that a bigger model reduces computation.')
report.text('## Output agreement')
report.table(['Track','Seconds','Proposals','Frozen K / S / C','Frozen total','Export K / S / C','Export total'],checks)
report.text('The two built-in tracks have no reference labels. Counts here check determinism and implementation parity. They do not measure correctness. Worker and main-thread event sequences are required to match exactly within each detector.')
report.text('## Where time goes')
report.table(['Track','Mode','Detector','Cold s','Warm s','CPU s','Input ms','Proposals ms','Scoring ms','ms/min audio'],load)
report.text('Wall time starts with the decoded stereo buffers and includes conversion, feature extraction, proposals, detector setup, correction, peak handling and final events. It excludes browser startup, file decoding, game rendering and the final integrity checksum. Medians of the separate steps need not add to the median total.')
report.text('## Bytes')
report.table(['Item','Original','Gzip','Brotli'],sizing)
report.text('The 10,000-byte limit applies to the full serialized detector, without compression. The comparison program is a separate test bundle containing both decoders and the shared input pipeline. The shipped game is unchanged.')
report.text('[All trials](browser-trials.csv) · [Measured summaries](browser-summary.csv) · [Relative changes](browser-deltas.csv) · [Timing and memory snapshots](browser.json.gz) · [Scores](../SCORES.md)')
report.write('scores/BROWSER')
console.log(browser,measured,JSON.stringify(overview))
