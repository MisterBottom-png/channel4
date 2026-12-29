/** Matched adjacent releases on the exact same manufactured charts. Chart
 * RNG and control RNG are independent, even when two flights differ in length. */
import { mkdtempSync,mkdirSync,writeFileSync,rmSync } from 'node:fs'
import { dirname,join,resolve } from 'node:path'
import { tmpdir } from 'node:os'
import { pathToFileURL } from 'node:url'
import { steady } from '../tests/helpers.ts'
import { randomStream } from '../src/math.ts'
import { frozen } from './benchmark-bundle.mjs'
const count=Number(process.argv[2]||100)
const folder=mkdtempSync(join(tmpdir(),'sundrift-launch-'))
const old=join(folder,'src')
const current=resolve('src')
const prefix=path=>pathToFileURL(path+'/').href
const controls=['early','apex','late','none','held','taps','boost','lateboost']
const names=['previous','current']
const definitions={
  early:'Press after 650 ms, hold through contact',
  apex:'Press on descent',late:'Press below −6 m/s',none:'Do not dive in flight',
  held:'Hold throughout flight',taps:'Random flips, p=.13 at 60 Hz',
  boost:'Try on-beat boost after .48 s, otherwise apex',lateboost:'Try after 2.9 s, otherwise apex'
}
const random=randomStream(87931)
const charts=Array.from({length:count},(_,i)=>{
  const c=steady(58+157*random(),42,2+Math.floor(random()*8))
  c.seed=Math.floor(random()*50415)
  for(const a of [c.energy,c.bass,c.sparkle,c.anticipation,c.tension]){
    for(let j=0;j<a.length;j+=252)a.fill(random(),j,j+252)
  }
  for(let t=4+random()*6;t<c.duration-5.8;t+=9.6+random()*6){
    c.sections.at(-1).end=t
    c.sections.push({...c.sections[0],start:t,end:c.duration,launch:true})
  }
  return {i,c}
})
async function run(path){
  const {Ride}=await import(prefix(path)+'physics.ts')
  const {preflight}=await import(prefix(path)+'prepare.ts')
  const {rhythm}=await import(prefix(path)+'analysis.ts')
  const stats=Object.fromEntries(controls.map(test=>[test,{
    triggered:0,completed:0,top:0,uphill:0,middle:0,flatOrUphill:0,boosts:0,unfinished:0,maxClearance:0
  }]))
  const failed=[],suppressed=[],smoothed=[]
  const landed={}
  for(const {i,c} of charts){
    let verified
    try{verified=preflight(structuredClone(c))}
    catch(e){failed.push([i,String(e)]);continue}
    const {plan}=verified
    if(plan.smoothing)smoothed.push(i)
    for(const t of plan.audit.suppressed)suppressed.push([i,t])
    for(const test of controls){
      const r=new Ride(verified),sum=stats[test]
      let active=false,boosted=false,tap=false,start=-1,id='',rng
      for(let k=1;k<=c.duration*60;k++){
        let dive=r.referenceDive?.()??(r.grounded?r.course.at(r.x).slope<0:r.vy<0)
        if(active){
          const t=r.time-start
          if(test==='held')dive=true
          if(test==='early')dive=t>.65
          if(test==='late')dive=r.vy<-6
          if(test==='none')dive=false
          if(test==='taps'){if(rng()<.13)tap=!tap;dive=tap}
          if((test==='boost'||test==='lateboost')&&!boosted&&t>(test==='boost'?.48:2.9)&&rhythm(verified,r.time).distance<.09){
            boosted=r.boost()
            if(boosted)sum.boosts++
          }
        }
        r.advance(k/60,dive)
        if(r.events.some(e=>e.type==='drop')){
          if(active)sum.unfinished++
          start=r.lastDrop
          active=true
          id=[i,r.section,test].join('/')
          rng=randomStream(33771+i*71+r.section*167)
          boosted=false
          tap=false
          sum.triggered++
        }
        if(active){
          sum.maxClearance=Math.max(sum.maxClearance,r.height)
          if(r.grounded){
            const a=r.course.at(r.x)
            const phase=a.arc.dy<0?a.progress:a.progress-1
            sum.completed++
            if(Math.abs(phase)<.18)sum.top++
            if(phase<0)sum.uphill++
            if(a.slope>=-.085)sum.flatOrUphill++
            if(phase>.18&&phase<.82)sum.middle++
            landed[id]=phase
            active=false
          }
        }
        r.events.length=0
      }
      if(active)sum.unfinished++
    }
  }
  return {failed,suppressed,smoothed,stats,landed}
}
try{
  for(const [name,body] of Object.entries(frozen())){
    const path=join(folder,name)
    mkdirSync(dirname(path),{recursive:true})
    writeFileSync(path,body)
  }
  const previous=await run(old),next=await run(current)
  const paired={}
  for(const test of controls){
    const ids=Object.keys(previous.landed).filter(k=>k.endsWith('/'+test)&&k in next.landed)
    const result={count:ids.length}
    for(const [i,set] of [previous,next].entries()){
      const values=ids.map(k=>set.landed[k])
      result[names[i]]={top:values.filter(p=>Math.abs(p)<.18).length,uphill:values.filter(p=>p<0).length,
        middle:values.filter(p=>p>.18&&p<.82).length}
    }
    paired[test]=result
  }
  const analysis={count,seed:87931,requested:charts.reduce((a,{c})=>a+c.sections.length-1,0),
    definitions,top:'within 18% of the adjacent face on either side of the crest',
    middle:'18% to 82% down the descending face',paired,previous,current:next}
  delete previous.landed
  delete next.landed
  for(const key of names){
    const {stats,failed,smoothed,suppressed}=analysis[key]
    console.log(key,{failed:failed.length,smoothed:smoothed.length,suppressed:suppressed.length})
    console.table(stats)
  }
  if(process.argv[3])writeFileSync(process.argv[3],JSON.stringify(analysis,null,2)+'\n')
}finally{rmSync(folder,{recursive:true,force:true})}
