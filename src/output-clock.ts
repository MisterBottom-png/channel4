import { clamp } from './math.ts'

/** Residual correction after the automatic speaker estimate. Units are
 * milliseconds. Positive moves the visuals and input clock later. */
export const earliest=-200,latest=400,step=5
export const adjustment=(ms:number)=>Number.isFinite(ms)?clamp(Math.round(ms/step)*step,earliest,latest):0

type Clock=Pick<AudioContext,'currentTime'> & Partial<Pick<AudioContext,'outputLatency'|'getOutputTimestamp'>>
export function outputClock(ctx:Clock,frameNow?:number) {
  const graph=ctx.currentTime
  const estimate=ctx.outputLatency
  const latency=estimate && estimate>0 && estimate<=.8 ? estimate : 0
  const stamp=ctx.getOutputTimestamp?.()
  if(stamp?.performanceTime && stamp.contextTime!==undefined && stamp.contextTime>=0){
    const age=((frameNow??performance.now())-stamp.performanceTime)*.001
    const head=stamp.contextTime
    const at=head+Math.max(0,age)
    if(age>=-.05 && age<.5 && at>=graph-.8 && at<=graph+.05){
      // Some engines return (currentTime - latency, now - latency).
      // Extrapolating that pair cancels the device delay exactly. Detect
      // the relationship between clocks without identifying the browser.
      if(latency>0 && Math.abs(age-latency)<=.003 && Math.abs(graph-head-latency)<=.003)
        return Math.min(graph,head)
      return Math.min(graph,at)
    }
  }
  // An absent or implausible timestamp does not imply a known device delay.
  return Math.max(0,graph-latency)
}

/** Track clock for both the board and input. Only the leading picture may
 * reach the end early. Wait for the playback clock as well before stopping. */
export class PlaybackPosition {
  output=0
  length=0
  complete=false
  begin(length:number,from:number){
    this.output=from
    this.length=length
    this.complete=false
  }
  advance(audible:number,shift:number) {
    this.output=clamp(audible-shift,this.output,this.length)
    this.complete = audible>=this.length && this.output>=this.length
    return this.output
  }
}
// After pausing, the last frame sent to the output can differ from the
// visible position. Resume at the next source sample. A short preroll lets
// the picture catch up without skipping an opening or repeating music.
export function playbackPlan(now:number,visible:number,source:number,shift:number){
  const at=now+.018+Math.max(0,source-visible-shift)
  return {at,origin:at-source}
}
export const countIn=.75
export const tickCount=24
/** Each second, a small amber target lights as a dot passes its center.
 * The phase calculation is shared with the independent device check. */
export function syncPulse(elapsed:number,ms:number) {
  const t=elapsed-countIn-adjustment(ms)*.001
  const index=Math.floor(t),phase=t-index
  return {index,phase,active:index>=0&&index<tickCount,done:t>=tickCount}
}
export function playTicks(ctx:AudioContext) {
  const hz=ctx.sampleRate
  // Only short test clicks, synthesized locally. No microphone or file input.
  const tone=ctx.createBuffer(1,hz,hz)
  const data=tone.getChannelData(0)
  for(let i=0;i<.025*hz;i++){
    const t=i/hz
    data[i]=.21*Math.sin(2*Math.PI*1200*t)*Math.exp(-t*180)
  }
  const node=ctx.createBufferSource()
  node.buffer=tone
  node.loop=true
  // This is a separate, explicitly started volume-limited listening test.
  node.connect(ctx.destination)
  const start=ctx.currentTime+.065
  node.start(start+countIn)
  node.stop(start+countIn+tickCount-.5)
  let stopped=false
  return {
    read:(ms:number)=>syncPulse(outputClock(ctx)-start,ms),
    stop:()=>{
      if(stopped)return
      stopped=true
      node.stop()
      node.disconnect()
    },
  }
}
