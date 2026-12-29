import './sundrift.css'
import './menu.css'
import {cast} from './visual/rider.ts'
import {randomStream} from './math.ts'
import './song-map.css'
import './sync.css'
import { syncLabel, syncPanel } from './sync-panel.ts'
import { songMap } from './song-map.ts'
import { Studio } from './visual/studio.ts'
import { RideWorld } from './visual/ride-world.ts'
import { songs } from './catalog.ts'
import { Sound, decodeFile, decodeSong, type Track } from './sound.ts'
import { rhythm } from './analysis.ts'
import { Ride } from './physics.ts'
import { observe, type RideReview } from './ride-log.ts'
import {
  byId,button,paintTrack,bindHud,paintHud,settingsPanel,howTo,pauseScreen,results,readPref,savePref,setIcon,
  deviceChoice,hideDialog,showDialog,dialogOpen,musicPicker,flash,trapTab,notifyUser,
} from './interface.ts'

type Mode='home'|'playing'|'paused'|'results'
const game=byId('game')
const canvas=byId<HTMLCanvasElement>('world')
const input=byId<HTMLInputElement>('audio-file')
const start=button('start')
const listen=button('listen')
const quick=button('quick')
const playPause=button('pause')
const riderButtons=Array.from(document.querySelectorAll<HTMLButtonElement>('.rider'))
const reducedDefault=matchMedia('(prefers-reduced-motion: reduce)').matches
let reduced=readPref('reduced')===null?reducedDefault:readPref('reduced')==='true'
const sound=new Sound()
for(const channel of ['music','effects'] as const){
  const level=readPref('volume.'+channel)
  if(level!==null)sound.setLevel(channel,+level/100)
}
sound.syncMs=Number(readPref('syncMs'))
let studio:Studio, world:RideWorld
let ride:Ride|undefined
let logger:ReturnType<typeof observe>|undefined
let review:RideReview|undefined
let showResults:(()=>void)|undefined
let reviewing=false,quietRide=false,reconnecting=false
let mode:Mode='home'
let selected:Track|undefined
let local:Track|undefined
let selectedIndex=0, loadingId=0
let request:AbortController|undefined
let loading=false, engineReady=false, preparing=false,preview=false
let renderDirty=true
let prevFrame=0,lastPaint=0
let heading=0
let demo:Ride|undefined,demoStep=0
let hangar=false,chosen=0
const diveKeys=new Set<string>()
let ratio=1,slowTime=0,fastTime=0
const divePointers=new Set<number>()
const isDiving=()=>diveKeys.size>0 || divePointers.size>0
function showInput(){
  const pressed=isDiving()
  const pad=button('dive')
  pad.classList.toggle('pressing',pressed)
  pad.setAttribute('aria-pressed',String(pressed))
}
function resetInputs(){diveKeys.clear();divePointers.clear();showInput()}
// Settle the simulation to the audible position before applying an input.
// A release between two rendered frames must not erase the preceding dive.
function hold<T>(held:Set<T>,id:T,down:boolean){
  if(held.has(id)===down)return
  if(mode==='playing')ride?.advance(sound.time,isDiving())
  if(down)held.add(id)
  else held.delete(id)
  showInput()
}

function setMode(m:Mode) {
  mode=m
  const home=m==='home'
  game.classList.toggle('is-home',home)
  game.classList.toggle('in-ride',!home)
  byId('home').hidden=byId('home-actions').hidden=!home
  byId('hud').hidden=home
  playPause.hidden=home
  button('settings').hidden=!home
  if(home&&hangar)closeHangar(false)
  renderDirty=true
  resetInputs()
  hideDialog()
}

