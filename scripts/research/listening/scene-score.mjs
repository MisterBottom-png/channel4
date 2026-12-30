import {unseal,seal,sha} from './inputs.mjs'
import {scene,scenarios} from './scenes.mjs'
import {readFileSync as file} from 'node:fs'
import {strict as assert} from 'node:assert'
import {mean,quantile} from './metrics.mjs'
const [src,dest]=process.argv.slice(2)
const {split,result,code}=unseal(src)
const rows=[]
for(const r of result){
 const {x,targets:{start,late,dt}}=scene(r.seed,r.k)
 assert.equal(sha(x),r.source)
 const near=r.sections.filter(s=>Math.abs(s.start-late)<.5)
 const max=(k,from,to)=>Math.max(0,...r.traces[k].slice(Math.ceil((late+from)*r.hz),Math.floor((late+to)*r.hz+1)))
 const peak=k=>max(k,-.4,.4)
 const linked=r.links?.some(l=>l.support>=.58&&Math.abs((l.start-l.prior)-(late-start))<dt*1.6&&l.start>=late-1.6&&l.start<=late+9)
 rows.push({k:r.k,seed:r.seed,time:late,arr:peak('arrival'),gain:peak('gain'),texture:peak('texture'),rhythm:peak('rhythm'),
            pre:max('expectation',-2,-.5),recovery:peak('recovery'),release:peak('release'),line:max('line',1,5),low:max('current',1,5),
            section:+!!near.length,marked:+near.some(c=>c.lift),err:near.some(c=>c.lift)?near.find(c=>c.lift).start-late:null,
            peak:+r.anchors.some(a=>Math.abs(a.start-late)<=.15),safety:+!!r.smoothed,linked:linked==null?null:+linked,
            any:r.links?.filter(l=>l.support>=.58).length??null})
}
const aggregate={}
for(const kind of scenarios){
 const values=rows.filter(r=>r.k===kind)
 const row=Object.fromEntries(Object.keys(rows[0]).slice(3).map(k=>[k,k==='err'?quantile(values.map(v=>v.err).filter(x=>x!=null)):mean(values.map(v=>v[k]).filter(x=>x!=null))]))
 aggregate[kind]={n:values.length,...row}
 if(kind===scenarios[0])console.log(Object.keys(row).join(' '))
 console.log(kind,...Object.values(row).map(x=>x==null?'–':x.toFixed(2)))
}
seal(dest,{split,rows,aggregate,code:{...code,score:sha(file('scripts/research/listening/scene-score.mjs')),prediction:sha(file(src))}})
