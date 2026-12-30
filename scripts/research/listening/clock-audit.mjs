/** Measured support for the two clocks. Pure prediction. */
import {deserialize} from 'node:v8'
import {readFileSync as file} from 'node:fs'
import {join} from 'node:path'
import {unseal,seal,sha} from './inputs.mjs'
import {peak,mean,percentile,cosine} from '../../../src/music/curves.ts'
import {localProbability,decodeEvidence} from '../../../src/music/tracker.ts'
import {levelChanges} from '../../../src/music/level.ts'
import {restsOf} from '../../../src/music/entrances.ts'
import {strikePath} from '../../../src/music/strike-path.ts'
const [src,cache,out]=process.argv.slice(2)
const dec=unseal(src)
const rows={}
function test(f,e,times){
  const per=Array.from(times).slice(1).map((t,i)=>t-times[i])
  const pos=times.slice(0,-1)
  const d=percentile(per,.5)
  function values(x){
    const hits=Array.from(pos,(t,i)=>x(t,per[i]))
    const inside=Array.from(pos,(t,i)=>x(t+.5*per[i],per[i]))
    return [mean(hits),mean(inside)]
  }
  const tone=(t,w)=>{
    const a=Math.round(25*(t-.3*w))*12,b=Math.round(25*(t+.3*w))*12
    if(a<0||b+12>f.chroma.length)return 0
    return 1-cosine(f.chroma.subarray(a,a+12),f.chroma.subarray(b,b+12))
  }
  return {period:d,variation:Math.log(percentile(per,.85)/percentile(per,.15)),shifts:levelChanges(times).length,
    onset:values(t=>peak(f.onset,t,.034,.044)),flux:values(t=>peak(f.flux,t,.025,.048)),chroma:values(tone),
    neural:values(t=>localProbability(e.beat,t,2)),bar:values(t=>localProbability(e.bar,t,2))}
}
for(const [id,r] of Object.entries(dec.rows)){
  const data=file(join(cache,id+'.bin'))
  if(sha(data)!==r.sha256)throw Error('cache mismatch')
  const {p,f,e}=deserialize(data)
  const g=decodeEvidence(e)
  const a=Array.from(p.beats.slice(0,p.tempo.length))
  const strike=strikePath(f,p)
  const rest=restsOf(f,p)
  const row=rows[id]={raw:test(f,e,a),max:test(f,e,r.neural),game:test(f,e,r.beats),
    quality:g.quality,coverage:g.coverage,confidence:g.confidence,regularity:g.regularity,power:p.pulseConfidence,cycle:g.cycle,rests:rest,
    clear:strike?.clear,change:strike?.replacement}
  if(rest.length||strike?.clear)console.log(id,rest.map(x=>Math.round(x.end-x.start)),row.clear,row.change)
}
seal(out,{rows})
