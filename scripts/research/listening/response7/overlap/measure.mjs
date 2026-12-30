/** Fit-free laboratory comparison. Score full tracks before slicing the
 * intervention, and keep same-tick coincidence separate from tolerance. */
import {strict as assert} from 'node:assert'
import {writeFileSync,readFileSync} from 'node:fs'
import {sha} from '../../inputs.mjs'
import {pair} from '../../metrics.mjs'
import {analyse,revise,kinds,fingerprint} from '../signal.mjs'
import {training,modes,scene} from './stimuli.mjs'
import {propose,proposeRate,evidence,changes} from './experiment.ts'

const keys=[0,1,2],windows=[50,25]
const methods=['T6','direct','phase','onePass','spectral','full','rate']
const zero=()=>[0,0,0]
const group=()=>({clips:0,expected:zero(),matched:zero(),added:zero(),lost:zero(),extra:zero(),
   newExtra:zero(),removedExtra:zero(),trials:0,triple:zero(),missing:zero(),clean:zero(),
   present:zero(),absent:zero(),corrected:zero(),
   complete:0,shared:0,otherTicks:0,causal:0,synchronous:0,syncShared:0,atLabel:0,shifted:0})
function match(truth,events,added,tolerance){
   return keys.map(k=>{
      const ref=truth.filter(([kind])=>kind===k).map(([,t])=>t)
      const timestamps=events.filter(h=>h.kind===kinds[k]).map(h=>h.peak)
      const {matches}=pair(ref,timestamps,tolerance)
      const found=new Map(matches.map(q=>[q.i,q.detected]))
      const used=new Set(matches.map(q=>q.j))
      const wrong=timestamps.filter((_,i)=>!used.has(i))
      const hit=found.get(ref.indexOf(added[k]))
      const invented=wrong.some(t=>Math.abs(t-added[k])<=tolerance+1e-7)
      return {found,wrong,hit,invented,n:ref.length}
   })
}
function tally(g,baseline,test,tol){
   g.clips++
   for(const k of keys){
      const a=baseline[k],b=test[k]
      const common=pair(a.wrong,b.wrong,tol).matches.length
      g.expected[k]+=b.n;g.matched[k]+=b.found.size;g.extra[k]+=b.wrong.length
      g.newExtra[k]+=b.wrong.length-common
      g.removedExtra[k]+=a.wrong.length-common
      for(const [id,t] of b.found){
         if(!a.found.has(id))g.added[k]++
         else if(a.found.get(id)!==t)g.shifted++
      }
      for(const id of a.found.keys())if(!b.found.has(id))g.lost[k]++
   }
}
function contrast(g,records,added){
   const times=records[7].map(o=>o.hit)
   const good=times.map(t=>t!==undefined)
   const back=keys.map(k=>records[7^(1<<k)][k].invented)
   const clean=keys.map(k=>good[k]&&!back[k])
   const complete=good.every(Boolean),exact=complete&&new Set(times).size===1
   const sync=new Set(added).size===1
   g.trials++
   for(const k of keys){
      g.triple[k]+=Number(good[k])
      g.clean[k]+=Number(clean[k])
      g.missing[k]+=Number(back[k])
      for(let m=0;m<8;m++)if(!(m&(1<<k))){
         const hit=records[m|(1<<k)][k].hit!==undefined
         const invented=records[m][k].invented
         g.present[k]+=Number(hit);g.absent[k]+=Number(invented)
         g.corrected[k]+=Number(hit&&!invented)
      }
   }
   g.complete+=Number(complete)
   g.shared+=Number(exact)
   g.otherTicks+=Number(complete&&!exact)
   g.causal+=Number(clean.every(Boolean))
   g.synchronous+=Number(sync)
   g.syncShared+=Number(sync&&exact)
   g.atLabel+=Number(sync&&exact&&times[0]===added[0])
}