function updateReady() {
  const ready=!!selected && !loading && engineReady && !preparing
  start.disabled=!ready
  start.setAttribute('aria-busy',String(loading||!engineReady||preparing))
  listen.disabled=!ready
  button('song-map').disabled=!ready
  start.querySelector('span')!.textContent=ready?'Start ride':loading?'Analyzing…':preparing?'Get ready…':engineReady?'Choose music':'Loading…'
}
function selectRider(i:number) {
  if(!studio||mode!=='home')return
  game.dataset.rider=String(i)
  studio.choose(i)
  if(!hangar){
    chosen=i
    savePref('rider',String(i))
  }
  const who=cast[i]
  byId('pilot-name').textContent=byId('rider-name').textContent=who.name
  byId('pilot-board').textContent=byId('board-name').textContent=who.board
  byId('rider-type').textContent='0'+(i+1)+' / 03  ·  '+who.type
  byId('trick-name').textContent=who.trick
  byId('rider-bio').textContent=who.bio
  button('choose-rider').querySelector('span')!.textContent='Select '+who.name
  renderDirty=true
  for(let n=0;n<3;n++)riderButtons[n].setAttribute('aria-pressed',String(n===i))
  if(hangar&&document.activeElement?.closest('.rider'))riderButtons[i].focus({preventScroll:true})
}
function switchHangar(active:boolean){
  hangar=active
  studio.inspect(active)
  heading=0
  game.classList.toggle('choosing',active)
  byId('hangar').hidden=!active
  byId('main-menu').hidden=byId('home-actions').hidden=active
  button('rider-open').setAttribute('aria-expanded',String(active))
  renderDirty=true
}
function openHangar(){
  if(mode!=='home'||preparing||dialogOpen())return
  endPreview()
  switchHangar(true)
  riderButtons[studio.selected].focus({preventScroll:true})
}
function closeHangar(save:boolean){
  if(!hangar)return
  const i=save?studio.selected:chosen
  switchHangar(false)
  selectRider(i)
  button('rider-open').focus({preventScroll:true})
}
function speaker(){
  const silent=quietRide&&mode==='playing'
  const quiet=sound.muted||silent
  setIcon(button('mute'),quiet?'muted':'sound',silent?'Reconnect audio':quiet?'Unmute':'Mute',' (M)')
}
function mute(flag:boolean) {
  sound.setMuted(flag)
  speaker()
  savePref('muted',String(flag))
}
async function toggleSound(){
  if(!sound.silentRide){mute(!sound.muted);return}
  if(reconnecting||!ride||!selected)return
  const rider=ride
  reconnecting=true
  try{
    await sound.ready()
    if(ride!==rider||!sound.silentRide||mode!=='playing'||document.hidden)return
    const position=sound.time
    if(position>=selected.audio.duration-.001)return
    sound.start(selected,position)
    quietRide=false
    mute(false)
  }catch{notifyUser('Audio is still unavailable. Your ride will continue muted.')}
  finally{reconnecting=false}
}
function endPreview() {
  if(preview)sound.stop()
  if(demo){
    demo=undefined
    game.classList.remove('preview')
    byId('destination').hidden=true
    studio.preview(false)
    renderDirty=true
  }
  preview=false
  setIcon(listen,'play','Preview track',' and course')
  byId('listen-progress').style.width='0'
}
async function togglePreview() {
  if(!selected||loading||!engineReady||mode!=='home')return
  if(preview) {endPreview();return}
  try {
    const requestId=loadingId
    await sound.ready()
    if(mode!=='home'||requestId!==loadingId||preview||loading||preparing||hangar||document.hidden||dialogOpen())return
    if(sound.muted)mute(false)
    demo=new Ride(selected.chart)
    demoStep=0
    studio.preview(true)
    game.classList.add('preview')
    byId('destination').hidden=false
    world.draw(demo,rhythm(selected.chart,0),0,reduced,[],true)
    preview=true
    setIcon(listen,'pause','Stop preview')
    sound.start(selected,0,true)
  } catch { endPreview();notifyUser('Enable audio in your browser to hear the preview.') }
}

