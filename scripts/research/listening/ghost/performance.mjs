/** Collect canonical detector-only timings and memory captures. No audio
 * or file paths are retained. The whole-game preview is tested separately. */
import {readFileSync as file,writeFileSync as put} from 'node:fs'
import {join} from 'node:path'
import {gzipSync} from 'node:zlib'
import {strict as assert} from 'node:assert'
import {sha,unseal} from '../inputs.mjs'
import {held} from './nomination.mjs'
const median=a=>{
 const v=a.slice().sort((x,y)=>x-y)
 return (v[Math.floor((v.length-1)/2)]+v[Math.floor(v.length/2)])/2
}
const models=['old','reference','next']
export function compare(bill,bench,spec){
 assert.equal(bill.primary,spec.key);assert.equal(bench.primary,spec.key)
 assert.equal(bill.registry,spec.candidate.digest)
 assert.equal(bench.registry,spec.payload)
 assert.equal(bench.payload.bytes,spec.bytes)
 assert.equal(bench.source,bill.source)
 assert.equal(bench.browser,bill.browser)
 assert.equal(bench.cases.length,6)
 const proof={}
 for(const [flag,k] of models.entries()){
    const paired=bench.cases.filter(c=>c.name===k)
    assert.deepEqual(paired.map(t=>t.pass),[0,1])
    const separate=paired.flatMap(t=>t.rows)
    const canonical=separate[0]
    const modes={}
    for(const [mode,c] of Object.entries(bill.cases)){
       const rows=c.rows.filter(t=>t.flag===flag)
       assert.equal(c.requests,0)
       assert.equal(rows.length,bill.count+1)
       assert.equal(c.payload[2],spec.binary)
       for(const t of rows){
          assert.equal(t.calls,canonical.events)
          assert.equal(t.detailed,canonical.digest)
       }
       modes[mode]={...c.report[flag],init:c.init[flag],calls:rows[0].typed,seconds:c.seconds,n:c.n,passes:rows.length}
    }
    const p=modes['phone-worker']
    assert.equal(p.passes,bill.count+1)
    for(const x of paired){
      assert.equal(x.requests,0)
      assert.equal(x.audio.rate,48000)
      assert(Math.abs(x.audio.frames/48000-p.seconds)<1/12000)
    }
    const cpu=[],warm=[],cold=[],increments=[],peak=[]
    let gap=0,n=0
    for(const t of separate){
       assert.equal(t.digest,canonical.digest)
       assert.equal(t.events,canonical.events)
       if(t.cold)cold.push(t.wall)
       else {warm.push(t.wall);cpu.push(t.cpu)}
       assert(t.privateIncrement!=null&&Number.isFinite(t.privateIncrement)&&t.privateIncrement>=0)
       increments.push(t.privateIncrement/1024)
       peak.push(t.memory.peak.renderer.private/1024)
       n+=t.memory.captures
       gap=Math.max(gap,t.memory.gap)
    }
    const seen=Object.values(modes).reduce((q,r)=>q+r.passes,separate.length)
    proof[k]={events:canonical.events,digest:canonical.digest,seen,modes,cpu:median(cpu),wall:median(warm),cpuRuns:cpu.length,
       cold,coldPrivate:increments.filter((_,i)=>separate[i].cold),peak:Math.max(...peak),delta:Math.max(...increments),sampleGap:gap,samples:n}
 }
 return proof
}
function run(root,dest){
 const {spec,lock}=held()
 const docs=[],overview=[]
 let i=0
 for(const track of ['afterglow','iron-tide']){
    i++
    const read=key=>unseal(join(root,key+i+'.json'))
    const bill=read('bill'),bench=read('bench')
    assert.equal(sha(file('assets/'+track+'.mp3')),bill.source)
    for(const [r,id] of [[bill,'price'],[bench,'bench']])assert.equal(r.protocol,sha(file(new URL(id+'.mjs',import.meta.url))))
    const proof=compare(bill,bench,spec)
    const a=proof.reference,b=proof.next
    const text=track==='afterglow'?'Afterglow':'Iron Tide'
    const s=t=>(t/1000).toFixed(2)+' s'
    const mode=k=>s(b.modes[k].total.median)
    const line=text+' ('+b.modes['desktop-worker'].seconds.toFixed(1)+' s of audio) · '+b.events+' calls. The candidate took '+mode('desktop-worker')+' on the desktop worker, '+mode('phone-worker')+' at a phone viewport and '+mode('slow-main')+' on the 3× throttled main thread. The separately isolated worker used '+s(b.cpu)+' of CPU vs '+s(a.cpu)+' for the reference. The largest sampled rise in private renderer memory was '+b.delta.toFixed(1)+' MiB vs '+a.delta.toFixed(1)+' MiB.'
    console.log(line)
    overview.push(line)
    docs.push({track,proof,bill,bench})
 }
 overview.push('Chromium '+docs[0].bill.browser+' in offline mode on a Linux cloud host. Detector only, after decode. Six warm runs for wall times and four for renderer CPU. Two opposite run orders. A phone viewport and CPU throttling are software proxies. Sampling can miss short memory peaks. The opt-in game additionally transfers 31,200 bytes of full-band observations per second of audio.')
 const record=JSON.stringify({lock,overview,docs})+'\n'
 assert(!/\/workspace|\/tmp\/|data:audio/.test(record))
 put(join(dest,'ghost-performance.json.gz'),gzipSync(record,{level:9}),{flag:'wx'})
}
if(import.meta.main)run(...process.argv.slice(2))
