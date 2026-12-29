import { percentile } from './music/curves.ts'
import { songs } from './catalog.ts'
import type { Track } from './sound.ts'
import { asTime, clamp, randomStream } from './math.ts'
import { average, type Rhythm } from './analysis.ts'
import { hitWindow, type Ride, type RideEvent } from './physics.ts'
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

function cover(i:number) {
  // Album sleeves are original mini vector landscapes, drawn once at 192 px.
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=192
  const c=canvas.getContext('2d')!
  const rng=randomStream(324+79*i)
  const [ink,hue,cream]=songs[i]?.colors ?? ['#172079','#3d80de','#44f7e8']
  const bg=c.createLinearGradient(64,0,96,146)
  bg.addColorStop(0,ink);bg.addColorStop(.63,hue);bg.addColorStop(1,cream)
  c.fillStyle=bg;c.fillRect(0,0,192,192)
  c.fillStyle='#fffded'
  for(let n=0;n<68;n++) c.fillRect(rng()*192,rng()*142,rng()*2,rng()*3)
  c.save()
  const x=80+rng()*32,y=77
  if(i===2||i===3||i===4) {
    c.translate(96,85)
    c.rotate(-.43)
    c.strokeStyle=cream;c.lineWidth=4
    for(let k=0;k<4;k++){
      c.beginPath()
      if(i===3)c.ellipse(0,0,68-k*9,45-k*8,0,0,2*Math.PI)
      else if(i===2) { c.moveTo(-78+k*16,51);c.lineTo(0,-62+k*13);c.lineTo(78-k*16,51);c.closePath() }
      else {c.rect(-58+9*k,-58+9*k,116-18*k,116-18*k)}
      c.stroke()
    }
  } else {
    c.fillStyle=cream;c.beginPath();c.arc(x,y,59,0,Math.PI*2);c.fill()
    for(let n=0;n<10;n++){c.fillStyle=hue;c.fillRect(x-61,y-1+6*n,122,.35+.51*n)}
  }
  c.restore()
  for(let n=0;n<3;n++) {
    c.fillStyle=n===2?'#080b2e':ink
    c.globalAlpha=.48+n*.23
    c.beginPath()
    c.moveTo(0,192)
    for(let k=0;k<=24;k++) {
      const ridge=16*Math.sin(.31*k+3*n)+rng()*(i===2?47:23)
      c.lineTo(k*8,130+21*n-ridge)
    }
    c.lineTo(192,192);c.closePath();c.fill()
  }
  c.globalAlpha=.81
  c.strokeStyle=cream
  for(let j=0;j<4;j++) {
    c.lineWidth=3-.45*j
    c.beginPath();c.moveTo(0,149+j*6);c.quadraticCurveTo(64,207,192,118+j*9);c.stroke()
  }
  return canvas.toDataURL('image/png')
}
const covers=songs.map((_,i)=>cover(i))
const fileCover=cover(-1)
const coverURL=(i:number)=>covers[i]||fileCover
let noticeId=0
export function notifyUser(message:string) {
  const notice=byId('notice')
  notice.textContent=message
  notice.hidden=false
  clearTimeout(noticeId)
  noticeId=window.setTimeout(()=>notice.hidden=true,4400)
}

export function paintTrack(track:Track|undefined,index:number,pending?:string) {
  byId<HTMLImageElement>('cover').src=coverURL(index)
  const title=pending ?? track?.title ?? songs[index]?.title ?? 'Choose music'
  byId('track-title').textContent=title
  button('library').setAttribute('aria-label','Browse tracks. Current track is '+title)
  const tempo=track?.chart.tempo.filter(t=>t.confidence>.12).map(t=>t.bpm)??[]
  const low=Math.round(percentile(tempo,.10)),high=Math.round(percentile(tempo,.90))
  const speed=!tempo.length?'Free timing':(high-low>7?low+'–'+high:Math.round(track!.chart.bpm))+' BPM'
  const text=pending?'Analyzing audio…':track ?
    [track.genre,speed,asTime(track.audio.duration)].join('  ·  '):
    'Browse soundtracks'
  byId('track-details').textContent=text
  button('listen').disabled=!!pending || !track
}