async function changeTrack(index:number,file?: File) {
  if(mode!=='home'||preparing)return
  const previous=selected
  const id=++loadingId
  request?.abort()
  request=new AbortController()
  const {signal}=request
  const scan=new AbortController()
  const offerQuick=(offer:boolean)=>{
    button('song-map').hidden=offer
    quick.hidden=!offer
  }
  offerQuick(false)
  quick.onclick=()=>{scan.abort();offerQuick(false)}
  endPreview()
  selectedIndex=index
  loading=true
  updateReady()
  paintTrack(undefined,index,file?.name ?? (index===-1?local?.title:songs[index].title))
  try {
    const progress=(message:string)=>{
      if(id!==loadingId)return
      byId('track-details').textContent=message
      offerQuick(message.startsWith('Reading rhythm')&&!scan.signal.aborted)
    }
    const next=await (file?decodeFile(file,signal,progress,scan.signal):index===-1?local:decodeSong(songs[index],index,signal))
    if(id!==loadingId||!next)return
    selected=next
    if(next.local)local=next
  } catch(e) {
    if(id!==loadingId)return
    selected=previous
    selectedIndex=selected?.index ?? 0
    notifyUser((e instanceof Error && !/fetch|failed/i.test(e.message))?e.message:'Couldn’t load that track. Try another file.')
  } finally {
    if(id===loadingId) {
      loading=false
      offerQuick(false)
      quick.onclick=null
      paintTrack(selected,selectedIndex)
      updateReady()
      renderDirty=true
    }
  }
}
function nextTrack(delta:number) {
  const count=songs.length+Number(!!local)
  const i=((selectedIndex<0?count-1:selectedIndex)+count+delta)%count
  void changeTrack(i===songs.length?-1:i)
}
function upload(file:File|undefined) {
  if(!file || mode!=='home' || preparing)return
  hideDialog()
  if(hangar)closeHangar(false)
  void changeTrack(-1,file)
}

function startHome() {
  sound.stop()
  quietRide=false
  speaker()
  ride=undefined
  logger=review=showResults=undefined
  setMode('home')
  ratio=1
  studio.setRatio(1)
  updateReady()
}

async function run(action:'resume'|'start',quiet=action==='resume'&&quietRide) {
  if(loading || !engineReady || !selected || preparing || hangar) return
  preparing=true
  const pending=Array.from(document.querySelectorAll<HTMLButtonElement>('#dialog [data-action]:not(:disabled)'))
  for(const item of pending)item.disabled=true
  endPreview()
  updateReady()
  try {
    if(!quiet){
      try{await sound.ready()}
      catch{
        if(!document.hidden)deviceChoice(()=>void run(action,false),()=>void run(action,true),startHome)
        return
      }
    }
    if(document.hidden)return
    const reset=action==='start'||!ride
    if(reset) {
      ride=new Ride(selected.chart)
      logger=observe(ride)
      review=showResults=undefined
      bindHud(selected)
      slowTime=fastTime=0
    }
    const current=ride!
    setMode('playing')
    ;(document.activeElement as HTMLElement)?.blur()
    const beginAt=reset?0:current.time
    const beat=rhythm(selected.chart,beginAt)
    world.draw(current,beat,0,reduced)
    paintHud(current,beat,reduced)
    quietRide=quiet
    if(quiet)sound.startQuiet(selected,beginAt)
    else if(reset)sound.start(selected,beginAt)
    else sound.resume(selected,beginAt)
    speaker()
    prevFrame=performance.now()
  } catch(err) {
    console.error(err)
    startHome()
    notifyUser('Couldn’t begin playback. Check browser audio access and try again.')
  } finally {
    for(const item of pending)item.disabled=false
    preparing=false
    updateReady()
  }
}

