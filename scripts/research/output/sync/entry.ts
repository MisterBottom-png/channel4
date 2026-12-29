/** Test the production graph clock and diving controller against a separate
 * virtual output. No timestamps from the output are used by this page. */
import { Sound,decodeSong,type Track } from '../../../../src/sound.ts'
import { Ride } from '../../../../src/physics.ts'

const frame=()=>new Promise<void>(resolve=>requestAnimationFrame(()=>resolve()))
async function load(url:string,index:number,cutoff:number,adjustmentMs:number){
  const track=await decodeSong({url,title:'Signal',genre:'',length:0,colors:['','','']},index,new AbortController().signal)
  const r=new Ride(track.chart)
  const all=r.course.arcs.filter(x=>x.start>=0&&x.start<track.chart.duration&&x.dy<0)
  const peaks=all.filter(x=>x.start>0&&x.start<=cutoff)
  const signals=[.5,...peaks.map(x=>x.start),cutoff+1]
  const {sampleRate,length,numberOfChannels}=track.audio
  // The actual course has already been computed from the complete recording.
  // Place test signals directly at the intended positions in its sample clock.
  const test=new AudioBuffer({sampleRate,length,numberOfChannels})
  const src=test.getChannelData(0)
  for(const time of signals){
    const from=Math.round(time*sampleRate)
    for(let i=0;i<Math.round(.006*sampleRate);i++)src[from+i]=.74*Math.sin(2*Math.PI*1500*i/sampleRate)
  }
  for(let i=1;i<numberOfChannels;i++)test.copyToChannel(src,i)
  const marked:Track={...track,audio:test}
  const button=document.querySelector('button')!
  const draw=document.querySelector('canvas')!.getContext('2d')!
  let finish:(v:unknown)=>void,failed:(ex:unknown)=>void
  const result=new Promise((res,rej)=>{finish=res;failed=rej})
  Object.assign(window,{measured:result})
  async function begin(){
    const game=new Sound()
    game.syncMs=adjustmentMs
    await game.ready()
    const ctx=(game as unknown as {ctx:AudioContext}).ctx
    if(ctx.state!=='running')throw Error('Missing audio context')
    // Let the browser and the output pipeline settle before starting.
    const warm=performance.now()
    do{ await frame() }while(performance.now()-warm<800)
    const points:{t:number;seen:number;graph:number;audio:number;age:number|null;est:number|null;stamp:number|null;base:number|null}[]=[]
    const intervals:number[]=[],timers:number[]=[]
    let index=0,previous=performance.now(),hold=false
    game.start(marked)
    const start=Date.now()
    while(true){
      await frame()
      const before=performance.now(), at=game.time
      intervals.push(before-previous)
      previous=before
      r.advance(at,hold)
      const seen=Date.now()
      timers.push(seen-performance.timeOrigin-performance.now())
      const stamp=ctx.getOutputTimestamp?.()
      while(index<peaks.length){
        const p=peaks[index]
        if((r.course.arc?.(p.index)??p).x>r.x)break
        points.push({t:p.start,seen,graph:ctx.currentTime,audio:at,
          age:stamp?.performanceTime?performance.now()-stamp.performanceTime:null,
          stamp:stamp?.contextTime??null,base:ctx.baseLatency===undefined?null:1000*ctx.baseLatency,
          est:ctx.outputLatency===undefined?null:1000*ctx.outputLatency})
        index++
      }
      hold=r.grounded?r.course.at(r.x).slope<0:r.vy<0
      r.events.length=0
      draw.fillStyle=index%2?'#089eab':'#c0534f'
      draw.fillRect(0,0,96,24)
      if(at>=cutoff+1.6)break
      if(seen-start>(cutoff+10)*1000)throw Error('Playback clock stalled')
    }
    game.stop()
    await ctx.close()
    finish({ctxRate:ctx.sampleRate,start,points,intervals,timers})
  }
  button.onclick=()=>begin().catch(failed)
  return {sampleRate,duration:track.chart.duration,crests:all.map(x=>x.start),signals,neural:!!track.chart.tracking?.neural}
}
Object.assign(window,{load})

/** Same period, presentation clock, latency estimate and actual clicks as Help.
 * The virtual listener does not send timing information back to this page. */
function calibrate(){
  const draw=document.querySelector('canvas')!.getContext('2d')!
  let finish:(v:unknown)=>void,failed:(ex:unknown)=>void
  const result=new Promise((res,rej)=>{finish=res;failed=rej})
  Object.assign(window,{measured:result})
  async function begin(){
    const game=new Sound()
    await game.ready()
    const ctx=(game as unknown as {ctx:AudioContext}).ctx
    if(ctx.state!=='running')throw Error('Missing audio context during calibration')
    const warm=performance.now()
    do{ await frame() }while(performance.now()-warm<800)
    const start=Date.now()
    const ticks=game.testClicks(),pulses:{index:number;seen:number}[]=[]
    try {
      while(true){
        await frame()
        const {index,phase,active}=ticks.read(0)
        if(active && phase<.115 && index!==(pulses.at(-1)?.index??-1))
          pulses.push({index,seen:Date.now()-start})
        draw.fillStyle=active&&phase<.115?'#ffed93':'#180928'
        draw.fillRect(0,0,96,24)
        if(index>11 || (index===11 && phase>=.42))break
        if(Date.now()-start>20000)throw Error('Calibration stalled')
      }
    }finally{
      ticks.stop()
      await ctx.close()
    }
    finish({pulses,start,ctxRate:ctx.sampleRate})
  }
  document.querySelector('button')!.onclick=()=>begin().catch(failed)
}
Object.assign(window,{calibrate})
