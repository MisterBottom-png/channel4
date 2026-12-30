import { instantiate, type ModelFiles, type Slice } from './music/beat-model.ts'

let predict:ReturnType<typeof instantiate>|undefined
self.addEventListener('message',({data}:MessageEvent<{id:number,task:number,slice:Slice,files?:ModelFiles}>)=>{
  const {id,task}=data
  try {
    const begin=performance.now()
    if(data.files)predict=instantiate(data.files)
    if(!predict)throw new Error('Missing beat model')
    const ready=performance.now()
    const {beat,bar}=predict(data.slice)
    if(!beat.every(Number.isFinite)||!bar.every(Number.isFinite))throw new Error('Invalid activations')
    self.postMessage({id,task,beat,bar,init:ready-begin,inference:performance.now()-ready},{transfer:[beat.buffer,bar.buffer]})
  }catch{self.postMessage({id,task,error:true})}
})
