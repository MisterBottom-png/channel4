import { TrackLimit } from './music/limits.ts'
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
import { Sound, openFile, openSong, makeTrack, type Clip, type Track } from './sound.ts'
import { rhythm } from './analysis.ts'
import { Ride } from './physics.ts'
import { observe, type RideReview } from './ride-log.ts'
import {
  byId,button,paintTrack,paintLoading,bindHud,paintHud,settingsPanel,howTo,pauseScreen,results,readPref,savePref,setIcon,
  deviceChoice,hideDialog,showDialog,dialogOpen,musicPicker,flash,trapTab,notifyUser,
} from './interface.ts'

type Mode='home'|'playing'|'paused'|'results'
const game=byId('game')
const canvas=byId<HTMLCanvasElement>('world')
const input=byId<HTMLInputElement>('audio-file')
const start=button('start')
const launch=button('ride')
const setup=byId('setup')
const listen=button('listen')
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
let clip:Clip|Track|undefined
let local:Clip|Track|undefined
const savedSong=Number(readPref('song'))
let selectedIndex=Number.isInteger(savedSong)&&songs[savedSong]?savedSong:0
let building:AbortController|undefined
let lighter:AbortController|undefined
let previewRequest:AbortController|undefined
let request:AbortController|undefined
let loading=false, engineReady=false, preparing=false,preview=false
let renderDirty=true
let prevFrame=0,lastPaint=0
let heading=0
let demo:Ride|undefined,demoStep=0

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
  if(!setup.hidden)showSetup(false)
  mode=m
  const home=m==='home'
  game.classList.toggle('is-home',home)
  game.classList.toggle('in-ride',!home)
  byId('home').hidden=!home
  byId('hud').hidden=home
  playPause.hidden=home
  renderDirty=true
  resetInputs()
  hideDialog()
}

function updateReady() {
  const busy=loading||!!building||preparing||!engineReady
  const ready=!busy
  launch.disabled=!ready
  launch.setAttribute('aria-busy',String(busy))
  launch.querySelector('span')!.textContent=preparing?'Starting…':!engineReady&&!loading?'Loading rider…':'Ride'
  button('try-trick').disabled=!engineReady||preparing
  listen.disabled=!ready
  // Only move the initial focus. Browsing the controls while a song loads
  // must not lose the player's place when the worker replies.
  if(ready&&!setup.hidden&&!dialogOpen()&&document.activeElement===byId('setup-heading'))
    launch.focus({preventScroll:true})
}
function selectRider(i:number) {
  if(!studio||mode!=='home'||preparing)return
  game.dataset.rider=String(i)
  studio.choose(i)
  savePref('rider',String(i))
  const who=cast[i]
  button('try-trick').title=who.trick+' on '+who.board+' (B)'
  button('try-trick').setAttribute('aria-label','Preview trick, '+who.name+'’s '+who.trick)
  renderDirty=true
  riderButtons.forEach((card,n)=>{
    const rider=cast[n]
    card.setAttribute('aria-pressed',String(n===i))
    card.title=rider.name+' · '+rider.type+' · '+rider.board+'\n'+rider.bio
    card.setAttribute('aria-description',rider.type+' on '+rider.board+'. '+rider.bio)
  })
}
function showSetup(open:boolean) {
  if(mode!=='home'||setup.hidden!==open)return
  if(open&&(preparing||dialogOpen()))return
  endPreview()
  studio.inspect(open)
  heading=0
  game.classList.toggle('choosing',open)
  setup.hidden=!open
  byId('main-menu').hidden=open
  renderDirty=true
  const focus=open?(launch.disabled?byId('setup-heading'):launch):start
  focus.focus({preventScroll:true})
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
  previewRequest?.abort()
  previewRequest=undefined
  if(preview)sound.stop()
  if(demo){
    demo=undefined
    game.classList.remove('preview')
    byId('destination').hidden=true
    studio.preview(false)
    renderDirty=true
  }
  preview=false
  listen.removeAttribute('aria-busy')
  const title=byId('track-title').textContent
  setIcon(listen,'play','Preview song, '+title)
  if(selected)listen.title='Preview '+title+' in '+byId('destination').textContent
  byId('listen-progress').style.width='0'
}

