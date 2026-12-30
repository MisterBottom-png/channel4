import { transfers } from './music/listening.ts'
import { run } from './music/pass.ts'
import { prepareSteps } from './prepare.ts'
import type { SpatialAir } from './music/spatial.ts'
import type { Evidence } from './music/beat-model.ts'

type Request={id:number,pcm:Float32Array,rate:number,evidence?:Evidence,air:SpatialAir}
self.addEventListener('message', ({data}:MessageEvent<Request>)=>{
  const {id,pcm,rate,evidence,air}=data
  let last=-1
  try{
    const chart=run(prepareSteps(pcm,rate,evidence,air),fraction=>{
      if(fraction<last+.014)return
      last=fraction
      self.postMessage({id,fraction})
    })
    self.postMessage({id,chart},{transfer:transfers(chart)})
  }catch{
    // Do not leak recording details through an unhandled worker error.
    self.postMessage({id,failed:true})
  }
})
