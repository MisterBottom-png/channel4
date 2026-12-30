/** Validate once per analysis worker. Both paths use the same local
 * parameters. Refused SIMD uses byte arithmetic in JS. Failed weights
 * leave the measured drum, low-line and leading gesture paths available. */
import asset from '../../engine/instruments.json' with {type:'json'}
import { checksum } from './integrity.ts'
import { colorSteps, type Shape } from './color.ts'
import type { Strand } from './streams.ts'
import type { Field } from './field.ts'
import { tables, type DecisionRule } from './parts.ts'
import { readTimbre, timbreSteps, type TimbreFile } from './timbre.ts'
import { stage } from './pass.ts'

interface Asset{model:TimbreFile;policy:DecisionRule[];digest:string}
export function activityModel({model,policy,digest}:Asset,scalar=false){
  const key=[model.digest,policy.map(({ab,op,high})=>[...ab,op,high])]
  if(checksum(new TextEncoder().encode(JSON.stringify(key)))!==digest)throw Error('Incorrect activity settings')
  return {model:readTimbre(model,scalar),policy:tables(policy)}
}
let ready:ReturnType<typeof activityModel>|undefined|null
export function* recognize(field:Field,p:Shape,lines:Strand[]){
  if(!field.mel)return
  if(ready===undefined)try{ready=activityModel(asset)}catch{ready=null}
  if(!ready)return
  const inputs=yield* stage(colorSteps(field,p,lines),0,.23)
  const values=yield* stage(timbreSteps(inputs,ready.model),.23,1)
  return {inputs,values,policy:ready.policy}
}