async function togglePreview() {
  if(loading||building||!engineReady||mode!=='home'||setup.hidden||preparing)return
  if(previewRequest) {endPreview();return}
  previewRequest=new AbortController()
  const {signal}=previewRequest
  listen.setAttribute('aria-busy','true')
  try {
    const [,source]=await Promise.all([sound.ready(),clip??openSong(songs[selectedIndex],selectedIndex,signal)])
    if(signal.aborted||document.hidden||dialogOpen())return
    clip=source
    if(sound.muted)mute(false)
    // An unplayed song can be heard without waiting for any analysis.
    // Once a course exists we can also show the reference rider surfing it.
    if(selected){
      demo=new Ride(selected.chart)
      demoStep=0
      studio.preview(true)
      game.classList.add('preview')
      byId('destination').hidden=false
      world.draw(demo,rhythm(selected.chart,0),0,reduced,[],true)
    }
    preview=true
    setIcon(listen,'pause','Stop preview')
    sound.start(source,0,true)
  } catch {
    if(!signal.aborted){endPreview();notifyUser('This song couldn’t play. Try another song or check your sound.')}
  } finally {
    if(!signal.aborted){
      listen.removeAttribute('aria-busy')
      if(!preview)endPreview()
    }
  }
}

function changeTrack(index:number) {
  if(mode!=='home'||preparing||building||(index===-1&&!local))return
  request?.abort()
  request=undefined
  loading=false
  endPreview()
  if(index!==selectedIndex||index===-1){
    selectedIndex=index
    clip=index===-1?local:undefined
    selected=clip&&'chart' in clip?clip:undefined
  }
  if(index>=0)savePref('song',String(index))
  paintTrack(clip,index)
  updateReady()
  renderDirty=true
}
function nextTrack(delta:number) {
  const count=songs.length+Number(!!local)
  const i=((selectedIndex<0?count-1:selectedIndex)+count+delta)%count
  changeTrack(i===songs.length?-1:i)
}

async function upload(file:File|undefined) {
  if(!file || mode!=='home' || preparing)return
  hideDialog()
  cancelLoading()
  endPreview()
  request?.abort()
  request=new AbortController()
  const {signal}=request
  loading=true
  updateReady()
  paintTrack(undefined,-1,file.name)
  showSetup(true)
  try {
    const source=await openFile(file,signal)
    if(signal.aborted)return
    local=source
    changeTrack(-1)
  } catch(error) {
    if(signal.aborted)return
    changeTrack(selectedIndex)
    notifyUser(error instanceof TrackLimit?error.message:'This file couldn’t play. Try a different MP3 or WAV.')
  }
}

function loadingScreen(active:boolean) {
  byId('selection').hidden=byId('showcase').hidden=active
  byId('loading').hidden=!active
  setup.setAttribute('aria-labelledby',active?'loading-title':'setup-heading')
  if(active)paintLoading('Getting ready…',.06)
  updateReady()
  if(!setup.hidden)(active?byId('loading-title'):launch).focus({preventScroll:true})
}
function cancelLoading() {
  if(!building)return
  building.abort()
  lighter=undefined
  building=undefined
  loadingScreen(false)
}

