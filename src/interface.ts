import { worldFor, biomes } from './visual/world.ts'
import { type Sound } from './sound.ts'
import coversMeta from '../assets/worlds.json'
import scene0 from '../assets/scene-0.webp?url'
import scene1 from '../assets/scene-1.webp?url'
import scene2 from '../assets/scene-2.webp?url'
import scene3 from '../assets/scene-3.webp?url'
import scene4 from '../assets/scene-4.webp?url'
import scene5 from '../assets/scene-5.webp?url'
import { tempoSummary } from './music/timing.ts'
import { songs } from './catalog.ts'
import type { Clip, Track } from './sound.ts'
import { asTime, clamp } from './math.ts'
import { average, type Rhythm } from './analysis.ts'
import { libraryRecord, recordScore } from './record.ts'
import { MAX_MULTIPLIER } from './scoring.ts'
import { crestCue } from './visual/beacon.ts'
import { boostTitle, boostGrade, type Ride, type RideEvent } from './physics.ts'
import { cast } from './visual/rider.ts'

export const byId=<T extends HTMLElement=HTMLElement>(id:string)=>document.getElementById(id) as T
export const button=(id:string)=>byId<HTMLButtonElement>(id)
export const icon=(id:string)=>'<svg aria-hidden="true"><use href="#i-'+id+'"/></svg>'
export function setIcon(button:HTMLElement,name:string,label:string,shortcut='') {
  button.querySelector('use')!.setAttribute('href','#i-'+name)
  button.setAttribute('aria-label',label)
  button.title=label+shortcut
}
export function readPref(name:string) {
  try {return localStorage.getItem('sundrift.1.'+name)} catch {return null}
}
export function savePref(name:string,value:string) {
  try { localStorage.setItem('sundrift.1.'+name,value) } catch { /* private browsing */ }
}
export const number=(x:number)=>x.toLocaleString('en-US')
export function escape(text:string) {
  const box=document.createElement('span')
  box.textContent=text
  return box.innerHTML
}

const covers=[scene0,scene1,scene2,scene3,scene4,scene5]
// Never store a user's cover, title or samples in the web cache.
const fileCover='data:image/svg+xml;charset=UTF-8,'+encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100">'+
  '<defs><linearGradient id="sky" x2="65%" y2="100%"><stop stop-color="#152465"/><stop offset=".6" stop-color="#a44b99"/><stop offset="1" stop-color="#f38a4a"/></linearGradient></defs>'+
  '<rect width="100" height="100" fill="url(#sky)"/><circle cx="64" cy="38" r="22" fill="#ffce76"/>'+
  '<path fill="#411861" d="M0 50 Q26 31 51 60 T100 52 V100 H0Z"/><path fill="#081637" stroke="#77eaff" stroke-width="2" d="M-3 72 Q24 44 58 71 T104 60 V110 H-3Z"/></svg>')
function localCover(track:Track){
  // Use only the generated world and the wave heights, never embedded album
  // art or metadata. This small, in-memory cover changes with the input.
  const w=worldFor(track.chart)
  const [sky,mid,horizon,star,lip,deep]=biomes[w.coast].swatch
  const side=w.orbit.side>0?72:28
  const peaks=track.chart.plan!.peaks.filter(p=>p.start>=0).slice(0,4)
  const wave=peaks.map(p=>'c6 0 7 -'+(8+Math.round(p.height))+' 14 -'+(8+Math.round(p.height))+
    ' s7 '+(8+Math.round(p.height))+' 14 '+(8+Math.round(p.height))).join(' ')
  const art='<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100">'+
    '<defs><linearGradient x2="0" y2="100%" id="sky"><stop stop-color="'+sky+'"/><stop offset="52%" stop-color="'+mid+'"/><stop offset="76%" stop-color="'+horizon+'"/></linearGradient></defs>'+
    '<rect width="100" height="100" fill="url(#sky)"/><circle cx="'+side+'" cy="44" r="20" fill="'+star+'"/>'+
    '<circle cx="'+(100-side)+'" cy="21" r="10" fill="'+deep+'"/><path d="M-5 80 '+wave+' V100 H-5Z" fill="'+deep+'" stroke="'+lip+'" stroke-width="2"/></svg>'
  return 'data:image/svg+xml;charset=UTF-8,'+encodeURIComponent(art)
}
let noticeId=0
export function notifyUser(message:string) {
  const notice=byId('notice')
  notice.textContent=message
  notice.hidden=false
  clearTimeout(noticeId)
  noticeId=window.setTimeout(()=>notice.hidden=true,4400)
}

