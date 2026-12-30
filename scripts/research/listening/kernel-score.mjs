import {unseal,sha} from './inputs.mjs'
import {labels,regular} from './labels.mjs'
import {pair,pool,report,mean,json,quantile} from './metrics.mjs'
import {readFileSync as file} from 'node:fs'
import {strict as assert} from 'node:assert'
const run=unseal(process.argv[2])
const labs=labels()
const variants=['first','blend',...(run.single?['fullPrecision']:[])]
const groups={},rows={},delta={}
for(const row of run.rows){
 const {id,sha256,frames,windows,overlap,cache,ms,ms32,edges}=row
 const r=rows[id]={sha256,frames,windows,overlap,cache,ms,ms32,edges}
 const lab=labs[id]
 for(const k of ['blendBeat','blendBar','floatBeat','floatBar'])if(row[k]){
   const {cells,mean,max,flips}=row[k]
   r[k]={cells,mean,max,flips}
   const group=delta[k]??={cells:0,sum:0,max:0,flips:0}
   group.cells+=cells;group.sum+=mean*cells;group.max=Math.max(group.max,max);group.flips+=flips
 }
 for(const v of variants){
   const {beats,bars,meter,crests,geometry,maxError,attempts}=row[v]
   const time=frames/50
   const x=r[v]={meter,crests:crests.length,maxError,attempts,sameGeometry:geometry===row.first.geometry,
     lostClockMatches:report(pair(row.first.beats,beats,.03)).missed,lostBarMatches:report(pair(row.first.bars,bars,.03)).missed}
   assert.ok(maxError<=.07)
   if(!lab)continue
   assert.equal(lab.audio,sha256)
   const {inside}=regular(lab,time)
   const data={beat:pair(lab.beats,inside(beats),.07),bar:pair(lab.bars,inside(bars),.07),
     tight:pair(lab.beats,inside(beats),.03),tightBar:pair(lab.bars,inside(bars),.03)}
   x.match=Object.fromEntries(Object.entries(data).map(([k,a])=>[k,report(a)]))
   for(const g of ['eleven',lab.group]){
     const group=groups[g]??={}
     const part=group[v]??=[]
     part.push({data,right:meter?.join('/')===lab.meter})
   }
 }
}
for(const g of Object.values(groups))for(const [v,records] of Object.entries(g)){
 const summary=g[v]={n:records.length,signatures:records.filter(r=>r.right).length}
 for(const k of Object.keys(records[0].data)){
   const raw=records.map(m=>m.data[k])
   summary[k]={...report(pool(raw)),macro:mean(raw.map(a=>report(a).f1))}
 }
}
for(const x of Object.values(delta)){x.mean=x.sum/x.cells;delete x.sum}
const seams={}
for(const k of ['first','blend']){
 const all=run.rows.flatMap(r=>r.edges[k]),last=run.rows.filter(r=>r.edges[k].length).map(r=>r.edges[k].at(-1))
 const stats=a=>({n:a.length,median:quantile(a),mean:mean(a),max:Math.max(...a)})
 seams[k]={all:stats(all),final:stats(last)}
}
console.log(json({input:sha(file(process.argv[2])),bytesRam:run.bytesRam,half:run.half,single:run.single,
 cacheMatches:run.rows.filter(r=>r.cache).length,delta,seams,groups,rows},2))