async function begin(action:'ride'|'map') {
  if(launch.disabled||setup.hidden||dialogOpen()||mode!=='home'||preparing||building)return
  endPreview()
  if(!selected){
    building=new AbortController()
    const skip=lighter=new AbortController()
    const {signal}=building
    loadingScreen(true)
    // Unlock Web Audio inside the gesture, before yielding to a worker.
    const unlocked=action==='ride'?sound.ready().then(()=>true,()=>false):true
    try {
      const source=clip??await openSong(songs[selectedIndex],selectedIndex,signal)
      if(signal.aborted)return
      clip=source
      paintLoading('Listening to the song…',.16)
      const next='chart' in source?source:await makeTrack(source,signal,(message,fraction)=>{
        if(signal.aborted)return
        if(fraction!==undefined)paintLoading(message,fraction)
        if(fraction!==undefined&&fraction>=.69)lighter=undefined
      },skip.signal)
      if(signal.aborted)return
      lighter=undefined
      selected=clip=next
      if(next.local)local=next
      paintTrack(next,selectedIndex)
      paintLoading('Ready to ride',1)
      const hasAudio=await unlocked
      if(signal.aborted)return
      building=undefined
      loadingScreen(false)
      if(document.hidden)return
      if(next.notice)notifyUser(next.notice)
      if(!hasAudio){
        deviceChoice(()=>void run('start',false),()=>void run('start',true),startHome)
        return
      }
    } catch {
      if(signal.aborted)return
      building=lighter=undefined
      loadingScreen(false)
      notifyUser('Couldn’t get this song ready. Try again or choose another song.')
      return
    }
  }
  if(action==='map')songMap(selected,sound,()=>mute(false))
  else await run('start')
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
  start.focus({preventScroll:true})
}