export function paintTrack(track:Track|Clip|undefined,index:number,pending?:string) {
  const song=songs[index], card=coversMeta[index]
  const chart=track&&'chart' in track?track.chart:undefined
  const world=chart?worldFor(chart):undefined
  const title=pending ?? track?.title ?? song?.title ?? 'Choose a song'
  const cover=track?.local&&'chart' in track?localCover(track):covers[index]??fileCover
  const name=world?.name??card?.name??''
  byId<HTMLImageElement>('cover').src=cover
  byId<HTMLImageElement>('loading-cover').src=cover
  // These are in-game postcards, so browsing never has to build a course.
  const scene=byId<HTMLImageElement>('setup-scene')
  scene.hidden=cover===fileCover
  if(!scene.hidden)scene.src=cover
  scene.classList.toggle('local',index===-1)
  byId('destination').querySelector('strong')!.textContent=name
  const game=byId('game')
  const coast=world?.coast??card?.coast as keyof typeof biomes|undefined
  if(coast){
    game.dataset.coast=coast
    game.style.setProperty('--atmosphere',biomes[coast].swatch[2])
  }else{
    delete game.dataset.coast
    game.style.removeProperty('--atmosphere')
  }
  byId('track-title').title=byId('track-title').textContent=title
  byId('loading-title').textContent=title
  const summary=chart?tempoSummary(chart):null
  const low=Math.round(summary?.low??0),high=Math.round(summary?.high??0)
  const speed=!summary?(card?card.bpm+' BPM':''):
    !summary.bpm||summary.fraction<.23?'Free timing':summary.fraction<.68?'Mixed timing':
    (high-low>7?low+'–'+high:Math.round(summary.bpm))+' BPM'
  const duration=track?.audio.duration??song?.length
  const details=byId('track-details')
  const genre=track?.genre??song?.genre
  const timing=[speed,duration&&asTime(duration)].filter(Boolean).join(' · ')
  const info=pending?'Opening song…':[genre,timing].filter(Boolean).join(' · ')
  details.title=byId('loading-meta').textContent=info
  if(!pending&&genre&&timing){
    const time=document.createElement('span')
    time.textContent=timing
    details.replaceChildren(genre+' ',time)
  }else details.textContent=info
  button('listen').title='Preview '+title+(chart?' in '+name:'')
  button('listen').setAttribute('aria-label','Preview song, '+title)
}

export function paintLoading(label:string,progress:number) {
  const status=byId('loading-label')
  if(status.textContent!==label)status.textContent=label
  byId<HTMLProgressElement>('loading-progress').value=progress
}

export type DialogKind='settings'|'sync'|'device'|'map'|'music'|'help'|'paused'|'results'|'error'
const overlay=byId('overlay')
const content=byId('content')
const dialog=byId('dialog')
let priorFocus:HTMLElement|undefined
export function dialogOpen() {return !overlay.hidden}
export function hideDialog() {
  if(overlay.hidden)return
  dialog.dispatchEvent(new Event('dismiss'))
  overlay.hidden=true
  content.replaceChildren()
  for(const id of ['home','tools','hud'])byId(id).inert=false
  if(priorFocus?.isConnected && !priorFocus.closest('[hidden]')) priorFocus.focus({preventScroll:true})
  priorFocus=undefined
}
export function showDialog(kind:DialogKind,title:string,html:string,canClose=true) {
  if(overlay.hidden) priorFocus=document.activeElement as HTMLElement
  else dialog.dispatchEvent(new Event('dismiss'))
  for(const id of ['home','tools','hud'])byId(id).inert=true
  byId('modal-heading').textContent=title
  byId('close').hidden=!canClose
  overlay.dataset.type=kind
  content.innerHTML=html
  overlay.hidden=false
  dialog.scrollTop=0
  dialog.focus({preventScroll:true})
}
export function trapTab(e:KeyboardEvent) {
  if(!dialogOpen()||e.code!=='Tab')return
  const items=Array.from(dialog.querySelectorAll<HTMLElement>('button:not(:disabled),input,summary')).filter(x=>!x.hidden&&!x.closest('[hidden]'))
  if(!items.length)return
  const a=items[0], b=items[items.length-1]
  if(e.shiftKey && (document.activeElement===a||document.activeElement===dialog)) {e.preventDefault();b.focus()}
  else if(!e.shiftKey && document.activeElement===b){e.preventDefault();a.focus()}
}

