import { logMels } from './mel.ts'
/** Small CPU model for local files. The engine is stateless between calls.
 * A worker owns the memory until the analysis is complete or cancelled. */
const COUNT=2099480,WINDOW=1500,EDGE=6,KEEP=WINDOW-2*EDGE
interface Engine {
  memory:WebAssembly.Memory
  params():number
  rotations():number
  spectrum():number
  output():number
  infer(t:number):number
  filter():number
  source():number
  samples():number
  resample(count:number):number
}
export type Evidence={beat:Float32Array,bar:Float32Array}
export type ModelFiles={wasm:ArrayBuffer,weights:ArrayBuffer,filter:ArrayBuffer}

export function instantiate({wasm,weights,filter}:ModelFiles){
  const module=new WebAssembly.Module(wasm)
  const engine=new WebAssembly.Instance(module).exports as unknown as Engine
  const ram=engine.memory.buffer
  const params=new Float32Array(ram,engine.params(),COUNT)
  if(weights.byteLength===COUNT*4)params.set(new Float32Array(weights))
  else {
    if(weights.byteLength!==COUNT*2)throw new Error('Invalid beat model')
    const u=new Uint16Array(weights)
    const table=new Float32Array(65536)
    for(let i=0;i<table.length;i++){
      const e=(i>>10)&31
      table[i]=(i&32768?-1:1)*(e===0?(i&1023)*2**-24:(1+(i&1023)/1024)*2**(e-15))
    }
    for(let i=0;i<COUNT;i++)params[i]=table[u[i]]
  }
  // Exact shared rotary embedding. Rounding these frequencies to half precision
  // would accumulate phase errors over a 30 s window.
  const rotary=new Float32Array(ram,engine.rotations(),WINDOW*32)
  for(let i=0;i<16;i++){
    const frequency=Math.fround(1/Math.fround(10000**(i/16)))
    for(let t=0;t<WINDOW;t++){
      const angle=Math.fround(frequency*t)
      rotary[t*32+i*2]=Math.cos(angle)
      rotary[t*32+i*2+1]=Math.sin(angle)
    }
  }
  const input=new Float32Array(ram,engine.spectrum(),WINDOW*128)
  const result=new Float32Array(ram,engine.output(),WINDOW*2)
  const taps=new Float32Array(filter)
  if(taps.length!==147*544)throw new Error('Invalid resampler')
  new Float32Array(ram,engine.filter(),taps.length).set(taps)
  return function predict({signal,skip,offset,resampled,length}:Slice):Evidence{
    const first=offset-EDGE
    const frames=Math.min(WINDOW,length+2*EDGE)
    const a=Math.max(0,first),b=Math.min(length,first+frames)
    const steps=(b-a)*441+953
    const channel=new Float32Array(ram,engine.source(),Math.ceil(steps*320/147)+544)
    channel.fill(0)
    channel.set(signal,skip)
    if(engine.resample(steps)!==steps)throw new Error('Invalid analysis window')
    input.fill(0)
    logMels(new Float32Array(ram,engine.samples(),steps),a,resampled,b-a,input.subarray((a-first)*128))
    if(engine.infer(frames)!==COUNT)throw new Error('Incompatible beat model')
    return {beat:result.slice(EDGE,frames-EDGE),bar:result.slice(frames+EDGE,2*frames-EDGE)}
  }
}
export type Slice=ReturnType<typeof sliceAudio>
export function frameCount(samples:number){
  const resampled=Math.round(samples*147/320)
  return {resampled,length:Math.floor(resampled/441)+1}
}
export function sliceAudio(source:Float32Array,offset:number){
  const {resampled,length}=frameCount(source.length)
  const a=Math.max(0,offset-EDGE)
  const count=Math.min(length,offset+KEEP+EDGE)-a
  const from=(a-2)*960-271
  const size=Math.ceil((count*441+953)*320/147)+544
  const signal=source.slice(Math.max(0,from),from+size)
  return {signal,skip:Math.max(0,-from),offset,resampled,length}
}
export function windows(length:number){
  const result:number[]=[]
  for(let i=0;i<length;i+=KEEP)result.push(Math.min(i,Math.max(0,length-KEEP)))
  return result
}
/** Each edge gets six context frames. A short last window overlaps the
 * previous one. Always keep the first prediction, independent of job order. */
export function merge(length:number,parts:Evidence[]):Evidence {
  const beat=new Float32Array(length),bar=new Float32Array(length)
  const offsets=windows(length)
  for(let i=offsets.length-1;i>=0;i--){
    beat.set(parts[i].beat,offsets[i]);bar.set(parts[i].bar,offsets[i])
  }
  return {beat,bar}
}