export type DialogKind='sync'|'device'|'map'|'music'|'help'|'paused'|'results'|'error'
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
  for(const id of ['home','home-actions','tools','hud'])byId(id).inert=false
  if(priorFocus?.isConnected && !priorFocus.closest('[hidden]')) priorFocus.focus({preventScroll:true})
  priorFocus=undefined
}
export function showDialog(kind:DialogKind,title:string,html:string,canClose=true) {
  if(overlay.hidden) priorFocus=document.activeElement as HTMLElement
  for(const id of ['home','home-actions','tools','hud'])byId(id).inert=true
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
  const items=Array.from(dialog.querySelectorAll<HTMLElement>('button:not(:disabled),input')).filter(x=>!x.hidden&&!x.closest('[hidden]'))
  if(!items.length)return
  const a=items[0], b=items[items.length-1]
  if(e.shiftKey && (document.activeElement===a||document.activeElement===dialog)) {e.preventDefault();b.focus()}
  else if(!e.shiftKey && document.activeElement===b){e.preventDefault();a.focus()}
}

export function musicPicker(active:number,local:Track|undefined,onChoose:(index:number)=>void) {
  const entries=[...songs.map((s,i)=>({...s,index:i}))]
  if(local) entries.push({title:local.title,genre:local.genre,index:-1,length:local.audio.duration,url:'',colors:['','','']})
  const list=entries.map(s=>'<button type="button" class="track-option" data-song="'+s.index+'" aria-pressed="'+(s.index===active)+'">'+
    '<img alt="" class="cover" src="'+coverURL(s.index)+'"><span><strong>'+escape(s.title)+'</strong><small>'+s.genre+'</small></span>'+
    '<small>'+asTime(s.length)+'</small>'+icon(s.index===active?'check':'next')+'</button>').join('')
  showDialog('music','Choose track','<div class="track-list">'+list+'</div><button id="browse" class="secondary">'+icon('upload')+'Load your music</button><p class="fine">Choose or drop an audio file. It stays on this device.</p>')
  content.querySelectorAll<HTMLButtonElement>('.track-option').forEach(el=>el.onclick=()=>{
    hideDialog()
    onChoose(Number(el.dataset.song))
  })
  button('browse').onclick=()=>byId('audio-file').click()
}