export function musicPicker(active:number,local:Clip|Track|undefined,onChoose:(index:number)=>void) {
  const list=songs.map((s,i)=>{
    const selected=i===active
    const meta=coversMeta[i]
    const {best,old}=libraryRecord(readPref,i)
    return '<button type="button" class="track-option" data-song="'+i+'" aria-pressed="'+selected+'">'+
      '<img alt="" class="cover" src="'+covers[i]+'">'+
      '<span class="scene-name">'+escape(meta.name)+'</span>'+
      '<span class="album-time">'+asTime(s.length)+'</span>'+
      '<span class="record">'+(selected?icon('check'):'')+'</span>'+
      '<span class="record-meta"><strong>'+escape(s.title)+'</strong><span>'+s.genre+' · '+meta.bpm+' BPM</span></span>'+
      (best?'<small class="high">'+icon('medal')+(old?'Past · ':'')+number(best)+'</small>':'')+'</button>'
  }).join('')
  const saved=local?'<button type="button" class="track-option local-choice" data-song="-1" aria-pressed="'+(active===-1)+'">'+
    icon('note')+'<span><strong>'+escape(local.title)+'</strong><small>Local file · '+asTime(local.audio.duration)+'</small></span>'+
    icon(active===-1?'check':'next')+'</button>':''
  showDialog('music','Music library',
    '<div class="track-list">'+list+'</div>'+saved+'<div class="import-row"><button id="browse" class="secondary">'+
    icon('upload')+'Load your music</button><p class="fine">Choose or drop an audio file.<br>It stays on this device.</p></div>')
  content.querySelectorAll<HTMLButtonElement>('.track-option').forEach(el=>el.onclick=()=>{
    hideDialog()
    onChoose(Number(el.dataset.song))
  })
  button('browse').onclick=()=>byId('audio-file').click()
}

export function settingsPanel(sound:Sound,reduced:boolean,onToggle:(flag:boolean)=>void,sync:string,onSync:()=>void,onHelp:()=>void) {
  function fader(name:'music'|'effects',label:string) {
    const n=Math.round(100*sound.levels[name])
    return '<label class="volume"><span>'+label+'</span><output id="'+name+'-level">'+n+'%</output>'+
      '<input type="range" min="0" max="100" value="'+n+'" id="'+name+'-volume" aria-label="'+label+'"></label>'
  }
  showDialog('settings','Settings','<div class="settings-grid">'+fader('music','Music')+fader('effects','Surf and effects')+
    '<label class="motion"><span>Reduce motion and flashes</span><input id="reduced" type="checkbox" '+(reduced?'checked':'')+'></label>'+
    '<button type="button" id="sync-open" class="setting-link">'+icon('sound')+'Audio sync<span>'+escape(sync)+'</span>'+icon('next')+'</button>'+
    '<button type="button" id="help" class="setting-link">'+icon('pad')+'How to play'+icon('next')+'</button>'+
    '<button type="button" class="primary" id="settings-done">Done</button></div>')
  for(const name of ['music','effects'] as const){
    const input=byId<HTMLInputElement>(name+'-volume')
    input.oninput=()=>{
      byId(name+'-level').textContent=input.value+'%'
      savePref('volume.'+name,input.value)
      sound.setLevel(name,Number(input.value)/100)
    }
  }
  button('sync-open').onclick=onSync
  button('help').onclick=onHelp
  byId<HTMLInputElement>('reduced').onchange=e=>onToggle((e.target as HTMLInputElement).checked)
  button('settings-done').onclick=hideDialog
}

