import { transfers } from './music/listening.ts'
import { run } from './music/pass.ts'
import { listenSteps, resumeSteps } from './prepare.ts'
import type { Observation } from './analysis.ts'
import type { SpatialAir } from './music/spatial.ts'
import type { Evidence } from './music/beat-model.ts'

type Request={id:number;evidence?:Evidence}&(
  {pcm:Float32Array;rate:number;air:SpatialAir;pending:boolean}|{resume:true}
)
/** One worker per job. Measurements are independent of the neural clock
 * until choosePulse. Complete that prefix exactly once, then release the
 * raw input and the tracking scratch space while waiting for the clock. */
let waiting:{id:number;input:Observation}|undefined
let last=-1
self.addEventListener('message', ({data}:MessageEvent<Request>)=>{
  const {id,evidence}=data
  function notify(fraction:number){
    if(fraction<last+.014)return
    last=fraction
    self.postMessage({id,fraction})
  }
  try{
    let input:Observation
    if('resume' in data){
      if(!waiting||waiting.id!==id)return
      input=waiting.input
      waiting=undefined
    }else{
      if(waiting)return
      input=run(listenSteps(data.pcm,data.rate,data.air),notify)
      if(data.pending){waiting={id,input};return}
    }
    const chart=run(resumeSteps(input,evidence),notify)
    self.postMessage({id,chart},{transfer:transfers(chart)})
  }catch{
    self.postMessage({id,failed:true})
  }
})
