/** Offline verification for anyone with this branch. No training data,
 * private directories or browser are needed for the byte comparison.
 *
 * node scripts/research/listening/triple-report/verify.mjs [unused-output-file]
 */
import {strict as assert} from 'node:assert'
import {readFileSync as file,writeFileSync as put} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {gunzipSync} from 'node:zlib'
import {sha} from '../inputs.mjs'
import {held} from '../ghost/nomination.mjs'
import {fixed} from '../triple/lock6.mjs'
import {draft} from '../triple/wire6.mjs'
import {damage} from '../triple/parity6.mjs'
import {confidence} from '../triple/contrasts6.mjs'
const proof=fileURLToPath(new URL('./export-proof',import.meta.url))
const scores=new URL('../../../../reports/listening-3.4/scores/',import.meta.url)
const get=k=>JSON.parse(gunzipSync(file(new URL(k+'.json.gz',scores))))
const {spec,data,lock}=fixed(proof)
const frozen=held()
assert.equal(lock,'c6435189b05571131ded37783100850c6a7a44061c4a4b1e572635b8a868f9cd')
assert.equal(frozen.spec.bytes,8568)
assert.equal(spec.lock,frozen.lock)
assert.equal(spec.bytes,10000)
assert.equal(spec.binary,7434)
assert.equal(spec.bad,40)
const q=draft(proof,proof,spec.study.choice)
const bytes=Buffer.from(JSON.stringify(q.wire)+'\n')
assert.deepEqual(q.sources,spec.study.sources)
assert.deepEqual(q.wire,data.wire)
assert.equal(bytes.length,spec.bytes)
assert.equal(sha(bytes),spec.digest)
assert.deepEqual(bytes,file(new URL('../triple/candidate.json',import.meta.url)))
assert.deepEqual(Buffer.from(q.wire.data,'base64').subarray(0,6358),Buffer.from(frozen.spec.candidate.data,'base64'))
assert.equal(damage(q.wire),spec.bad)
console.log('Rebuilt the entire serialized export',bytes.length,'bytes',spec.digest)
console.log('Control prefix unchanged. Corruption checks',spec.bad)
const dev=get('development'),model=get('search'),trace=get('dev-ledger')
assert.equal(model.lock,frozen.lock)
assert.deepEqual(model.chosen,q.choice)
assert.equal(dev.lock,frozen.lock)
assert.equal(dev.current,spec.digest)
assert.equal(dev.protocol,spec.checks[spec.selection])
assert.equal(dev.replay,spec.checks[spec.tag+'-analysis'])
assert.equal(trace.lock,lock)
assert.deepEqual(trace.source,spec.checks)
const sum=(values,f=x=>x)=>values.reduce((s,t)=>s+f(t),0)
const refs=Object.values(trace.panels).flat()
assert.equal(refs.length,5032)
for(const [i,[w,values]] of dev.metrics.entries()){
   assert.equal(trace.schema.times[i],w)
   const counts=[0,0,0],match=[[0,0,0],[0,0,0]],errors=[[0,0,0],[0,0,0]]
   for(const clip of refs){
      const row=clip.times[i]
      for(const [k,,n] of row.contacts){assert(n>=0);counts[k]++}
      for(const c of row.contacts){
         for(const [j,m] of [[0,0],[1,2]]){
           const k=c[0],stage=c[5+4*m],offset=c[6+4*m]
           assert.equal(stage===6,offset!=null)
           if(stage===6){match[j][k]++;assert(Math.abs(offset)<=w*1000+1)}
         }
      }
      for(const [k,[added,removed,retained]] of row.errors[1].entries()){
          errors[0][k]+=removed+retained
          errors[1][k]+=added+retained
      }
   }
   for(const [j,totals] of values.entries())for(const [r,m] of totals.entries()){
     const k=r-1
     for(const [field,data] of [['hits',match[j]],['extra',errors[j]],['ref',counts]]){
        assert.equal(m[field],r===0?sum(data):data[k])
     }
     assert.equal(m.calls,m.hits+m.extra)
     assert.equal(m.f,2*m.hits/(m.ref+m.calls))
   }
}
console.log('Recounted all development hits and errors at both timing windows')
const transfer=get('transfer'),fresh=get('fresh'),veto=get('veto'),decision=get('decision')
for(const x of [transfer,fresh,veto,decision])assert.equal(x.lock,lock)
assert.equal(transfer.model,spec.digest)
assert.equal(decision.export,spec.digest)
const all=Object.values(transfer.scores)
assert.equal(all.length,11)
assert.equal(sum(all,p=>p.methods.base[50].body.trials),6684)
assert.equal(sum(all,p=>p.methods.test[50].body.total.reference),36741)
assert.equal(sum(all,p=>p.delta.count),1131495)
assert.equal(sum(all,p=>sum(p.delta.flips)),6)
for(const s of all)for(const d of [25,50]){
  const a=s.methods.base[d],b=s.methods.test[d]
  for(const [k,c] of b.z.changes.entries()){
    const x=a.body.per[k],y=b.body.per[k]
    assert.equal(x.reference,y.reference)
    assert.equal(x.hits+c.gained-c.lost,y.hits)
    assert.equal(c.removed+c.retained,x.extra)
    assert.equal(c.new+c.retained,y.extra)
    assert.equal(sum(b.z.path[k]),x.reference)
    assert.equal(b.z.path[k][6],y.hits)
    assert.equal(x.extra,x.detected-x.hits)
    assert.equal(y.extra,y.detected-y.hits)
  }
}
assert.equal(fresh.forecast,transfer.scores['kit-reserve'].forecast)
const events=file(new URL('fresh-groups.csv',scores),'utf8').trimEnd().split('\n').slice(1).map(s=>s.split(','))
assert.equal(events.length,768)
for(const w of [50,25]){
 const lines=events.filter(t=>Number(t[2])===w)
 assert.equal(lines.length,384)
 const groups=new Map()
 for(const row of lines){
   const key=row[1]
   if(!groups.has(key))groups.set(key,[[],[]])
   for(const idx of [0,1]){
     assert.equal(row.length,34)
     const u=row.slice(8+idx*13,8+(idx+1)*13).map(Number)
     assert.equal(u.length,13)
     assert(u.every(t=>t===0||t===1))
     const p={found:u.slice(0,3),true:u.slice(3,6),back:u.slice(6,9),all:u[9],shared:u[10]}
     assert.deepEqual(p.true,p.found.map((t,i)=>t*(1-p.back[i])))
     assert.equal(+(p.found.every(Boolean)),p.all)
     assert.equal(+(p.true.every(Boolean)),u[11])
     assert(p.shared<=p.all&&u[11]<=p.all&&u[12]<=p.all)
     groups.get(key)[idx].push(p)
   }
 }
 assert.equal(groups.size,2)
 const sets=[...groups.values()]
 for(const [key,value] of groups)assert.deepEqual(confidence([value]),fresh.stats[w][key])
 const pooled=confidence(sets)
 assert.deepEqual(pooled,transfer.scores['kit-reserve'].book[w].contrast)
 assert.deepEqual(pooled,fresh.stats[w].all)
 assert.equal(pooled.draws,5000)
}
console.log('Recomputed paired intervals from all 384 backgrounds at both timing windows')
assert.equal(decision.numbers.failed.length,8)
assert.equal(veto.summary.at(-1)[1],75)
assert.equal(veto.summary.at(-1)[3],90)
assert.equal(veto.summary.at(-1)[4],89)
assert.equal(veto.worse.length,0)
const bench=get('browser')
assert.equal(bench.lock,lock)
assert.equal(bench.model,spec.digest)
assert.equal(bench.measured,96)
assert.equal(bench.totalRequests,0)
const results=new Map()
for(const x of Object.values(bench.observations)){
   assert.equal(x.cases.length,4)
   for(const c of x.cases){
      assert.equal(c.requests,0)
      for(const item of c.rows){
         const key=x.source+'/'+c.name
         const value=[item.digest,item.clock,item.typed,item.events,item.count]
         if(!results.has(key))results.set(key,value)
         assert.deepEqual(value,results.get(key))
      }
   }
}
assert.equal(results.size,4)
console.log('Checked 11 panels, 75 negative recordings and 96 offline browser passes')
assert(process.argv.length<=3)
if(process.argv[2])put(process.argv[2],bytes,{flag:'wx'})
