/** Research build only. A single import in the live worker pipeline.
 * Do not compare the wall times here with a bundled replay using a cache. */
import {makeTrack,openFile} from '@subject/sound.ts'
import {Ride} from '@subject/physics.ts'

type Flags={quick?:boolean,abort?:'decoding'|'guide'|'network'|'plan'|'layers'|'worker',lock?:'none'|'workers'|'wasm'|'parser'|'failure'|'weights'|'stale',exercise?:boolean}
const WorkerClass=window.Worker
const nativeFetch=window.fetch
const nativeWasm=window.WebAssembly
const nativeBinary=Uint8Array.fromBase64
const frame=()=>new Promise<void>(r=>requestAnimationFrame(()=>r()))
const now=()=>performance.now()
const heap=()=>performance.memory?.usedJSHeapSize??null
const digest=(a:any)=>{
 // Non-cryptographic identity check only for controlled public probes.
 let h=0x811c9dc5
 const text=JSON.stringify(a)
 for(let i=0;i<text.length;i++)h=Math.imul(h^text.charCodeAt(i),0x01000193)
 return (h>>>0).toString(16)
}
const pause=(ms:number)=>new Promise<void>(r=>setTimeout(r,ms))
let active=false
async function measure(flags:Flags={}){
 if(active)throw Error('Two simultaneous benchmark jobs')
 active=true
 const file=document.querySelector('input')!.files![0]
 const {lock,abort}=flags
 const blocked=lock==='workers'
 const source=new AbortController()
 const marks:any={},progress:number[]=[],trace:any=[],gaps:number[]=[],tasks:number[]=[],workers:any[]=[]
 let last=0,start=0,ended=0,rejected=0,cost,slipped=0,corrupt=0,stall=0,where:string
 let maxHeap=0,who=0,cancelled=0,sent=0
 const observer=PerformanceObserver.supportedEntryTypes.includes('longtask')?new PerformanceObserver(list=>{
   for(const e of list.getEntries())if(e.startTime>=start)tasks.push(e.duration)
 }):null
 const record=(name:string)=>{marks[name]??=now()-start}
 function suggest(at:string){
   if(abort!==at||source.signal.aborted||sent)return
   sent=now()
   where=at
   setTimeout(()=>{cancelled=now();source.abort()},25)
 }
 const sampler=()=>{
   const t=now()
   if(!ended){
     gaps.push(t-last);last=t
     maxHeap=Math.max(maxHeap,heap()??0)
     requestAnimationFrame(sampler)
   }
 }
 class Meter extends WorkerClass{
   serial=++who
   stats:any={created:now()-start,calls:0,ends:0}
   constructor(...args:any[]){
     if(blocked)throw new DOMException('Denied','SecurityError')
     super(...args as [string])
     workers.push(this.stats)
     this.addEventListener('message',({data})=>{
       const w=this.stats
       if(data.beat){(w.init??=[]).push(data.init);(w.eval??=[]).push(data.inference);w.ends++}
       if(data.chart||data.duration!=null)w.ends++
       if(data.__spans)trace.push(...data.__spans)
       if(data.chart?.__spans)trace.push(...data.chart.__spans)
       if(w.stopped)slipped++
     })
   }
   override postMessage(data:any,transfer:any){
     if(data.resume)return super.postMessage(data)
     const w=this.stats
     w.type=data.slice?'network':'worker'
     record(w.type)
     w.calls++
     suggest(w.type)
     if(lock==='parser'&&w.type==='worker')throw new Error('transfer denied')
     if(lock==='failure'&&w.type==='worker'){
       // Clone transfers ownership like a worker that crashes after dispatch.
       structuredClone(data,{transfer})
       setTimeout(()=>this.dispatchEvent(new ErrorEvent('error',{message:'simulated crash',cancelable:true})),8)
       return
     }
     if(lock==='stale'&&data.id!=null){
       const stale={id:data.id-1,task:data.task,chart:{duration:-1},failed:true,beat:[],bar:[]}
       setTimeout(()=>this.onmessage?.(new MessageEvent('message',{data:stale})),0)
     }
     super.postMessage(data,transfer)
   }
   override terminate(){
     this.stats.stopped=now()-start
     super.terminate()
   }
 }
 if(lock==='wasm')Object.defineProperty(window,'WebAssembly',{configurable:true,value:undefined})
 if(lock==='weights'&&nativeBinary)Uint8Array.fromBase64=raw=>{
   const value=nativeBinary.call(Uint8Array,raw)
   if(value.length>1600){value[1200]^=13;corrupt++}
   return value
 }
 if(lock==='weights')window.fetch=async(...args:any[])=>{
   const r=await nativeFetch(...args)
   const bin=await r.arrayBuffer()
   if(bin.byteLength>1500000){
     new Uint8Array(bin)[803]^=42
     corrupt++
   }
   return new Response(bin,{headers:r.headers,status:r.status})
 }
 window.Worker=Meter as any
 let result:any={}
 let before=heap(),atControl
 try{
   await frame()
   observer?.observe({entryTypes:['longtask']})
   start=last=now()
   requestAnimationFrame(sampler)
   const read=openFile(file,source.signal)
   suggest('decoding')
   const clip=await read
   record('decode')
   const audible=clip.audio
   const middle=Math.floor(audible.length*.55)
   const old=[audible.getChannelData(0)[middle],audible.getChannelData(audible.numberOfChannels-1)[middle]]
   result.duration=audible.duration
   result.samples=audible.length
   result.channels=audible.numberOfChannels
   suggest('guide')
   const track=await makeTrack(clip,source.signal,(_:string,v:number)=>{
      if(Number.isFinite(v))progress.push(v)
    },flags.quick?AbortSignal.abort():undefined,(name:string,stats:any)=>{
      record(name);suggest(name);if(stats)cost=stats
    })
   record('ready')
   const {chart:c}=track
   const rider=new Ride(c)
   rider.advance(1/60,false)
   record('control')
   atControl=heap()
   if(!c.plan?.checked||c.plan.checked.misses!==0||c.duration<=0||Math.abs(c.duration-audible.duration)>.003)throw Error('Unsafe analysis')
   if(audible!==track.audio||audible.getChannelData(0)[middle]!==old[0]||
    audible.getChannelData(audible.numberOfChannels-1)[middle]!==old[1])throw Error('Playback changed')
   const listen=c.listening
   result.chart={identity:digest({beats:c.beats,plan:c.plan.peaks,timing:c.timing}),neural:c.tracking.neural,
     bpm:c.bpm,passes:c.plan.reference.passes.length,launches:c.sections.filter(s=>s.launch).length,
     smooth:c.plan.smoothing,fallback:!!c.plan.audit.fallback,
     details:listen?.layers.detail,parts:listen?.layers.parts.profile,story:listen?.story.model,
     associated:listen?.story.association,notice:!!track.notice}
   await frame()
   record('nextPaint')
 }catch(e:any){
   rejected=now()
   if(!source.signal.aborted)result.error=String(e.name)+': '+String(e.message).slice(0,95)
 }finally{
   ended=now()
   window.Worker=WorkerClass
   if(nativeBinary)Uint8Array.fromBase64=nativeBinary
   window.fetch=nativeFetch
   if(lock==='wasm')Object.defineProperty(window,'WebAssembly',{configurable:true,value:nativeWasm})
   await frame()
   if(abort||flags.exercise)await pause(60)
   observer?.disconnect()
   active=false
 }
 const late=Math.max(0,...workers.map(w=>(w.stopped??Infinity)+start-cancelled))
 const stamps={}
 for(let i=0;i<trace.length;i++){
   const [key,t]=trace[i]
   if(i+1<trace.length)stamps[key]=trace[i+1][1]-t
 }
 for(const v of gaps)if(v>50)stall+=v
 return {...result,marks,workers,cost,stages:stamps,slipped,corrupt,aborted:source.signal.aborted,
   cancel:sent?{stage:where,dispatch:cancelled-sent-25,ack:rejected-cancelled,stop:late,requested:sent-start}:undefined,
   progress:{n:progress.length,end:progress.at(-1),back:progress.filter((x,i)=>x<progress[i-1]).length},
   frames:{n:gaps.length,slow:gaps.filter(d=>d>32).length,pause:stall,worst:Math.max(...gaps),stalls:gaps.filter(d=>d>50).length,
     tasks:tasks.length,task:Math.max(0,...tasks),blocked:tasks.reduce((a,t)=>a+t,0)},
   memory:{before,maxHeap,atControl,after:heap()},ended:ended-start}
}
Object.assign(window,{measure})
