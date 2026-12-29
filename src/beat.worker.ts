import { instantiate, type ModelFiles, type Slice } from './music/beat-model.ts'

let predict:ReturnType<typeof instantiate>|undefined
self.addEventListener('message',({data}:MessageEvent<{slice:Slice,files?:ModelFiles}>)=>{
  try {
    if(data.files)predict=instantiate(data.files)
    if(!predict)throw new Error('Missing beat model')
    const {beat,bar}=predict(data.slice)
    if(!beat.every(Number.isFinite)||!bar.every(Number.isFinite))throw new Error('Invalid activations')
    self.postMessage({beat,bar},{transfer:[beat.buffer,bar.buffer]})
  }catch{self.postMessage({error:true})}
})
