import { adjustment, outputClock, playbackPlan, PlaybackPosition, playTicks } from './output-clock.ts'
import { scenerySeed } from './music/identity.ts'
import { decodeAudio } from './music/mp3.ts'
import AnalysisWorker from './analyzer.worker?worker&inline'
import type { Chart } from './analysis.ts'
import { prepareSteps } from './prepare.ts'
import { cacheEntry, infer, type Progress, type RunCost } from './music/inference.ts'
import { positionedInput, type SpatialAir } from './music/spatial.ts'
import { transfers } from './music/listening.ts'
import { cooperate } from './music/pass.ts'
import { limits, allowSource, inspectSize, allowPlayback, overlap } from './music/limits.ts'
import type { Evidence } from './music/beat-model.ts'
import { clamp } from './math.ts'
import type { Feedback } from './physics.ts'

export interface SongInfo {
  title:string
  genre:string
  url:string
  length:number
  colors:[string,string,string]
}
export interface Track {
  id:string
  title:string
  genre:string
  audio:AudioBuffer
  chart:Chart
  notice?:string
  local:boolean
  index:number
}

/** The preview needs decoded audio, but never a beat grid or a course. */
export type Clip=Pick<Track,'title'|'genre'|'index'|'local'|'audio'> & {
  entry:Awaited<ReturnType<typeof cacheEntry>>
  layout:number
}
function budget(){
  const ram=(navigator as Navigator&{deviceMemory?:number}).deviceMemory
  return limits(ram,/iPhone|iPad|Android/i.test(navigator.userAgent)||navigator.maxTouchPoints>1)
}
async function openAudio(data:ArrayBuffer,signal:AbortSignal,bundled:boolean) {
  signal.throwIfAborted()
  // A fixed decode rate keeps local charts reproducible across audio devices.
  const entry=bundled?await cacheEntry(data):undefined
  signal.throwIfAborted()
  inspectSize(data,budget())
  const layout=scenerySeed(new Uint8Array(data))
  let audio:AudioBuffer
  try { audio = await decodeAudio(data) }
  catch { throw new Error('Can’t decode this file. Try an MP3 or WAV that plays in this browser.') }
  allowPlayback(audio.duration,audio.numberOfChannels,budget())
  if(audio.duration<1 || !Number.isFinite(audio.duration)) throw new Error('Choose an audio file at least one second long.')
  signal.throwIfAborted()
  return {audio,entry,layout}
}

let serial=0
type Material={pcm:Float32Array;air:SpatialAir}
type Trace=(step:string,data?:RunCost)=>void
function checkWorker(id:number,input:Material,evidence:Evidence|undefined,signal:AbortSignal,notify:(q:number)=>void,pending=false){
  let submit:((evidence:Evidence|undefined)=>void)|undefined
  // Resolve to a null chart on failure. In an overlapping job failure
  // may arrive before the clock result. No unhandled pending rejection.
  const done=new Promise<Chart>((resolve,reject)=>{
    signal.throwIfAborted()
    const worker=new AnalysisWorker()
    function cleanup(){
      submit=undefined
      worker.onerror=worker.onmessage=worker.onmessageerror=null
      signal.removeEventListener('abort',cancel)
      worker.terminate()
    }
    function cancel(){cleanup();reject(signal.reason)}
    function failed(){cleanup();reject(new Error('Analysis worker unavailable'))}
    signal.addEventListener('abort',cancel,{once:true})
    worker.onmessage=({data})=>{
      if(!data||data.id!==id||signal.aborted)return
      if(data.failed){failed();return}
      if(data.chart){cleanup();resolve(data.chart);return}
      if(Number.isFinite(data.fraction))notify(data.fraction)
    }
    worker.onerror=error=>{error.preventDefault();failed()}
    worker.onmessageerror=failed
    // Keep ownership of the short guide until the chart returns. If the
    // transfer fails the UI can still finish with the same interpretation.
    if(pending)submit=proof=>{
      try{worker.postMessage({id,resume:true,evidence:proof})}
      catch{failed()}
    }
    const {pcm,air}=input
    try{worker.postMessage({id,pcm,air,rate:12000,evidence,pending},transfers({pcm,air}))}
    catch{failed()}
  }).catch(()=>null)
  return {done,resume:(proof?:Evidence)=>submit?.(proof)}
}

