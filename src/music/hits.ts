import { checksum } from './integrity.ts'
import { run, stage } from './pass.ts'
import packed from '../../engine/hits.json' with {type:'json'}
import type { Air } from './tiles.ts'
import { transientHead } from './hit-model.ts'
import { classify, transientSteps, type OnsetInput } from './transients.ts'

/** These are synthetic-control scores, not instrument probabilities.
 * Do not turn them into timing windows or competitive bonuses. */
export function unpackHead(model:typeof packed){
  if(model.version!==1||model.width!==14||model.outputs!==3||
    !model.thresholds.every(x=>Number.isFinite(x)&&x>.05&&x<1)||model.thresholds.length!==3)throw Error('Invalid local transient model')
  const s=atob(model.data)
  if(s.length!==1266||checksum(Uint8Array.from(s,c=>c.charCodeAt(0)))!==model.digest)throw Error('Incomplete transient model')
  const p=new Float32Array(s.length/2)
  for(let i=0;i<p.length;i++){
    const u=s.charCodeAt(2*i)+256*s.charCodeAt(2*i+1)
    const exp=(u>>10)&31,base=u&1023
    if(exp===31)throw Error('Invalid value in transient model')
    p[i]=(u&32768?-1:1)*(exp?(1+base/1024)*2**(exp-15):base*2**-24)
  }
  return p
}
let cached:ReturnType<typeof transientHead>|null|undefined
export function transientModel(){
  if(cached===undefined)try{cached=transientHead(unpackHead(packed),packed.width)}catch{cached=null}
  return cached
}
export function localHits(inputs:OnsetInput[],duration:number){
  const predict=transientModel()
  return predict?classify(inputs,duration,predict,packed.thresholds):classify(inputs,duration)
}
export function* footprintSteps(pcm:Float32Array,rate:number,air?:Air){
  const candidates=yield* stage(transientSteps(pcm,rate,air),0,.94)
  return air?localHits(candidates,pcm.length/rate):classify(candidates,pcm.length/rate)
}

export function footprints(...params:Parameters<typeof footprintSteps>){return run(footprintSteps(...params))}
