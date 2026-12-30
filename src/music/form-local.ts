import { legacyPolicy } from './model-policy.ts'
import packed from '../../engine/structure.json' with {type:'json'}
import family from '../../engine/family.json' with {type:'json'}
import { checksum } from './integrity.ts'
import { stage } from './pass.ts'
import { descriptorSteps,WIDTH } from './form-input.ts'
import { extended,predictSteps,unpackForm,type FormModel } from './form-context.ts'

let memo:FormModel|null|undefined
let association:Float32Array|null|undefined

/** Unpacking and inference are lazy. No activation or descriptor from
 * a previous recording is ever retained here. */
export function localForm(){
  if(memo===undefined){
    try{memo=legacyPolicy(packed)?unpackForm(packed):null}catch{memo=null}
  }
  return memo
}
export function localFamily(){
  if(association===undefined){
    try{
      const data=Float32Array.from(family.weights)
      const canonical=new DataView(new ArrayBuffer(data.byteLength))
      for(let k=0;k<data.length;k++)canonical.setFloat32(k*4,data[k],true)
      const valid=family.version===1&&data.length===30&&data.every(Number.isFinite)&&
        checksum(new Uint8Array(canonical.buffer))===family.digest
      association=valid?data:null
    }catch{association=null}
  }
  return association
}
export function* localFormSteps(chroma:Float32Array,rate:number,model=localForm()){
  if(!model)return
  const wide=model.width>WIDTH
  const {features,extra}=yield* stage(descriptorSteps(chroma,rate,wide),0,.57)
  return yield* stage(predictSteps(model,wide?extended(features,extra):features),.57,1)
}