function handleAction(id:string) {
  if(id==='home')startHome()
  else if(id==='resume')void run('resume')
  else if(id==='restart')void run('start')
  else if(id==='review')openReview()
}
function pause() {
  if(!ride||!selected||mode!=='playing'||preparing)return
  const t=sound.pause()
  ride.advance(t,isDiving())
  setMode('paused')
  pauseScreen(ride,selected,handleAction)
}
function finish() {
  if(!ride||!selected)return
  sound.stop()
  setMode('results')
  review=logger?.complete()
  logger=undefined
  showResults=results(ride,selected,studio.selected,handleAction)
}
function openReview(){
  if(!selected||!review||mode!=='results'||reviewing)return
  reviewing=true
  songMap(selected,sound,()=>mute(false),review)
  byId('dialog').addEventListener('dismiss',()=>{
    reviewing=false
    queueMicrotask(()=>{
      if(mode==='results'&&!dialogOpen()){
        showResults?.()
        button('review').focus({preventScroll:true})
      }
    })
  },{once:true})
}
function cancel() {
  if(preparing)return
  if(dialogOpen()&&byId('overlay').dataset.type==='device'){
    if(mode==='paused'&&ride&&selected)pauseScreen(ride,selected,handleAction)
    else if(mode==='results')showResults?.()
    else hideDialog()
    return
  }
  if(hangar&&!dialogOpen()){closeHangar(false);return}
  if(preview&&!dialogOpen()){endPreview();return}
  if(reviewing)hideDialog()
  else if(mode==='playing')pause()
  else if(mode==='paused')void run('resume')
  else if(mode==='results')startHome()
  else hideDialog()
}
async function fullscreen() {
  try {
    if(document.fullscreenElement)await document.exitFullscreen()
    else await document.documentElement.requestFullscreen()
  } catch {notifyUser('This browser can’t enter fullscreen here.')}
}

function renderRide(dt:number) {
  if(!ride||!selected)return
  const active=mode==='playing'
  const t=active?sound.time:ride.time
  if(active)ride.advance(t,isDiving())
  const b=rhythm(ride.chart,t)
  const events=ride.events.splice(0)
  world.draw(ride,b,dt,reduced,events)
  paintHud(ride,b,reduced)
  if(active) {
    const anchor=world.project(0,ride.y*(world.lastView?.vertical??1)+3.6)
    for(const cue of events) {
      if(ride.time-cue.at>.39)continue
      sound.effect(cue.type)
      flash(cue,anchor.x,anchor.y,ride.multiplier,reduced)
    }
    sound.surf(ride.worldSpeed,ride.grounded,ride.diving)
    if(sound.finished)finish()
  }
}

function scaleToDevice(dt:number) {
  // Audio-clock physics is unchanged when fill rate drops on a phone.
  if(dt>.031) {slowTime+=Math.min(.1,dt);fastTime=0}
  else if(dt<.019) {fastTime+=dt;slowTime*=.84}
  else slowTime*=.971
  if(slowTime>1.8&&ratio>.55) {
    ratio=Math.max(.55,ratio-.15); studio.setRatio(ratio)
    slowTime=0
  } else if (fastTime>6 && ratio<1) {
    ratio=Math.min(1,ratio+.1); studio.setRatio(ratio)
    fastTime=0
  }
}
function update(now:number) {
  requestAnimationFrame(update)
  if(document.hidden || !engineReady)return
  const dt=Math.max(.001,Math.min(.18,(now-prevFrame)/1000))
  prevFrame=now
  if(mode==='home') {
    if(dialogOpen()&&['sync','map'].includes(byId('overlay').dataset.type||''))return
    if(!renderDirty && now-lastPaint<(reduced&&!preview?240:30))return
    if(preview&&selected&&demo){
      // Play the validated controller's holds against the real audio clock.
      // No scores, profile changes or player logs are made in preview mode.
      const t=sound.time
      const holds=selected.chart.plan!.reference!.holds
      while(demoStep<holds.length&&holds[demoStep].start<t){
        const h=holds[demoStep]
        demo.advance(h.start,false)
        demo.advance(Math.min(h.end,t),true)
        if(h.end>t)break
        demoStep++
      }
      demo.advance(t,false)
      world.draw(demo,rhythm(demo.chart,t),dt,reduced,demo.events.splice(0),true)
      byId('listen-progress').style.width=(t/selected.audio.duration*100)+'%'
      if(sound.finished){endPreview();return}
    }else studio.home(Math.min(.15,(now-lastPaint)/1000),0,reduced,heading)
  }else if(mode==='playing') {
    scaleToDevice(dt)
    renderRide(dt)
  }else if(renderDirty)renderRide(0)
  lastPaint=now
  renderDirty=false
}