export function howTo(back:()=>void) {
  showDialog('help','How to play',
    '<div class="steps">'+
      '<div>'+icon('list')+'<div><h3>Set up a ride</h3><p>Choose Start ride, then pick a rider and song. Tap the cover to preview. Open Music library to browse songs or load your own.</p></div></div>'+
      '<div>'+icon('dive')+'<div><h3>Dive downhill</h3><p>Hold <kbd>Space</kbd>, the left mouse button, or the screen to dive. Lean into the slope to pick up speed.</p></div></div>'+
      '<div>'+icon('wave')+'<div><h3>Release to glide</h3><p>Let go at the bottom, then dive again at the top of your flight. Land on the downhill face. A precise release and a clean line build speed you can carry into the next wave.</p></div></div>'+
      '<div>'+icon('spin')+'<div><h3>Gold crest · Liftoff</h3><p>Hold through the valley while the beacon shows two down arrows. Let go when it turns gold and points up. Earn points at takeoff, in the air and on a clean landing. Your chain is safe in flight.</p></div></div>'+
      '<div>'+icon('bolt')+'<div><h3>Beat &amp; flow boosts</h3><p>Press <kbd>Shift</kbd>, right-click or tap the bolt. On a beat, earn Good, Great or Perfect for closer timing. In Flow, boost whenever charged. Both add speed and a trick, then recharge over one wave.</p></div></div>'+
      '<div>'+icon('sound')+'<div><h3>Build a streak</h3><p>Every three clean landings or liftoffs raise your multiplier, up to '+MAX_MULTIPLIER+'×. Carry speed and time releases and boosts to the music for extra points. A rough landing costs speed and resets your streak.</p></div></div>'+
    '</div><p class="fine shortcuts">In Setup, press <kbd>L</kbd> to choose a song or <kbd>B</kbd> to preview a trick.</p>'+
    '<button type="button" class="primary" id="got-it">Back to settings</button>')
  button('got-it').onclick=back
}

export function deviceChoice(retry:()=>void,quiet:()=>void,back:()=>void) {
  showDialog('device','Audio unavailable',
    '<p class="sub">Check your output device and sound permissions, then try again. You can also ride this track muted.</p>'+
    '<div class="action-row">'+action('retry','sound','Try audio again',true)+
    action('quiet','muted','Ride muted')+action('home','home','Main menu')+'</div>',false)
  actions(id=>{if(id==='retry')retry();else if(id==='quiet')quiet();else back()})
}

export function pauseScreen(r:Ride,track:Track,handler:(id:string)=>void) {
  showDialog('paused','Paused',
    '<p class="sub">'+escape(track.title)+' · '+asTime(r.time)+' / '+asTime(track.chart.duration)+'</p>'+
    '<div class="action-row">'+action('resume','play','Resume',true)+action('restart','repeat','Restart')+
    action('home','home','Main menu')+'</div>')
  actions(handler)
}

function action(id:string,ico:string,label:string,primary=false) {
  return '<button type="button" class="'+(primary?'primary':'secondary')+'" data-action="'+id+'">'+icon(ico)+label+'</button>'
}
function actions(handler:(id:string)=>void) {
  content.querySelectorAll<HTMLButtonElement>('[data-action]').forEach(item=>item.onclick=()=>handler(item.dataset.action!))
}
export function results(r:Ride,track:Track,rider:number,handler:(id:string)=>void) {
  const {saved,record,legacy,previous}=recordScore(readPref,savePref,r.course,r.score,track)
  const metrics=[['Clean landings',r.smoothLandings],['Best streak',r.bestChain],['Liftoffs',r.liftoffs+' / '+r.course.lifts.length],['Top speed',Math.round(r.peakSpeed*3.6)+' km/h']]
  const b=r.breakdown
  const lines=[['Landings',b.landings],['Releases',b.releases],['Speed',b.speed],['Rhythm & boosts',b.rhythm],
    ['Liftoff',b.takeoff],['Airtime',b.airtime],['Lift landings',b.return]] as const
  const details='<details class="score-detail"><summary>How you scored</summary>'+
    lines.map(([name,value])=>'<div><span>'+name+'</span><b>'+number(value)+'</b></div>').join('')+
    '<p>'+r.boosts+' boosts · '+r.longestAir.toFixed(1)+' s longest flight'+
    (legacy?'<br>Earlier course · best '+number(legacy):'')+
    (previous?'<br>Previous scoring system · best '+number(previous):'')+'</p></details>'
  const html=
    '<p class="sub">'+escape(track.title)+' · '+cast[rider].name+'</p>'+
    '<div class="final-score"><span class="overline">'+(r.score>saved?'New best':'Score')+'</span><strong>'+number(r.score)+'</strong><small>Course best  '+number(record)+'</small></div>'+
    '<div class="stats">'+metrics.map(([k,v])=>'<div><strong>'+v+'</strong><small>'+k+'</small></div>').join('')+'</div>'+
    details+'<div class="action-row">'+action('restart','repeat','Ride again',true)+action('home','home','Main menu')+'</div>'+
    '<button type="button" class="review-ride" id="review" data-action="review" title="Review your ride (D)">'+icon('wave')+'Review your ride</button>'
  const show=()=>{
    showDialog('results','Ride complete',html,false)
    actions(handler)
  }
  show()
  return show
}

