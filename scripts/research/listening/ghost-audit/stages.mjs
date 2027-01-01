/** Attribution only. Same network, separation, input and candidate clock.
 * Replay previously published snare cutoffs as fixed sensitivity checks. */
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {readFileSync as file,writeFileSync as save} from 'node:fs'
import {collectInput} from '../../../../src/music/tiles.ts'
import {transientSteps} from '../../../../src/music/transients.ts'
import {run} from '../../../../src/music/pass.ts'
import {moduleAt} from '../inputs.mjs'
import {reference} from '../response7/development.mjs'
import {annotated} from '../triple/prior-dev.mjs'
import {align} from '../triple/capacity.mjs'
import {audio,decoder,freeze} from './forecast.mjs'
const [root,dir,privateDir,out]=process.argv.slice(2)
const {d,hash}=await decoder(dir,'snare')
const {choose,clock}=await moduleAt(dir,'net.ts')
const {TAIL}=await moduleAt(dir,'strict/detector.ts')
const {models}=JSON.parse(file(join(dir,'snare/frozen.json')))
const key='stress-dev'
const recorded=JSON.parse(file(join(privateDir,'snare-'+key+'.json')))
assert.equal(recorded.hash,hash)
assert.equal(recorded.freeze,freeze)
const {tags}=annotated(root,key,reference(root).events.sets[key])
const rows=[],total=new Map()
for(const {x,i} of audio(root,key)){
 const {pcm,air}=collectInput(x,x),list=run(transientSteps(pcm,12000,air)),act=d.hear(x)
 const frames=clock(list.map(q=>q.frame),act.length/3,d.gap).filter(c=>c.frame<=2*act.length/3-TAIL).map(c=>c.frame)
 const actors=tags[i].actors.filter(a=>a.kind===1).sort((a,b)=>a.time-b.time)
 for(const name of ['snare','whole','strict','t7']){
  const cut=models[name].cuts[1]
  const {score,keep}=choose(act,frames,1,cut,d.apart[1],d.slope)
  const calls=frames.filter((t,k)=>keep[k]&&t/200<pcm.length/12000).map(t=>[1,t/200])
  if(name==='snare')assert.deepEqual(calls,recorded.calls[i].filter(([k])=>k===1))
  for(const ms of [50,25]){
   const tol=ms/1000
   const {found,wrong,ref}=align(tags[i].truth,calls,tol)[1]
   assert.deepEqual(actors.map(a=>a.time),ref)
   const id=name+'-'+ms
   if(!total.has(id))total.set(id,{ms,name,cut,matched:0,missing:0,below:0,suppressed:0,competed:0,regular:0,mixedFP:0,emptyFP:0})
   const z=total.get(id)
   z[tags[i].truth.length?'mixedFP':'emptyFP']+=wrong.length
   for(const [j,g] of actors.entries()){
    if(!g.weak){z.regular+=+found.has(j);continue}
    const near=frames.map((t,k)=>Math.abs(t/200-g.time)<=tol+1e-7?k:-1).filter(k=>k>=0)
    const top=Math.max(...near.map(k=>score[k]))
    const stage=found.has(j)?'matched':!near.length?'missing':top<cut?'below':near.some(k=>keep[k])?'competed':'suppressed'
    z[stage]++
    if(name==='snare')rows.push([i+1,j+1,ms,near.length,near.length?top.toFixed(5):'',stage])
   }
  }
 }
 if((i+1)%60===0)console.log(i+1)
}
assert.equal(rows.length,1368)
const totals=[...total.values()]
for(const t of totals)assert.equal(t.matched+t.missing+t.below+t.suppressed+t.competed,684)
const csv=(name,data)=>save(join(out,name+'.csv'),data.map(v=>v.join(',')).join('\n')+'\n')
csv('trace',[['clip_1based','snare_1based','window_ms','frames','peak_score','stage'],...rows])
csv('sensitivity',[Object.keys(totals[0]),...totals.map(t=>Object.values(t))])
console.table(totals)