export function howTo(reduced:boolean,onToggle:(flag:boolean)=>void,sync:string,onSync:()=>void) {
  showDialog('help','How to play',
    '<div class="steps">'+
      '<div>'+icon('dive')+'<div><h3>Dive downhill</h3><p>Hold <kbd>Space</kbd>, the left mouse button, or the screen to dive. Build speed down the slope.</p></div></div>'+
      '<div>'+icon('wave')+'<div><h3>Release to glide</h3><p>Let go in the valley. Dive again at the top of your flight and land on the downhill face. Chain smooth landings for up to 8× points.</p></div></div>'+
      '<div>'+icon('bolt')+'<div><h3>Boost on the beat</h3><p>Tap <kbd>Shift</kbd>, right-click, or tap the bolt as its ring flashes. A boost adds speed and a trick on takeoff. It recharges in about one wave.</p></div></div>'+
    '</div><label class="motion"><span>Reduce motion and flashes</span><input id="reduced" type="checkbox" '+(reduced?'checked':'')+'></label>'+
    '<button type="button" id="sync-open">'+icon('sound')+'Audio sync<span>'+escape(sync)+'</span>'+icon('next')+'</button>'+
    '<button type="button" class="primary" id="got-it">Got it</button>')
  button('sync-open').onclick=onSync
  byId<HTMLInputElement>('reduced').onchange=e=>onToggle((e.target as HTMLInputElement).checked)
  button('got-it').onclick=hideDialog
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
  const key='best.'+track.id
  const saved=Number(readPref(key))||0
  const record=Math.max(saved,r.score)
  if(r.score>saved) savePref(key,String(record))
  const metrics=[['Smooth landings',r.smoothLandings],['Best combo',r.bestChain+'×'],['Beat boosts',r.boosts],['Longest flight',r.longestAir.toFixed(1)+' s']]
  const html=
    '<p class="sub">'+escape(track.title)+' · '+cast[rider].name+'</p>'+
    '<div class="final-score"><span class="overline">'+(r.score>saved?'New best':'Score')+'</span><strong>'+number(r.score)+'</strong><small>Track best  '+number(record)+'</small></div>'+
    '<div class="stats">'+metrics.map(([k,v])=>'<div><strong>'+v+'</strong><small>'+k+'</small></div>').join('')+'</div>'+
    '<div class="action-row">'+action('restart','repeat','Ride again',true)+action('home','home','Main menu')+'</div>'+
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
const pace=byId('pace')
const transport=byId('play-time')
const bolt=byId('boost')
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
  feedback.replaceChildren()
  guide.textContent=''
}
export function paintHud(r:Ride,b:Rhythm,reduced:boolean) {
  const s=number(r.score)
  if(score.textContent!==s)score.textContent=s
  const c='×'+r.multiplier
  if(combo.textContent!==c)combo.textContent=c
  pace.textContent=String(Math.round(r.worldSpeed*3.6))
  const remaining=asTime(r.time)+' / '+asTime(r.chart.duration)
  if(transport.textContent!==remaining)transport.textContent=remaining
  pulseBar.parentElement!.style.setProperty('--pos',(r.time/r.chart.duration*100).toFixed(2)+'%')
  const active=b.nearest>=r.nextBoostBeat
  const charge=clamp(1-(r.nextBoostBeat-b.index-b.phase)/r.chargeBeats)
  bolt.style.setProperty('--charge',(charge*360).toFixed(1)+'deg')
  bolt.style.setProperty('--pulse',String(!active||reduced?0:b.pulse))
  bolt.classList.toggle('available',active)
  bolt.classList.toggle('on-beat',active && b.distance<=hitWindow(b.period))
  byId('dive').classList.toggle('pressing',r.diving)
  let tip=''
  const touch=byId('game').classList.contains('touch')
  if(r.time<6.7 && r.smoothLandings<2) {
    tip=r.diving?'Release in the valley to glide':!r.grounded?'Dive onto the downhill slope':
      touch?'Hold the screen to dive':'Hold Space or click to dive'
  } else if(r.time<10.5 && r.boosts===0) tip=touch?'Tap the bolt on a beat':'Press Shift on a beat to boost'
  if(guide.textContent!==tip)guide.textContent=tip
  guide.hidden=!tip
}
export function flash(e:RideEvent,x:number,y:number,combo:number,reduced:boolean) {
  if(e.type==='jump')return
  const words={perfect:'Perfect',smooth:'Smooth',boost:'Beat boost',drop:'Liftoff',miss:'Rough landing',offbeat:'Off beat'}
  const pivot=document.createElement('div')
  pivot.className='callout '+e.type
  const upper=e.type==='drop'||e.type==='boost'
  pivot.style.left=clamp(x+(upper?70:0),84,window.innerWidth-86)+'px'
  pivot.style.top=clamp(y-(upper?77:14),window.innerHeight*.22,window.innerHeight*.7)+'px'
  pivot.innerHTML='<strong>'+words[e.type]+'</strong>'+(e.points?'<span>+'+number(e.points)+
    ((e.type==='perfect'||e.type==='smooth')&&combo>1?' · '+combo+'×':'')+'</span>':'')
  feedback.append(pivot)
  pivot.animate([{opacity:0,translate:'0 0'},{opacity:1,offset:.12},{opacity:1,offset:.72},{opacity:0,translate:reduced?'0 0':'0 -44px'}],
    {duration:e.type==='offbeat'?560:870,easing:'ease-out'}).onfinish=()=>pivot.remove()
}