function triggerBoost() {
  if(mode!=='playing'||!ride)return
  const t=sound.time
  ride.advance(t,isDiving())
  const accepted=ride.boost(t)
  logger?.boost(t,accepted)
}
function openHelp(settings=false) {
  const panel=settings?settingsPanel.bind(null,sound):howTo
  panel(reduced,flag=>{
    reduced=flag
    savePref('reduced',String(reduced))
    game.classList.toggle('reduced',flag)
  },syncLabel(sound.syncMs),()=>{endPreview();syncPanel(sound,reduced)})
}
function wireControls() {
  button('mute').onclick=()=>void toggleSound()
  button('fullscreen').onclick=fullscreen
  button('fullscreen').hidden=!document.fullscreenEnabled
  document.addEventListener('fullscreenchange',()=>{
    const full=!!document.fullscreenElement
    setIcon(button('fullscreen'),full?'exit':'full',full?'Exit fullscreen':'Fullscreen',' (F)')
  })
  button('help').onclick=()=>openHelp()
  button('settings').onclick=()=>openHelp(true)
  button('rider-open').onclick=button('pilot').onclick=openHangar
  button('prev-pilot').onclick=()=>selectRider((studio.selected+2)%3)
  button('next-pilot').onclick=()=>selectRider((studio.selected+1)%3)
  button('rider-back').onclick=()=>closeHangar(false)
  button('choose-rider').onclick=()=>closeHangar(true)
  button('try-trick').onclick=()=>{studio.demonstrate();renderDirty=true}
  button('current-track').onclick=()=>button('library').click()
  const rnd=randomStream(93272)
  for(let i=0;i<64;i++){
    const star=document.createElement('i')
    const size=.6+2.35*rnd()**3
    star.style.cssText='left:'+100*rnd()+'%;top:'+rnd()*69+'%;width:'+size+'px;height:'+size+'px;--life:'+
      (2+5*rnd())+'s;--onset:'+(-6*rnd())+'s'
    byId('stardust').append(star)
  }
  button('song-map').onclick=()=>{
    if(!selected||loading||preparing||mode!=='home')return
    endPreview()
    songMap(selected,sound,()=>mute(false))
  }
  button('library').onclick=()=>{
    endPreview()
    musicPicker(selectedIndex,local,i=>{if(i!==selected?.index||loading)void changeTrack(i)})
  }
  button('your-music').onclick=()=>input.click()
  input.onchange=()=>{upload(input.files?.[0]);input.value=''}
  button('prev').onclick=()=>nextTrack(-1)
  button('next').onclick=()=>nextTrack(1)
  listen.onclick=togglePreview
  button('close').onclick=cancel
  byId('overlay').onclick=e=>{if(e.target===byId('overlay')&&mode==='home'&&!preparing)hideDialog()}
  riderButtons.forEach((b,i)=>b.onclick=()=>selectRider(i))
  playPause.onclick=pause
  start.onclick=()=>void run('start')
  game.classList.toggle('touch',matchMedia('(any-pointer:coarse)').matches)
  game.classList.toggle('reduced',reduced)
  window.addEventListener('pointermove',e=>{
    // A lost pointerup outside a window can accompany a failed capture.
    if(e.pointerType==='mouse'&&!(e.buttons&1)&&divePointers.has(e.pointerId))lift(e)
    if(mode==='home'&&!dialogOpen()&&e.pointerType==='mouse'&&!reduced)heading=(e.clientX/window.innerWidth-.6)*.67
  })
  window.addEventListener('pointerdown',e=>{
    if(e.pointerType==='touch')game.classList.add('touch')
    if(mode!=='playing'||dialogOpen())return
    const target=e.target as Element
    if(target.closest('#tools'))return
    e.preventDefault()
    if(target.closest('#boost') || e.button===2){triggerBoost();return}
    if(e.button!==0)return
    hold(divePointers,e.pointerId,true)
    try {game.setPointerCapture(e.pointerId)}catch { /* The pointer has already ended. */ }
  },{passive:false})
  function lift(e:PointerEvent){
    hold(divePointers,e.pointerId,false)
  }
  window.addEventListener('pointerup',lift)
  window.addEventListener('pointercancel',lift)
  window.addEventListener('lostpointercapture',lift)
  button('boost').onclick=e=>{if(e.detail===0)triggerBoost()}
  game.oncontextmenu=e=>{if(mode==='playing')e.preventDefault()}
  let swipe:{x:number,id:number}|undefined
  game.addEventListener('pointerdown',e=>{
    if(hangar&&!dialogOpen()&&!(e.target as Element).closest('button'))swipe={x:e.clientX,id:e.pointerId}
  })
  window.addEventListener('pointercancel',e=>{if(swipe?.id===e.pointerId)swipe=undefined})
  window.addEventListener('pointerup',e=>{
    if(swipe?.id!==e.pointerId)return
    if(hangar&&!dialogOpen()&&Math.abs(e.clientX-swipe.x)>45)
      selectRider((studio.selected+(e.clientX>swipe.x?2:1))%3)
    swipe=undefined
  })
  window.addEventListener('keydown',e=>{
    if(e.metaKey||e.altKey||e.ctrlKey)return
    if(e.code==='Tab') {trapTab(e);return}
    if(e.repeat){if(e.code==='Space')e.preventDefault();return}
    if(e.code==='Escape') { e.preventDefault();cancel();return }
    if(dialogOpen()) {
      if(byId('overlay').dataset.type==='music'&&e.code.startsWith('Arrow')){
        const options=Array.from(document.querySelectorAll<HTMLButtonElement>('.track-option'))
        const i=options.findIndex(b=>b===document.activeElement)
        const cols=getComputedStyle(byId('content').querySelector('.track-list')!).gridTemplateColumns.split(' ').length
        const n=e.code==='ArrowRight'?1:e.code==='ArrowLeft'?-1:e.code==='ArrowUp'?-cols:cols
        options[i<0?Math.max(0,options.findIndex(b=>b.getAttribute('aria-pressed')==='true')):(i+n+options.length)%options.length].focus()
        e.preventDefault()
      }
      if(reviewing||byId('overlay').dataset.type==='device')return
      if(mode==='results'&&e.code==='KeyD'){e.preventDefault();openReview();return}
      if(mode==='paused'&&['KeyP','Space','Enter'].includes(e.code)&&!((e.target as Element).closest('button,input'))) {
        e.preventDefault();void run('resume')
      } else if(mode==='results'&&e.code==='Enter'&&!(e.target as Element).closest('button')) {
        e.preventDefault();void run('start')
      }
      return
    }
    if(e.code==='KeyM') {void toggleSound();return}
    if(e.code==='KeyF'&&document.fullscreenEnabled) {void fullscreen();return}
    if(mode==='home') {
      if(e.code==='ArrowUp'||e.code==='ArrowDown'){
        e.preventDefault()
        const items=hangar?[riderButtons[studio.selected],button('try-trick'),button('choose-rider'),button('rider-back')]:
          Array.from(document.querySelectorAll<HTMLButtonElement>('#choices button:not(:disabled)'))
        const i=items.findIndex(b=>b===document.activeElement)
        items[i<0?0:(i+(e.code==='ArrowUp'?-1:1)+items.length)%items.length].focus()
      }else if(e.code==='ArrowLeft'||e.code==='ArrowRight'){
        e.preventDefault()
        if(!hangar&&(e.target as Element).closest('.music-box'))nextTrack(e.code==='ArrowRight'?1:-1)
        else {
          selectRider((studio.selected+(e.code==='ArrowRight'?1:2))%3)
          if(hangar)riderButtons[studio.selected].focus({preventScroll:true})
        }
      }
      else if(/^Digit[123]$/.test(e.code)) selectRider(+e.code.slice(-1)-1)
      else if(hangar&&e.code==='Enter'&&(e.target as Element).closest('.rider')){e.preventDefault();closeHangar(true)}
      else if(hangar&&e.code==='KeyB')studio.demonstrate()
      else if(hangar)return
      else if(e.code==='KeyR')openHangar()
      else if(e.code==='KeyL')button('library').click()
      else if(e.code==='KeyH')openHelp()
      else if(e.code==='KeyD')button('song-map').click()
      else if(e.code==='Enter'&&!(e.target as Element).closest('button,input')){e.preventDefault();void run('start')}
    }else if(mode==='playing') {
      if(['Space','ArrowDown','KeyS'].includes(e.code)){
        e.preventDefault()
        hold(diveKeys,e.code,true)
      } else if(['ShiftLeft','ShiftRight','KeyB','ArrowUp'].includes(e.code)) {
        e.preventDefault();triggerBoost()
      } else if(e.code==='KeyP'){e.preventDefault();pause()}
    }
  })
  window.addEventListener('keyup',e=>{
    if(['Space','ArrowDown','KeyS'].includes(e.code)){
      hold(diveKeys,e.code,false)
    }
  })
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden){pause();endPreview();resetInputs()}
    else renderDirty=true
  })
  window.addEventListener('blur',()=>{pause();resetInputs()})
  window.addEventListener('resize',()=>{studio.resize();studio.setRatio(ratio);renderDirty=true})
  window.addEventListener('dragover',e=>{
    if(!e.dataTransfer?.types.includes('Files'))return
    e.preventDefault()
    e.dataTransfer.dropEffect=mode==='home'?'copy':'none'
    byId('drag').hidden=mode!=='home'
  })
  window.addEventListener('dragleave',e=>{if(!e.relatedTarget)byId('drag').hidden=true})
  window.addEventListener('drop',e=>{
    e.preventDefault()
    byId('drag').hidden=true
    if(mode==='home')upload(e.dataTransfer?.files[0])
    else notifyUser('Return to the main menu to load another track.')
  })
  canvas.addEventListener('webglcontextlost',e=>{
    e.preventDefault();pause();endPreview()
    notifyUser('Graphics paused. Waiting for the browser to restore WebGL.')
  })
  canvas.addEventListener('webglcontextrestored',()=>{renderDirty=true;studio.resize()})
}

async function boot() {
  studio=new Studio(canvas)
  world=new RideWorld(studio)
  mute(readPref('muted')==='true')
  wireControls()
  const saved=Number(readPref('rider'))
  selectRider([0,1,2].includes(saved)?saved:0)
  const decodes=changeTrack(0)
  // The hangar can come alive before the first track finishes analyzing.
  await studio.prepare(riderButtons.map(b=>b.querySelector('canvas')!))
  engineReady=true
  updateReady()
  prevFrame=performance.now()
  requestAnimationFrame(update)
  await decodes
}
boot().catch(error=>{
  console.error(error)
  showDialog('error','Graphics unavailable','<p class="sub">Open Sundrift in a browser with WebGL 2 and hardware acceleration enabled.</p><button class="primary" type="button" id="reload">Retry</button>',false)
  button('reload').onclick=()=>location.reload()
})