export async function makeTrack(clip:Clip,signal:AbortSignal,progress?:Progress,quick?:AbortSignal,trace?:Trace):Promise<Track> {
  signal.throwIfAborted()
  const id=++serial
  const {audio,entry,layout,title,genre,local,index}=clip
  const scan=new AbortController()
  const cancel=()=>scan.abort()
  const cost:RunCost={path:'acoustic',workers:0,init:[],prediction:[],recovered:false}
  let source:Material|undefined
  let ticket:ReturnType<typeof checkWorker>|undefined
  let evidence:Evidence|undefined
  let high=0,guideFraction=0,analysisFraction=0,joined=false
  const show:Progress=(text,value=0)=>{
    if(signal.aborted)return
    high=Math.max(high,value)
    progress?.(text,high)
  }
  // Both jobs earn progress independently while the input is shared.
  // A later failure or an explicit short scan still drains the same join.
  const guidedProgress=(text:string,q=.23)=>{
    guideFraction=Math.max(guideFraction,clamp((q-.23)/.46))
    const value=.23+.46*guideFraction+.29*analysisFraction
    show(text,joined?value:Math.min(.689,value))
  }
  let phase='',fraction=-1
  const update=(q:number)=>{
    const step=q<.84*.36?'features':q<.84*.63?'layers':q<.84*.74?'clock':
      q<.84*.86?'bars':q<.84?'form':'plan'
    const changed=phase!==step
    if(changed){trace?.(step);phase=step}
    if(!changed&&q<fraction+.012)return
    fraction=q
    analysisFraction=Math.max(q,analysisFraction)
    const text=step==='features'||step==='layers'?'Listening for details…':step==='clock'||step==='bars'?
      'Following the pulse…':step==='form'?'Finding the phrases…':'Checking the waves…'
    const short=joined&&(!evidence||cost.path==='cache')&&!ticket
    const status=q<.18&&short&&!evidence?(quick?.aborted?'Starting sooner…':'Using the acoustic scan…'):text
    if(short)show(status,.23+.75*q)
    else guidedProgress(status)
  }
  async function material(keep:boolean){
    trace?.('mix')
    const left=audio.getChannelData(0),right=audio.getChannelData(audio.numberOfChannels-1)
    const input=await cooperate(positionedInput(left,right,keep),signal,q=>show('Listening to the song…',.17+.06*q))
    source={pcm:input.pcm,air:input.air}
    trace?.('mixed')
    return input
  }
  async function guide(){
    const {guide,pcm,air}=await material(true)
    const ram=(navigator as Navigator&{deviceMemory?:number}).deviceMemory
    const mobile=/iPhone|iPad|Android/i.test(navigator.userAgent)||navigator.maxTouchPoints>1
    if(overlap(audio.duration,navigator.hardwareConcurrency||2,ram,mobile)){
      trace?.('overlap')
      update(0)
      ticket=checkWorker(id,{pcm,air},undefined,signal,update,true)
    }
    return guide!
  }
  signal.addEventListener('abort',cancel,{once:true})
  quick?.addEventListener('abort',cancel,{once:true})
  try{
    trace?.('guide')
    if(!quick?.aborted)evidence=await infer(audio,scan.signal,entry,guidedProgress,guide,cost)
  }catch(e){
    if(!quick?.aborted)throw e
  }finally{
    signal.removeEventListener('abort',cancel)
    quick?.removeEventListener('abort',cancel)
  }
  signal.throwIfAborted()
  trace?.('guided',cost)
  joined=true
  guideFraction=1
  const input:Material=source??await material(false)
  const lite=!evidence
  const requested=lite&&quick?.aborted
  const fallback=lite&&!requested
  if(ticket)ticket.resume(evidence)
  else update(0)
  const work=ticket??checkWorker(id,input,evidence,signal,update)
  let chart=await work.done
  const cooperative=!chart
  if(!chart){
    signal.throwIfAborted()
    // Rebuild only a detached copy, never the playback AudioBuffer.
    const {pcm,air}=input.pcm.byteLength?input:await material(false)
    chart=await cooperate(prepareSteps(pcm,12000,evidence,air),signal,update)
  }
  signal.throwIfAborted()
  trace?.('checked')
  chart.scenerySeed=layout
  const {layers,story}=chart.listening
  const reduced=layers.detail!=='shared'||layers.parts.profile!=='temporal'||story.model!=='context'||!story.association
  const notice=fallback?'Full scan unavailable. Using the acoustic course.':requested?'Using the shorter scan.':
    reduced?'Some musical details were unavailable. Using the verified alternate course.':
    cooperative?'Background analysis unavailable. Finished on this device.':
    cost.recovered?'Rebuilt the rhythm from the song.':undefined
  const trackId=local?'local'+chart.seed+'-'+audio.length:'track'+index
  return {audio,chart,id:trackId,title,genre,local,index,notice}
}

