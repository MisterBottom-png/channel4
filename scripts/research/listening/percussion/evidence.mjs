/** Consolidated non-audio evidence. Suppress file keys, hidden identities,
 * exposed activation sequences, per-note references and creation times. */
import {join} from 'node:path'
import {readFileSync as file} from 'node:fs'
import {strict as assert} from 'node:assert'
import {seal,unseal,sha} from '../inputs.mjs'
import {paired,slices,events} from './attacks.mjs'
import {mean} from '../metrics.mjs'

const [root,output,...measure]=process.argv.slice(2)
const decision=file(new URL('./DECISION.json',import.meta.url))
const spec=JSON.parse(decision),registry=sha(decision),candidate=spec.primary
const proof={}
function read(name){
  const path=join(root,name+'.json'),row=unseal(path)
  proof[name]=sha(file(path))
  if(row.lock||row.registry)assert.equal(row.lock??row.registry,registry)
  return row
}
const owner=['old','signal','initial','twice28i8',candidate]
const compact={}
function part(row){
 const b=row.all.body
 const a=t=>t&&{trials:t.trials,reference:t.total.reference,hits:t.total.hits,calls:t.total.detected,
                precision:t.total.precision,recall:t.total.recall,f1:t.total.f1,extraPerMinute:t.extraPerMinute}
 return {n:b.trials,reference:b.total.reference,predicted:b.total.detected,hits:b.total.hits,
     precision:b.total.precision,recall:b.total.recall,f1:b.total.f1,macro:b.macro,
     f25:row.strict.total.f1,macro25:row.strict.macro,extraPerMinute:b.extraPerMinute,
     extra:b.total.extra,negative:b.missing.count,negativeRate:b.missing.rate,
     single:a(row.single),overlap:a(row.overlap),multi:a(row.multi),negativeOnly:a(row.negative)}
}
function summarize(compare,counts){
 const basic={},details={}
 for(const [id,r] of Object.entries(compare)){
   basic[id]=part(r)
   if(counts){
     const x=counts.all[id]
     basic[id].macroECE=mean(x.map(t=>t.ece))
     basic[id].macroBrier=mean(x.map(t=>t.brier))
   }
   if(!owner.includes(id))continue
   const {all,...groups}=r
   details[id]={...all,groups,calibration:counts?.all[id]}
 }
 const frame=counts?{n:counts.total,reachable:counts.available,definition:counts.definition}:undefined
 return {basic,details,frame,
       pairedTrialCI:paired(compare[candidate].all.trial,compare.old.all.trial)}
}
const validated=read('registered-score'),selected=read('registered-ranks'),lock=read('admission')
assert.equal(lock.primary,candidate)
const graded=read('blind-score')
const data={...validated.scores,...graded.scores}
for(const [key,r] of Object.entries(data))compact[key]=summarize(r.ranked,r.counts)
const known=read('known-score')
compact.known=summarize(known.scores)
compact.density=summarize(read('stress-score').scores)
const raw=read('blind-output')
for(const [set,groups] of [['noise-reserve',['overlap-distribution','withheld-negative']],['hidden',['concurrent','separated-tail']]]){
 const obs=raw.observations[set],cases=read(set),truth=read(set+'-truth')
 assert.equal(proof[set],raw.inputs[set])
 assert.equal(truth.prior,proof[set])
 assert.equal(truth.proof,proof['blind-output'])
 const methods=Object.keys(spec.methods)
 for(const label of groups){
    const select=truth.labels.map((t,i)=>{
       if(set==='noise-reserve')return (t.seed<45000)===(label==='overlap-distribution')?i:-1
       if(t.truth.length<2)return -1
       const concurrent=t.truth.some(([k,a])=>t.truth.some(([q,b])=>q!==k&&Math.abs(a-b)<=.05))
       return concurrent===(label==='concurrent')?i:-1
    }).filter(i=>i>=0)
    assert.ok(select.length)
    const tags=select.map(i=>({...truth.labels[i],duration:cases.rows[i].duration}))
    const results=slices(tags,select.map(i=>obs.results[i]),methods)
    compact[label]=summarize(results)
 }
 if(set==='hidden'){
    const byInstrument={}
    for(const [k,name] of ['piano','guitar','bass','plucked','synth','mallet'].entries()){
       const selected=truth.labels.map((t,i)=>!t.truth.length&&t.actors.length===1&&t.actors[0].kind===k+3?i:-1).filter(i=>i>=0)
       const tags=selected.map(i=>({...truth.labels[i],duration:cases.rows[i].duration}))
       byInstrument[name]=Object.fromEntries(owner.map(id=>[id,events(tags,selected.map(i=>obs.results[i][id])).body.missing]))
    }
    compact[set].singleNegatives=byInstrument
 }
}
const actual=read('classical')
const timings=measure.map(key=>{
 const t=read(key)
 assert.equal(t.registry,registry)
 const {source,...publicData}=t
 return publicData
})
const methods={}
for(const [id,m] of Object.entries(spec.methods)){
  const s=spec.validation[id]
  methods[id]={control:m.baseline,name:s?.name,branch:s?.branch,head:m.head?.digest,
    bytes:m.head?.bytes,columns:m.head?.inputs.length,hidden:m.head?.hidden,cuts:m.cuts,curve:m.curve}
}
const fits={}
for(const key of new Set(selected.records.map(t=>t.key[1].split('-').slice(0,-1).join('-')))){
   const f=read(key+'-trainmodel')
   fits[key]={config:f.config,rehearsal:f.rehearsal,counts:f.sources,code:f.code,gain:f.gain}
}
const quantization={}
for(const key of new Set(selected.records.map(t=>t.key[0]))){
   for(const [id,d] of Object.entries(read(key).models)){
      if(!d.source)continue
      quantization[id]={bytes:d.size,max:d.max,mean:d.mean,flips:d.flips}
   }
}
const report={format:'percussion-3',registry,candidate,proof,code:sha(file(new URL(import.meta.url))),
    methods,fits,selection:selected,quantization,
    conventions:{unit:'seconds, timing errors reported in milliseconds',order:['kick','snare','cymbals'],
      trial:'[reference, predicted, matched] per family, per tested stimulus in frozen order',
      falseRate:'All extra calls per minute of the selected group. Negative rate counts only trials without any of the three targets.',
      tolerance:'50 ms inclusive, second estimate at 25 ms. Per family, maximum-cardinality minimum-error pairing.',
      intervals:'95% trial bootstrap describes mixture variation only. Sound sources repeat. This is not a kit population interval.',
      attribution:'One nearest excitation within 50 ms for an extra call. Others unattributed. Single-negatives use complete trials.',
      precision:'Independent logistic probabilities at a candidate. Reliability computed at 23 ms before per-class suppression.',
      transfer:'Single CC0 excitations and unmetered mixtures. No claim of positive drum labels on full real music.',
      diagnostic:'540 known TimGM trials including 233 with absent drums. Source files and timings must be identical.',
      development:'The unrelated 540 selection stimuli include 216 drumless inputs and share a kit with 300 calibration trials.',
      blind:'1080 previously withheld trials including 432 absent, three complete source groups. Concurrent requires two different attacks within 50 ms.',
      classical:'39 keyboard, 16 quartet and 20 piano/string recordings. All drum predictions considered false by ensemble. No attack-level labels.'},
    admission:lock,compact,classical:{byGroup:actual.results,tracks:actual.rows.map(({mode,i,seconds,total})=>({mode,i,seconds,total}))},
    timings}
seal(output,report)
console.log('bytes',file(output).length,'qualified',lock.qualified)