const pulseBar=byId<HTMLCanvasElement>('waveform')
const score=byId('score')
const combo=byId('combo')
const streak=byId('streak')
const reserve=byId('reserve')
const liftCue=byId('lift-cue')
const prompt=liftCue.querySelector('strong')!
const sub=liftCue.querySelector('span')!
const diveLabel=byId('dive').querySelector('b')!
const pace=byId('pace')
const transport=byId('play-time')
const bolt=byId('boost')
const boostLabel=bolt.querySelector('b')!
const guide=byId('guide')
const feedback=byId('feedback')

export function bindHud(track:Track) {
  byId('now-playing').textContent=track.title
  const ctx=pulseBar.getContext('2d')!
  const {chart}=track
  ctx.clearRect(0,0,pulseBar.width,pulseBar.height)
  for(let i=0;i<150;i++){
    const a=average(chart.energy,i/150*chart.duration,(i+1)/150*chart.duration)
    const b=average(chart.bass,i/150*chart.duration,(i+1)/150*chart.duration)
    const h=(.61*a+.39*b)*25+3
    ctx.fillStyle='#fff'
    ctx.beginPath();ctx.roundRect(i*6,32-h,4,h*2,2);ctx.fill()
  }
  for(const sector of chart.sections)if(sector.launch) {
    ctx.fillStyle='#ffac32'
    ctx.fillRect(Math.floor(sector.start/chart.duration*900),0,4,64)
  }
  liftCue.hidden=true
  feedback.replaceChildren()
  guide.textContent=''
}
function liftPrompt(r:Ride){
  const cue=crestCue(r)
  let heading='',detail='',state='',fill=0,label='Dive'
  if(r.lifting||r.time-r.lastLiftLand<1.17){
    state=r.lifting?'flight':'landed'
    heading=!r.lifting?'Lift landed':'Liftoff'
    detail=r.lifting?'+'+number(r.liftPoints)+' · '+r.air.toFixed(1)+' s':number(r.liftPoints)+' lift points'
    fill=1
  }else if(r.time-r.lastLateLift<.94){
    state='early';heading='Crest passed';detail='Release earlier'
  }else if(cue?.prompt){
    fill=cue.fill
    if(cue.phase==='ready'){
      state='release';heading='Ready';label='Glide';fill=1
    }else if(cue.phase==='early'&&r.time>r.lastJump&&r.time-r.lastJump<.85){
      state='early';heading='Early release';detail='Glide on'
    }else if(cue.phase==='early'){
      liftCue.hidden=true
      diveLabel.textContent='Dive'
      return false
    }else if(cue.phase==='release'){
      state='release';heading='Release!';fill=1;label='Let go'
    }else{
      state='approach'
      heading=r.liftReady?'Keep holding':'Hold for lift'
      detail=r.liftReady?'To the gold crest':'Past the valley'
      label='Hold'
    }
  }
  if(diveLabel.textContent!==label)diveLabel.textContent=label
  liftCue.hidden=!heading
  if(!heading)return false
  if(liftCue.dataset.state!==state)liftCue.dataset.state=state
  if(prompt.textContent!==heading)prompt.textContent=heading
  if(sub.textContent!==detail)sub.textContent=detail
  liftCue.style.setProperty('--fill',String(fill))
  return true
}
export function paintHud(r:Ride,b:Rhythm,reduced:boolean) {
  const s=number(r.score)
  if(score.textContent!==s)score.textContent=s
  const c='×'+r.multiplier
  if(combo.textContent!==c)combo.textContent=c
  const chain=r.chain+' streak'
  if(streak.textContent!==chain)streak.textContent=chain
  streak.hidden=r.chain<2
  const value=String(Math.round(r.momentum*100))
  if(reserve.getAttribute('aria-valuenow')!==value){
    reserve.setAttribute('aria-valuenow',value)
    reserve.style.setProperty('--flow',value+'%')
  }
  pace.textContent=String(Math.round(r.worldSpeed*3.6))
  const remaining=asTime(r.time)+' / '+asTime(r.chart.duration)
  if(transport.textContent!==remaining)transport.textContent=remaining
  pulseBar.parentElement!.style.setProperty('--pos',(r.time/r.chart.duration*100).toFixed(2)+'%')
  const active=r.boostReady(),charge=r.boostFill()
  const flow=b.mode!=='beat'
  const label=flow?'Flow boost':'Beat boost'
  if(label!==boostLabel.textContent){
    boostLabel.textContent=label
    bolt.setAttribute('aria-label',label)
    bolt.title=label+' (Shift)'+(flow?' · use whenever charged':'')
  }
  bolt.style.setProperty('--charge',(charge*360).toFixed(1)+'deg')
  bolt.style.setProperty('--pulse',String(!active||reduced?0:b.pulse))
  bolt.style.setProperty('--free',String(1-b.lock))
  bolt.classList.toggle('available',active)
  bolt.classList.toggle('flow',flow)
  bolt.classList.toggle('on-beat',active&&!flow&&!reduced&&boostGrade(b)!=='offbeat')
  let tip=''
  const touch=byId('game').classList.contains('touch')
  if(r.time<6.7 && r.smoothLandings<2) {
    tip=r.diving?'Release in the valley to glide':!r.grounded?(touch?'Hold to dive downhill':'Hold Space to dive downhill'):
      touch?'Hold the screen to dive':'Hold Space or click to dive'
  } else if(r.time<10.5 && r.boosts===0) tip=flow?
    (touch?'Tap the bolt whenever charged':'Press Shift whenever charged'):
    (touch?'Tap the bolt on a beat':'Press Shift on a beat to boost')
  if(liftPrompt(r))tip=''
  if(guide.textContent!==tip)guide.textContent=tip
  guide.hidden=!tip
}
export function flash(e:RideEvent,x:number,y:number,combo:number,reduced:boolean) {
  if(e.type==='jump'||e.type==='airtime'||e.type==='drop')return
  const words={perfect:'Perfect',smooth:'Smooth',boost:e.grade?boostTitle[e.grade]:'Boost',miss:'Rough landing',offbeat:'Off beat'}
  const pivot=document.createElement('div')
  pivot.className='callout '+e.type
  const upper=e.type==='boost'||e.type==='offbeat'
  const w=window.innerWidth,h=window.innerHeight
  const portrait=h>w
  // Keep the space above the helmet clear for the release icon.
  const ramp=!liftCue.hidden&&(liftCue.dataset.state==='approach'||liftCue.dataset.state==='release')
  const high=y<h*.37||ramp
  const aside=high?Math.max(118,.31*w):upper?68:0
  pivot.style.left=clamp(x+aside,82,w-82)+'px'
  pivot.style.top=clamp(y-(high?-64:upper?48:15),portrait?Math.max(224,.31*h):Math.min(h*.4,137),h*.71)+'px'
  // Several late taps in the same jump occupy one feedback slot.
  for(const old of feedback.querySelectorAll(upper?'.boost,.offbeat':'.perfect,.smooth,.miss'))old.remove()
  pivot.innerHTML='<strong>'+words[e.type]+'</strong>'+(e.points?'<span>+'+number(e.points-(e.landingBonus??0))+
    (!upper&&e.precision!==undefined&&e.precision>.93&&!e.lift?' · On point':!upper&&combo>1?' · '+combo+'×':'')+'</span>':'')
  feedback.append(pivot)
  pivot.animate([{opacity:0,translate:'0 0'},{opacity:1,offset:.12},{opacity:1,offset:.72},{opacity:0,translate:reduced?'0 0':'0 -44px'}],
    {duration:e.type==='offbeat'?560:870,easing:'ease-out'}).onfinish=()=>pivot.remove()
}