export async function openSong(song:SongInfo,index:number,signal:AbortSignal):Promise<Clip> {
  const response=await fetch(song.url,{signal})
  if (!response.ok) throw new Error('Song unavailable. Choose another song or load your own music.')
  const source=await openAudio(await response.arrayBuffer(),signal,true)
  return {...source,title:song.title,genre:song.genre,local:false,index}
}

export async function openFile(file:File,signal:AbortSignal):Promise<Clip> {
  signal.throwIfAborted()
  allowSource(file.size,budget())
  const source=await openAudio(await file.arrayBuffer(),signal,false)
  const title=file.name.replace(/\.[a-z0-9]{1,6}$/i,'').trim() || 'My track'
  // No local file names, audio samples, or object URLs go to persistent storage.
  return {...source,title,genre:'Local file',local:true,index:-1}
}

// The benchmark, cover generator and browser game all build the same track.
export async function decodeSong(song:SongInfo,index:number,signal:AbortSignal) {
  return makeTrack(await openSong(song,index,signal),signal)
}
export async function decodeFile(file:File,signal:AbortSignal,progress?:Progress,quick?:AbortSignal) {
  return makeTrack(await openFile(file,signal),signal,progress,quick)
}

export class Sound {
  private ctx?:AudioContext
  private master!:GainNode
  private music!:GainNode
  private musicBus!:GainNode
  private effectsBus!:GainNode
  readonly levels={music:1,effects:1}
  setLevel(channel:keyof Sound['levels'],amount:number){
    const level=Number.isFinite(amount)?clamp(amount):1
    this.levels[channel]=level
    if(this.ctx)(channel==='music'?this.musicBus:this.effectsBus).gain.setTargetAtTime(level,this.ctx.currentTime,.018)
  }
  private source?:AudioBufferSourceNode
  private air?:GainNode
  private filter?:BiquadFilterNode
  private hiss?:AudioBuffer
  private position=new PlaybackPosition()
  private shift=0
  get syncMs(){return Math.round(this.shift*1000)}
  set syncMs(ms:number){this.shift=adjustment(ms)*.001}
  get finished(){return this.position.complete}
  testClicks(){
    if(!this.ctx||this.ctx.state!=='running'||this.playing)throw Error('Playback not ready')
    return playTicks(this.ctx)
  }
  private started=0
  private held=0
  private firstSample=0
  private nextSample?:number
  private quietStart=0
  private quiet=false
  get silentRide(){return this.playing&&this.quiet}
  muted=false
  playing=false
  /** Call directly inside a pointer or keyboard event to unlock iOS Web Audio. */
  async ready() {
    if(!this.ctx || this.ctx.state==='closed') {
      const ctx=this.ctx=new AudioContext({latencyHint:'interactive'})
      this.master=ctx.createGain()
      this.master.gain.value=this.muted?0:.88
      this.master.connect(ctx.destination)
      this.music=ctx.createGain()
      this.music.gain.value=.91
      this.musicBus=ctx.createGain()
      this.effectsBus=ctx.createGain()
      this.musicBus.gain.value=this.levels.music
      this.effectsBus.gain.value=this.levels.effects
      this.music.connect(this.musicBus).connect(this.master)
      this.effectsBus.connect(this.master)
      const hiss=this.hiss=ctx.createBuffer(1,ctx.sampleRate*2,ctx.sampleRate)
      const array=hiss.getChannelData(0)
      for(let i=0;i<array.length;i++) array[i]=Math.random()*2-1
      const loop=ctx.createBufferSource()
      loop.buffer=hiss
      loop.loop=true
      this.air=ctx.createGain()
      this.air.gain.value=0
      this.filter=ctx.createBiquadFilter()
      this.filter.type='bandpass'
      this.filter.Q.value=1.22
      loop.connect(this.filter).connect(this.air).connect(this.effectsBus)
      loop.start()
    }
    if(this.ctx.state!=='running'){
      const ctx=this.ctx
      let timer=0
      try{
        // A missing audio endpoint can leave resume() pending indefinitely.
        // Return control to the player, with an explicit silent mode available.
        await Promise.race([ctx.resume(),new Promise<void>((_,reject)=>{
          timer=window.setTimeout(()=>reject(new Error('Audio output is not available')),4000)
        })])
        if(ctx.state!=='running')throw new Error('Audio output is suspended')
      }catch(error){
        if(this.ctx===ctx&&ctx.state!=='running'){
          this.ctx=undefined
          void ctx.close().catch(()=>{})
        }
        throw error
      }finally{clearTimeout(timer)}
    }
  }
  setMuted(mute:boolean) {
    this.muted=mute
    if(this.ctx) this.master.gain.setTargetAtTime(mute?0:.88,this.ctx.currentTime,.018)
  }
  get time() {
    if(this.silentRide)return this.position.advance(performance.now()*.001-this.quietStart,0)
    if(this.playing&&this.ctx)return this.position.advance(outputClock(this.ctx)-this.started,this.shift)
    return this.held
  }
  startQuiet(track:Track,offset=0){
    this.stop()
    this.position.begin(track.audio.duration,offset)
    this.quietStart=performance.now()*.001-offset
    this.playing=this.quiet=true
  }
  resume(track:Track, offset:number, preview=false){
    this.start(track,offset,preview,this.nextSample??offset)
  }
  start(track:Pick<Track,'audio'>, offset=0, preview=false, source=offset) {
    const ctx=this.ctx!
    this.stop()
    this.quiet=false
    this.source=ctx.createBufferSource()
    this.source.buffer=track.audio
    this.source.connect(this.music)
    this.position.begin(track.audio.duration,offset)
    const now=ctx.currentTime
    this.music.gain.cancelScheduledValues(now)
    this.music.gain.setValueAtTime(offset>0?0:.9,now)
    this.music.gain.linearRampToValueAtTime(preview?.76:.91,now+.048)
    const {at,origin}=playbackPlan(now,offset,source,this.shift)
    this.started=origin
    this.firstSample=source
    this.source.start(at,source)
    this.playing=true
  }
  pause() {
    this.held=this.time
    this.playing=false
    if(this.source) {
      const cut=this.ctx!.currentTime
      this.nextSample=clamp(cut-this.started,this.firstSample,this.position.length)
      this.source.stop(cut)
      this.source.disconnect()
      this.source=undefined
    }
    if(this.air && this.ctx) this.air.gain.setTargetAtTime(0,this.ctx.currentTime,.022)
    return this.held
  }
  stop() { this.pause(); this.held=0; this.nextSample=undefined }
  /** Continuous board hiss follows velocity and ground contact. One-shot sounds
   * are short filtered-noise accents so they cannot clash with the player's music. */
  surf(speed:number,ground:boolean,dive:boolean) {
    if(this.quiet || !this.ctx || !this.air || !this.filter) return
    const now=this.ctx.currentTime
    const level=.012*clamp(speed/22,.35,1.72)*(ground?1.38:dive?1:.52)
    this.air.gain.setTargetAtTime(level,now,.095)
    this.filter.frequency.setTargetAtTime(ground?1470+speed*27:380+speed*31,now,.13)
  }
  effect(cue:Feedback,liftLanding=false) {
    if(this.quiet || !this.ctx || !this.hiss || this.muted || cue==='offbeat' || cue==='airtime') return
    const ctx=this.ctx
    const now=ctx.currentTime
    const boost=cue==='boost'||cue==='drop'
    const hit=cue==='miss'
    const jump=cue==='jump'
    const lift=cue==='drop'
    const d=lift?.91:liftLanding?.49:boost?.47:hit?.24:.19
    const src=ctx.createBufferSource()
    const f=ctx.createBiquadFilter(), env=ctx.createGain()
    src.buffer=this.hiss
    src.connect(f).connect(env).connect(this.effectsBus)
    f.type='bandpass'
    f.Q.value=lift?1.14:boost?2.45:.73
    f.frequency.setValueAtTime(lift?182:liftLanding?2390:boost?340:hit?540:jump?420:2560,now)
    if(lift)f.frequency.exponentialRampToValueAtTime(3840,now+.277)
    f.frequency.exponentialRampToValueAtTime(lift?650:liftLanding?127:boost?4850:hit?92:jump?1920:430,now+d*.84)
    env.gain.setValueAtTime(0,now)
    env.gain.linearRampToValueAtTime(lift?.14:liftLanding?.105:boost?.09:hit?.10:jump?.027:.048,now+(lift?.081:boost?.115:.014))
    env.gain.exponentialRampToValueAtTime(.0001,now+d)
    src.start(now)
    src.stop(now+d)
  }
}