async function run(action:'resume'|'start',quiet=action==='resume'&&quietRide) {
  if(loading || !engineReady || !selected || preparing || (mode==='home'&&setup.hidden)) return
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
  if(building){cancelLoading();return}
  if(dialogOpen()&&byId('overlay').dataset.type==='device'){
    if(mode==='paused'&&ride&&selected)pauseScreen(ride,selected,handleAction)
    else if(mode==='results')showResults?.()
    else hideDialog()
    return
  }
  if(mode==='home'){
    if(dialogOpen()){
      const layer=byId('overlay').dataset.type
      if(layer==='help'||layer==='sync')openSettings(layer==='help'?'help':'sync-open')
      else if(layer!=='error')hideDialog()
    }else if(!setup.hidden)showSetup(false)
    return
  }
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
      if(cue.type==='airtime'||ride.time-cue.at>.39)continue
      sound.effect(cue.type,!!cue.landingBonus)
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
    if(dialogOpen()&&!renderDirty)return
    if(!renderDirty && now-lastPaint<(reduced&&!preview?240:30))return
    if(preview&&clip){
      byId('listen-progress').style.width=(sound.time/clip.audio.duration*100)+'%'
      if(sound.finished){endPreview();return}
    }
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
function openHelp() {
  howTo(()=>openSettings('help'))
}
function openSettings(returnTo?:'help'|'sync-open') {
  settingsPanel(sound,reduced,flag=>{
    reduced=flag
    savePref('reduced',String(reduced))
    game.classList.toggle('reduced',flag)
    renderDirty=true
  },syncLabel(sound.syncMs),()=>syncPanel(sound,reduced,()=>openSettings('sync-open')),openHelp)
  if(returnTo)button(returnTo).focus({preventScroll:true})
}
function wireControls() {
  button('mute').onclick=()=>void toggleSound()
  button('fullscreen').onclick=fullscreen
  button('fullscreen').hidden=!document.fullscreenEnabled
  document.addEventListener('fullscreenchange',()=>{
    const full=!!document.fullscreenElement
    setIcon(button('fullscreen'),full?'exit':'full',full?'Exit fullscreen':'Fullscreen',' (F)')
  })
  button('settings').onclick=()=>openSettings()
  start.onclick=()=>showSetup(true)
  button('back').onclick=cancel
  button('try-trick').onclick=()=>{
    endPreview()
    studio.demonstrate()
    renderDirty=true
  }
  launch.onclick=()=>void begin('ride')
  const rnd=randomStream(93272)
  for(let i=0;i<64;i++){
    const star=document.createElement('i')
    const size=.6+2.35*rnd()**3
    star.style.cssText='left:'+100*rnd()+'%;top:'+rnd()*69+'%;width:'+size+'px;height:'+size+'px;--life:'+
      (2+5*rnd())+'s;--onset:'+(-6*rnd())+'s'
    byId('stardust').append(star)
  }
  button('library').onclick=()=>{
    if(preparing||mode!=='home'||setup.hidden||dialogOpen())return
    endPreview()
    musicPicker(selectedIndex,local,changeTrack)
  }
  input.onchange=()=>{upload(input.files?.[0]);input.value=''}
  button('prev').onclick=()=>nextTrack(-1)
  button('next').onclick=()=>nextTrack(1)
  listen.onclick=togglePreview
  button('close').onclick=cancel
  byId('overlay').onclick=e=>{if(e.target===byId('overlay')&&mode==='home')cancel()}
  riderButtons.forEach((b,i)=>b.onclick=()=>selectRider(i))
  playPause.onclick=pause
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
    if(!setup.hidden&&!building&&!dialogOpen()&&!(e.target as Element).closest('button,#song-choice'))swipe={x:e.clientX,id:e.pointerId}
  })
  window.addEventListener('pointercancel',e=>{if(swipe?.id===e.pointerId)swipe=undefined})
  window.addEventListener('pointerup',e=>{
    if(swipe?.id!==e.pointerId)return
    if(!setup.hidden&&!building&&!dialogOpen()&&Math.abs(e.clientX-swipe.x)>45)
      selectRider((studio.selected+(e.clientX>swipe.x?2:1))%3)
    swipe=undefined
  })
  window.addEventListener('keydown',e=>{
    if(e.metaKey||e.altKey||e.ctrlKey)return
    if(e.code==='Tab') {trapTab(e);return}
    if(e.repeat){if(e.code==='Space')e.preventDefault();return}
    if(e.code==='KeyQ'&&building&&lighter){e.preventDefault();lighter.abort();return}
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
      } else if(mode==='results'&&e.code==='Enter'&&!(e.target as Element).closest('button,summary')) {
        e.preventDefault();void run('start')
      }
      return
    }
    if(e.code==='KeyM') {void toggleSound();return}
    if(e.code==='KeyF'&&document.fullscreenEnabled) {void fullscreen();return}
    if(mode==='home') {
      if(preparing||building)return
      const target=e.target as Element
      if(e.code==='ArrowUp'||e.code==='ArrowDown'){
        e.preventDefault()
        const items=setup.hidden?[start,button('settings')]:
          [riderButtons[studio.selected],button('try-trick'),listen,button('library'),
            launch,button('back')].filter(b=>!b.disabled)
        const i=items.findIndex(b=>b===document.activeElement)
        items[i<0?0:(i+(e.code==='ArrowUp'?-1:1)+items.length)%items.length].focus({preventScroll:true})
      }else if(e.code==='Enter'&& !target.closest('button,input')){
        e.preventDefault()
        if(setup.hidden)showSetup(true)
        else launch.click()
      }else if(setup.hidden){
        if(e.code==='KeyH')openHelp()
      }else if(e.code==='ArrowLeft'||e.code==='ArrowRight'){
        e.preventDefault()
        const direction=e.code==='ArrowRight'?1:-1
        if(target.closest('#song-choice'))nextTrack(direction)
        else {
          selectRider((studio.selected+direction+riderButtons.length)%riderButtons.length)
          riderButtons[studio.selected].focus({preventScroll:true})
        }
      }else if(/^Digit[123]$/.test(e.code)){
        selectRider(+e.code.slice(-1)-1)
        riderButtons[studio.selected].focus({preventScroll:true})
      }else if(e.code==='KeyB')button('try-trick').click()
      else if(e.code==='KeyL')button('library').click()
      else if(e.code==='KeyD')void begin('map')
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
  start.focus({preventScroll:true})
  changeTrack(selectedIndex)
  await studio.prepare(riderButtons.map(b=>b.querySelector('canvas')!))
  engineReady=true
  updateReady()
  prevFrame=performance.now()
  requestAnimationFrame(update)
}
boot().catch(error=>{
  console.error(error)
  showDialog('error','Graphics unavailable','<p class="sub">Open Sundrift in a browser with WebGL 2 and hardware acceleration enabled.</p><button class="primary" type="button" id="reload">Retry</button>',false)
  button('reload').onclick=()=>location.reload()
})
