import {stage} from './pass.ts'
import {classify,transientSteps} from './transients.ts'
import {fieldSteps} from '../drums/quiet/fields.ts'
import {attach} from '../drums/ghost/duet.ts'
import {patches} from '../drums/ghost/patch.ts'
import type {SpatialAir} from './spatial.ts'
import detector from '../../engine/detector.json' with {type:'json'}

// The same frozen decoder runs in the analysis worker and main-thread fallback.
let model:ReturnType<typeof attach>|null|undefined
export function transientModel(){
  if(model===undefined)try{model=attach(detector)}catch{model=null}
  return model
}
export function* footprintSteps(pcm:Float32Array,rate:number,air?:SpatialAir){
  const m=air?.broad&&rate===12000?transientModel():null
  if(!m)return classify(yield* stage(transientSteps(pcm,rate,air),0,.94),pcm.length/rate)
  const inputs=yield* stage(fieldSteps(pcm,rate,air!),0,.52)
  return yield* stage(m.inferSteps(inputs,pcm.length/rate,()=>patches(null,null,air!.broad)),.52,1)
}
