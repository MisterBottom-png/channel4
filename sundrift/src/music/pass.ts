/** A pass always visits exactly the same samples in exactly the same
 * order. Progress is a completed fraction, never a clock or a timeout. */
export type Pass<T>=Generator<number,T,void>
export function run<T>(steps:Pass<T>,notify?:(fraction:number)=>void){
  for(;;){
    const step=steps.next()
    if(step.done)return step.value
    notify?.(step.value)
  }
}
export function* stage<T>(steps:Pass<T>,start:number,end:number):Pass<T>{
  for(;;){
    const step=steps.next()
    if(step.done){
      yield end
      return step.value
    }
    yield start+step.value*(end-start)
  }
}
function nextTask(){
  const target=globalThis as typeof globalThis&{scheduler?:{yield?:()=>Promise<void>}}
  if(target.scheduler?.yield)return target.scheduler.yield()
  // Promise.resolve alone would starve input, rendering and AbortSignal.
  return new Promise<void>(resume=>setTimeout(resume,0))
}
export async function cooperate<T>(steps:Pass<T>,signal:AbortSignal,notify?:(fraction:number)=>void,ms=8){
  let slice=performance.now()
  try{
    for(;;){
      signal.throwIfAborted()
      const step=steps.next()
      if(step.done)return step.value
      const now=performance.now()
      if(now-slice>=ms){
        notify?.(step.value)
        await nextTask()
        slice=performance.now()
      }
    }
  }finally{
    if(signal.aborted)steps.return(undefined as T)
  }
}
