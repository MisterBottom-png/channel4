import { legacyPolicy } from './model-policy.ts'
import packed from '../../engine/structure.json' with {type:'json'}
import contextual from '../../engine/contexts.json' with {type:'json'}
import kernel from '../../engine/instruments.json' with {type:'json'}
import { formPairSteps,openForm,type FormPair } from './form-pair.ts'
import family from '../../engine/family.json' with {type:'json'}
import { checksum } from './integrity.ts'
import { stage } from './pass.ts'
import { descriptorSteps,WIDTH } from './form-input.ts'
import { extended,predictSteps,unpackForm,type FormModel } from './form-context.ts'

let active:FormPair|null|undefined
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
/** Validate the chosen blend and both byte streams before allowing a
 * section candidate. A missing SIMD implementation uses the same codes
 * and weights. The previous context model stays available as fallback. */
export function pairedModel(asset=contextual){
  if(asset.digest!=='5a022a1ce8866cd57fbf522435db4810ae5b6d5dee736b252f97d703c4f518fd')
    throw Error('Unsupported structure package')
  return openForm(asset,kernel.model)
}
export function localContext(){
  if(active===undefined){
    try{active=pairedModel()}catch{active=null}
  }
  return active??localForm()
}

export function* localFormSteps(chroma:Float32Array,rate:number,model:FormPair|FormModel|null=localContext()){
  if(model&&'head' in model)return yield* formPairSteps(chroma,rate,model)
  const prior=yield* previousSteps(chroma,rate,model)
  if(prior)return {...prior,recovered:true}
}

function* previousSteps(chroma:Float32Array,rate:number,model:FormModel|null){
  if(!model)return
  const wide=model.width>WIDTH
  const {features,extra}=yield* stage(descriptorSteps(chroma,rate,wide),0,.57)
  return yield* stage(predictSteps(model,wide?extended(features,extra):features),.57,1)
}
