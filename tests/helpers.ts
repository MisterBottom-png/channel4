import { analyze, HZ, type Chart } from '../src/analysis.ts'
import { Ride, type RideEvent } from '../src/physics.ts'
import { randomStream } from '../src/math.ts'

/** A testing signal with known onsets, variable dynamics and no musical content. */
export function impulseSequence(bpm:number,duration=34,extra=false) {
  const hz=12000
  const samples=new Float32Array(Math.round(hz*duration))
  const rnd=randomStream(2582)
  const hit=(sec:number,strength:number,roll=89)=>{
    const at=Math.round(sec*hz)
    for(let i=0;i<hz*.091&&i+at<samples.length;i++){
      const dt=i/hz
      samples[at+i]+=strength*Math.exp(-dt*38)*(.87*Math.sin(dt*roll*Math.PI*2)+.27*(rnd()-.5))
    }
  }
  for(let n=0;n*60/bpm<duration;n++){
    const t=n*60/bpm+.071
    const scale=t<duration*.36?.35:1
    hit(t,n%4===0?scale:scale*.82)
    if(extra){
      hit(t+30/bpm,scale*.241,440)
      if(n%7===2)hit(t+45/bpm,scale*.119,2000)
    }
  }
  return analyze(samples,hz)
}
export function steady(bpm=128,seconds=64,count=4):Chart {
  const n=Math.ceil(seconds*HZ)
  const beats=Float32Array.from({length:Math.ceil(seconds*bpm/60)+16},(_,i)=>60*i/bpm)
  const curve=(x:number)=>new Float32Array(n).fill(x)
  const meter={numerator:count,denominator:4 as const,pulses:count,groups:[count],confidence:1}
  const tempo=Array.from(beats.filter(t=>t<seconds),time=>({time,bpm,confidence:1}))
  const bars=tempo.filter((_,i)=>!(i%count)).map(({time:start},i)=>({
    start,end:Math.min(seconds,start+count*60/bpm),beat:i*count,meter,
  }))
  return {beatWeight:curve(1),expression:curve(.32),attacks:[],timing:[{start:0,end:seconds,mode:'beat'}],duration:seconds,bpm,seed:814251,beats,energy:curve(.62),bass:curve(.64),sparkle:curve(.56),onset:curve(.22),
    mids:curve(.5),flux:curve(.6),centroid:curve(.45),roughness:curve(0),register:curve(0),voicing:curve(0),
    contour:curve(0),spectrum:curve(0),chroma:curve(0),anticipation:curve(0),tension:curve(.4),release:curve(0),
    tracking:{decisions:[],path:'spectral',quality:0,agreement:0,neural:false,supportedBeats:new Float32Array(0),supportedBars:new Float32Array(0)},
    pulseConfidence:1,meter,bars,tempo,accent:beats.map((_,i)=>i%count?.3:1),
    downbeats:Float32Array.from(bars,b=>b.start),phrases:[],cues:[],
    sections:[{start:0,end:seconds,label:'A',novelty:0,energy:.62,bass:.64,sparkle:.56,launch:false}]}
}
export const ideal=(r:Ride)=>r.grounded?r.course.at(r.x).slope<0:r.vy<0
export function simulate(chart:Chart,fn:(r:Ride)=>boolean,frames=60) {
  const ride=new Ride(chart)
  const events:RideEvent[]=[]
  for(let i=1;i<=Math.ceil(frames*chart.duration);i++){
    ride.advance(i/frames,fn(ride))
    events.push(...ride.events.splice(0))
  }
  return {ride,events}
}