function run(stock,dest,start,count){
   const kits=training(stock),summary={},ms={T6:0,full:0,rate:0},cpu={...ms}
   const source=Object.fromEntries(['experiment.ts','spectrum.ts','wave.ts','elastic.ts','measure.mjs','stimuli.mjs','../signal.mjs']
     .map(k=>[k,sha(readFileSync(new URL(k,import.meta.url)))]))
   const totals=(method,window,tag)=>{
      const w=(summary[method]??={})[window]??={}
      return w[tag]??=group()
   }
   let duration=0,proposals=0,clips=0
   for(const mode of [...modes,'empty'])for(let j=start;j<start+count;j++){
      const q=scene(kits,j,mode)
      const tags=mode==='empty'?['empty']:['all',mode,q.wash?'wash':'dry',q.spread?'spread':'sync',q.drive?'driven':'linear']
      const records={}
      for(let mask=0;mask<(mode==='empty'?1:8);mask++){
         const {x,truth}=q.render(mask)
         let before=performance.now(),u=process.cpuUsage()
         const a=analyse(x),s=a.signal
         ms.T6+=performance.now()-before
         let delta=process.cpuUsage(u)
         cpu.T6+=(delta.user+delta.system)/1000
         before=performance.now();u=process.cpuUsage()
         const e=evidence(s)
         const full=changes(s,e)
         const out={T6:a.hits,full:revise(a,full)}
         ms.full+=performance.now()-before
         delta=process.cpuUsage(u)
         cpu.full+=(delta.user+delta.system)/1000
         before=performance.now();u=process.cpuUsage()
         const rateEvidence=evidence(s,'rate')
         const rateEdits=changes(s,rateEvidence,'rate')
         out.rate=revise(a,rateEdits)
         ms.rate+=performance.now()-before
         delta=process.cpuUsage(u)
         cpu.rate+=(delta.user+delta.system)/1000
         clips++;proposals+=s.frames.length;duration+=a.duration
         if(mask===7&&j===start){
            assert.deepEqual(propose(s),full)
            assert.deepEqual(proposeRate(s),rateEdits)
         }
         if(process.argv.includes('--trace'))for(const [branch,edits,rows] of [['full',full,e],['rate',rateEdits,rateEvidence]]){
            for(const {i,k} of edits){
               const r=rows.find(v=>v.i===i&&v.k===k)
               const distance=1000*Math.min(...truth.filter(([kind])=>k===kind).map(([,t])=>Math.abs(t-r.t/200)))
               if(distance>25.0001)console.log(mode,j,mask,branch,Math.round(distance),
                  JSON.stringify(r,(_,n)=>typeof n==='number'?+n.toFixed(3):n))
            }
         }
         for(const method of ['direct','phase','onePass','spectral']){
            const rows=method==='direct'||method==='onePass'?evidence(s,method):e
            out[method]=revise(a,changes(s,rows,method))
         }
         for(const window of windows){
            const tol=window/1000
            const table=records[window]??={}
            for(const method of methods){
               const events=out[method]
               // Event timing and pre-existing calls may not move.
               if(method!=='T6')for(const h of a.hits)
                  assert(events.some(v=>v.peak===h.peak&&v.kind===h.kind))
               const t=match(truth,events,q.added,tol)
               const rows=table[method]??=[]
               rows.push(t.map(({hit,invented})=>({hit,invented})))
               if(method==='T6')table.base=t
               for(const tag of tags)tally(totals(method,window,tag),table.base,t,tol)
            }
         }
      }
      if(mode!=='empty')for(const w of windows)for(const method of methods)
         for(const tag of tags)contrast(totals(method,w,tag),records[w][method],q.added)
      if((j+1-start)%4===0)console.log(mode,j+1-start,clips,Math.round(duration))
   }
   const result={start,count,node:process.version,detector:fingerprint,source,clips,duration,
      proposals,ms,cpu,maxRssKiB:process.resourceUsage().maxRSS,summary}
   for(const w of windows)for(const name of methods){
      const g=summary[name][w].all
      console.log(w,name,g.triple,g.missing,g.clean,g.complete,g.shared,g.syncShared,g.atLabel,
          g.causal,g.added,g.lost,g.newExtra,g.removedExtra)
   }
   console.log('seconds',duration,'proposals',proposals,'ms',ms,'max RSS KiB',result.maxRssKiB)
   writeFileSync(dest,JSON.stringify(result,null,2)+'\n',{flag:'wx'})
}
if(import.meta.main)run(process.argv[2],process.argv[3],Number(process.argv[4]??32),Number(process.argv[5]??16))
