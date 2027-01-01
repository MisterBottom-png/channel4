/** Annotation-only follow-up for the original T7 Snares evaluation.
 * Takes local snare-*.json result shards. Does not read audio, rerun a
 * decoder or accept a panel without its full published score. */
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {readFileSync as file,readdirSync as ls} from 'node:fs'
import {createHash} from 'node:crypto'
import {pair} from '../metrics.mjs'

const read=p=>JSON.parse(file(p,'utf8'))
const order=(a,b)=>a-b
export function subset(truth,est,quiet,ignored,tol){
 // Assign all scored notes first. The extras below velocity 12 have
 // lower priority, exactly as in the original all-snare scorer.
 const m=pair(truth,est,tol).matches
 const used=new Set(m.map(x=>x.j)),found=new Set(m.map(x=>x.i))
 const low=pair(ignored,est.filter((_,j)=>!used.has(j)),tol).matches
 const g=pair(truth,quiet,0).matches
 assert.equal(g.length,quiet.length,'Quiet annotations must be a subset of snare truth')
 return [m.length,truth.length,est.length-m.length-low.length,
         g.filter(x=>found.has(x.i)).length,g.length,low.length,ignored.length]
}
function select(set,root){
 if(set==='songs-new')return ()=>[]
 if(set==='mdb')return clip=>file(join(root,'annotations','subclass',clip+'_subclass.txt'),'utf8')
  .trim().split(/\r?\n/).map(x=>x.trim().split(/\s+/)).filter(x=>x[1]==='SDG').map(x=>+x[0]).sort(order)
 if(set==='neuro')return clip=>read(join(root,'annotations',clip,'labels.json')).actors
  .filter(e=>e.kind===1&&e.weak).map(e=>e.time).sort(order)
 assert.equal(set,'egmd')
 const map=new Map()
 for(const f of ls(root).filter(f=>/^mix-blind-.*\.json$/.test(f))){
  for(const m of read(join(root,f)))if(m.set==='mix'){
   assert(m.id!=null&&!map.has(m.id))
   map.set(m.id,m.truth.filter(e=>e[1]===1&&e[2]>=12&&e[2]<45).map(e=>e[0]).sort(order))
  }
 }
 return clip=>{assert(map.has(clip));return map.get(clip)}
}
if(import.meta.main){
 const [dir,scores,set,root]=process.argv.slice(2)
 assert.equal(createHash('sha256').update(file(scores)).digest('hex'),'bb59c52c2a93a33f1b301a08c54467ac8a358edbea9a5e474dce293891f87ceb')
 const {frozen,arms,sets}=read(scores)
 const group=sets[set],lookup=select(set,root)
 const rows=ls(dir).filter(p=>/^snare-\d+\.json$/.test(p)).flatMap(p=>{
   const part=read(join(dir,p))
   assert.equal(part.frozen,frozen)
   return part.rows.filter(r=>r.set===set)
 })
 assert.equal(rows.length,group.clips)
 assert.equal(new Set(rows.map(r=>r.clip)).size,rows.length)
 const truth=rows.map(r=>{
   assert(typeof r.clip==='string'&&!r.clip.includes('..')&&!r.clip.startsWith('/'))
   return lookup(r.clip)
 })
 const results=[]
 for(const ms of [50,25])for(const a of arms){
   const ref=group['±'+ms+' ms'][a].snare
   const c=rows.map((r,i)=>subset(r.truth[1],r.est[a][1],truth[i],r.soft[1],ms/1000))
     .reduce((x,y)=>x.map((v,j)=>v+y[j]))
   assert.deepEqual(c.slice(0,3),[ref.found,ref.wanted,ref.falseHits])
   assert.equal(c[4],{mdb:790,neuro:288,egmd:1233,'songs-new':0}[set])
   results.push([set,ms,a,...c])
 }
 console.log('set,ms,arm,found,wanted,false_hits,quiet_found,quiet_wanted,ignored_under_12_found,ignored_under_12_wanted')
 for(const v of results)console.log(v.join(','))
}
