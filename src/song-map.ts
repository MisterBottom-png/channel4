import { examples, ledger, ledgers, type Ledger } from './map-ledger.ts'
import { keys, laneAt, lenses, subjects, type Lens } from './map-lanes.ts'
import type { Instrument } from './music/parts.ts'
import { lockAt, timingMode } from './music/timing.ts'
import { reviewStats, type RideReview } from './ride-log.ts'
import { sample, type Chart } from './analysis.ts'
import { alignment, type Link } from './audit.ts'
import { worldFor } from './visual/world.ts'
import { journey } from './visual/horizon/journey.ts'
import { routeFor, type Route } from './visual/route.ts'
import { mapData, serializeMap, reportTitle } from './map-data.ts'
import { Course } from './course.ts'
import { byId, button, escape, hideDialog, icon, notifyUser, setIcon, showDialog } from './interface.ts'
import { asTime, clamp } from './math.ts'
import { indexAt } from './music/curves.ts'
import { SongPlot } from './song-plot.ts'
import type { Sound, Track } from './sound.ts'

const clock=(t:number)=>asTime(t)+'.'+String(Math.floor(100*t+1e-5)%100).padStart(2,'0')
const ms=(seconds:number)=>(Math.round(seconds*1000)>0?'+':'')+Math.round(seconds*1000)+' ms'
const percent=(v:number)=>Math.round(v*100)+'%'
const title=(a:string)=>a.charAt(0).toUpperCase()+a.slice(1)
const labels={pace:'Pace',width:'Wave width',heightChange:'Height change',slope:'Slope limit'}
function status(link:Link) {
  if(link.removed)return 'Lift removed'
  if(link.status==='unpaired')return 'No crest within 320 ms'
  return link.status==='aligned'?'Aligned':'Shifted'
}
function exportMap(track:Track,links:Link[],player?:RideReview){
  const out=serializeMap(mapData(track,links,player))
  const blob=URL.createObjectURL(new Blob([out],{type:'application/json'}))
  const a=document.createElement('a')
  a.href=blob
  a.download='sundrift-'+reportTitle(track).replace(/[^\p{L}\p{N}-]/gu,'-').slice(0,55)+'-map.json'
  a.click()
  setTimeout(()=>URL.revokeObjectURL(blob),10000)
}

/** Draw the real route inventory. The horizontal axis is song time, so
 * scrubbing the map and changing the rider trace do not move a landmark. */
function coastStrip(c:Chart,route:Route){
  const u=(t:number)=>(t*1000/c.duration).toFixed(2)
  const ridge=route.ridge.height.map((v,i)=>u(route.ridge.times[i])+','+(76-43*v).toFixed(1))
  const islands=route.sites.filter(s=>s.crossing>=0&&s.crossing<=route.length).map(s=>{
    const x=+u(s.t)
    const w=2.9*s.breadth+s.scale
    const base=78,peak=base-(8+20*s.height)*s.scale
    if(s.headland)return '<path d="M'+x+' '+Math.max(4,peak-18)+'V78" stroke="#ffe5ac" stroke-width="4"/>'
    return '<path d="M'+(x-w)+' 78 L'+(x+s.yaw*w)+' '+peak+' L'+(x+w)+' 78Z" fill="'+
      (s.layer==='near'||s.layer==='foreshore'?'#ffbf72':s.layer==='stacks'?'#569bba':'#60d5cd')+'"/>'
  }).join('')
  const marks=route.landmarks.map(q=>'<path d="M'+u(q.time)+' 0v78" stroke="#fff1ba" stroke-width="1.7" stroke-dasharray="4 3"/>').join('')
  return '<svg class="coast-strip" role="img" aria-label="World by time. Purple mountain contour, teal offshore islands, amber near islands and gold waterfalls." viewBox="0 0 1000 80" preserveAspectRatio="none">'+
    '<polygon points="0,78 '+ridge.join(' ')+' 1000,78" fill="#574684"/>'+islands+marks+
    '<path d="M0 78H1000" stroke="#6bd8fb" stroke-width="2"/><path id="coast-now" d="M0 0V80" stroke="white" stroke-width="2"/></svg>'
}

function initialStats(c:Chart){
  const plan=c.plan!,attempts=plan.audit!.attempts
  const crests=plan.peaks.filter(w=>w.start>=0&&w.start<c.duration).length
  const stage=plan.audit!.fallback?'Fallback without lifts':plan.regularGrid?'Regular spacing':
    plan.smoothing?'Smoothed course':'First pass'
  const path=c.tracking.path==='fusion'?'Hybrid':c.tracking.path==='neural'?'Neural pulse':'Spectral pulse'
  return path+' · '+stage+' · '+crests+' waves · '+new Set(plan.guards.map(g=>g.time)).size+
    ' adjusted · '+(attempts>1?attempts+' attempts · ':'')+plan.checked!.landings+' reference landings'
}

function table(c:Chart,course:Course,links:Link[],what:string,player?:RideReview){
  const harmonic=new Map(c.phrases.filter(p=>p.harmonicConfidence).map(p=>[p.start,p.harmonicConfidence!]))
  const eventLabel=(l:Link)=>l.type==='phrase'&&harmonic.has(l.time)?
    'Phrase · harmony '+percent(harmonic.get(l.time)!):title(l.type)
  const linkRows=links.filter(l=>what==='cues'?['arrival','release','lift'].includes(l.type):['bar','phrase','section','attack'].includes(l.type))
  const evidence=what==='evidence'
  const guards=what==='limits'
  const board=what==='board'
  const world=what==='world'
  const timing=what==='timing',boosts=what==='boosts',flights=what==='flights'
  const columns=evidence?['Time','End','Clock','Pulse','Precision','Other rates','Bar phase','Groups']:flights?['Gold crest','Release','Takeoff','Flight','Air points','Return bonus','Landing','Lift total']:timing?['Start','End','Timing','Evidence']:boosts?['Input','Grade','Beat','Offset']:world?['Section','Coast','Distance','Energy','Height','Sharpness','Spacing','Current','Course pace','Lift','Reveal']:board?['Crest','Source','Rider time','Offset','Air above lip','Landing'] : guards?['Time','Limit','Requested','Applied','Change']:['Time','Event','First crest offset','Final offset','Result']
  const ref=c.plan!.reference!
  const sources=new Map(c.plan!.peaks.map(w=>[w.start,w.source]))
  const periods=c.timing.map(s=>[s.start,clock(s.end),s.mode==='beat'?'Beat':s.mode==='free'?'Flow':'Blend',
    s.mode==='beat'?'Graded boosts':s.mode==='free'?'Notes, phrases and energy':'Crossfade · flow boosts'] as const)
  const decisions=c.tracking.decisions.map(d=>[d.start,clock(d.end),title(d.reason),
    d.before===undefined?'Phase conflict · bar votes muted':Math.round(d.before)+' → '+Math.round(d.after!)+
    (d.reason==='unstable guide'||d.reason==='weak acoustic grid'?' speed changes':' BPM')+(d.support===undefined?'':' · '+percent(d.support))] as const)
  const spans=c.listening.pulse.spans.map(s=>{
    const alt=s.options.slice(1).filter(o=>o.support>.09).map(o=>Math.round(o.bpm)+(o.offset?' shifted':'')+' · '+percent(o.support)+(o.sharedBars?' ∥':'')).join(' / ')
    return [s.start,clock(s.end),s.options.length?Math.round(s.options[0].bpm)+' BPM':title(s.mode==='free'?'flow':'blend'),
      percent(s.existence),percent(s.timing),alt||'—',s.barPhase?percent(s.barPhase):'—',s.groups.length?s.groups.join('+')+' · '+percent(s.grouping):'—'] as const
  })
  const rests=c.listening.rests.map(r=>[r.start,clock(r.end),r.reason==='silence'?'Rest':'Steady tone','—','—','Navigation only','—','—'] as const)
  const rows=evidence?[...spans,...rests].sort((a,b)=>a[0]-b[0]):flights?(player?.flights??[]).map(a=>[a.peak,a.offset===null?'—':ms(a.offset),
    a.takeoff,a.seconds?a.seconds.toFixed(2)+' s':'—',a.airtime,a.landing,a.result==='passed'?'Passed crest':title(a.result),
    a.takeoff+a.airtime+a.landing] as const):timing?[...periods,...decisions].sort((a,b)=>a[0]-b[0]):
    boosts?(player?.boosts??[]).map(b=>[b.time,title(b.grade),b.beat===null?'—':clock(b.beat),b.offset===null?'—':ms(b.offset)] as const):
    world?worldFor(c).passages.map((p,i)=>{
    const v=(course.tide.displacement(p.end)-course.tide.displacement(p.start))/Math.max(.001,p.end-p.start)
    const pace=(course.timeline(p.end).x-course.timeline(p.start).x)/Math.max(.001,p.end-p.start)
    const route=routeFor(c,course),s=route.sections[i]
    const cue=route.landmarks.find(x=>x.section===i)
    return [p.start,title(p.habitat)+' '+percent(p.blend),Math.round(s.start)+'–'+Math.round(s.end)+' m',
      percent(c.sections[i].energy),s.height.toFixed(2)+'×',percent(s.sharpness),Math.round(s.spacing)+' m',v.toFixed(1)+' m/s',
      ((v+pace)*3.6).toFixed(1)+' km/h',p.launch?'Yes':'—',cue?clock(cue.time)+' · '+percent(cue.drive):'—'] as const
  }):board?ref.passes.map((p,i)=>{
    const end=ref.passes[i+1]?.time??c.duration
    const contact=ref.contacts.find(x=>x.time>=p.time&&x.time<end)
    const error=(p.time-p.expected)*1000
    return [p.expected,title(sources.get(p.expected)??'wave'),clock(p.time),(error>=.005?'+':'')+error.toFixed(2)+' ms',p.airborne?p.height.toFixed(2)+' m':'On water',
      contact?title(contact.kind)+' · '+percent(Math.abs(contact.phase))+(contact.phase<0?' before lip':' down'):'—'] as const
  }):guards?c.plan!.guards.map(g=>[g.time,labels[g.parameter],g.requested.toFixed(2),g.applied.toFixed(2),(g.applied-g.requested).toFixed(2)] as const):
    linkRows.map(l=>[l.time,eventLabel(l),ms(l.initial),ms(l.delta),status(l)] as const)
  return '<table><thead><tr>'+columns.map(s=>'<th>'+s+'</th>').join('')+'</tr></thead><tbody>'+
    rows.map(([time,...fields])=>'<tr><td><button type="button" data-jump="'+time+'">'+clock(time)+'</button></td>'+
      fields.map(s=>'<td>'+s+'</td>').join('')+'</tr>').join('')+'</tbody></table>'+
    (rows.length?'':'<p class="fine">No entries for this track.</p>')
}

/** Developer view of the selected, already decoded track. Neither a second
 * analysis nor a simplified course is substituted for the playable one. */
export function songMap(track:Track,sound:Sound,unmute:()=>void,player?:RideReview) {
  // A local view swaps the last lane without changing the saved course.
  const reference=track.chart.plan!.reference!
  const c:Chart={...track.chart,plan:{...track.chart.plan!,reference:player??reference}}
  const links=alignment(c)
  const course=new Course(c)
  const world=worldFor(c)
  const total=c.duration
  const steps=Float32Array.from([...new Set([0,...c.tempo.filter(p=>lockAt(c,p.time)>=.86).map(p=>p.time),
    ...c.attacks.filter(a=>lockAt(c,a.time)<.86).map(a=>a.time),...c.phrases.map(p=>p.start),total])].sort((a,b)=>a-b))
  const events=links.filter(l=>l.type==='arrival'||l.type==='release')
  const moments=[0,...new Set([...c.sections.map(s=>s.start),...events.map(e=>e.time)].filter(t=>t>0)),total].sort((a,b)=>a-b)
  const jumpButton=(id:string,label:string,key:string)=>'<button type="button" id="'+id+'" aria-label="'+label+'" title="'+label+'">'+icon(key)+'</button>'
  const spots=examples(c)
  const marks=['Timing','Bar · Meter','Form · Phrase','Pitch','Tension','Release']
  const compare=player?'<div class="run-compare"><div class="map-tabs" role="group" aria-label="Rider on the chart">'+
    '<button type="button" data-trace="player" aria-pressed="true">Your ride</button>'+
    '<button type="button" data-trace="test" aria-pressed="false">Reference</button></div><div id="run-summary" aria-live="polite"></div></div>':''
  showDialog('map',player?'Ride review':'Song map',
    '<div class="map-head"><div class="map-name">'+icon('wave')+'<strong>'+escape(track.title)+'</strong><span>'+escape(track.genre)+' · '+escape(world.name)+'</span></div>'+
    '<button type="button" id="map-save" title="Save instrument detections, course and timing. Audio and imported filenames are excluded.">'+icon('upload')+'Export JSON</button></div>'+
    compare+'<div class="map-ctl"><div class="map-media">'+jumpButton('map-prev','Previous event','prev')+
    jumpButton('map-play','Play track','play')+jumpButton('map-next','Next event','next')+'</div>'+
    '<div id="map-clock"></div><input id="map-range" type="range" min="0" max="'+total+'" value="0" step=".001" aria-label="Seek through song">'+
    '<div class="map-zoom" role="group" aria-label="Timeline zoom">'+
    [0,20,6].map(t=>'<button type="button" data-zoom="'+t+'" aria-pressed="'+(t===0)+'">'+(t?t+'s':'Full')+'</button>').join('')+'</div></div>'+
    '<div class="map-values">'+marks.map((k,i)=>'<div><small>'+k+'</small><b id="val-'+i+'"></b></div>').join('')+'</div>'+
    '<div class="map-lenses"><div class="map-tabs" role="group" aria-label="Timeline layers">'+
    lenses.map((name,i)=>'<button type="button" aria-pressed="'+(i===0)+'" data-lens="'+name+'">'+name+'</button>').join('')+'</div>'+
    '<select aria-label="Select part" id="map-part" hidden>'+subjects.map(name=>'<option value="'+name+'">'+title(name)+'</option>').join('')+'</select>'+
    '<output id="part-level" hidden></output><p id="map-hint">'+keys.Overview+'</p></div>'+
    '<div class="map-plot"><canvas id="song-plot" role="img" aria-label="Timeline of sections, phrases, bars, beats, note attacks, free timing, frequency bands, melody, tension, release, musical events, terrain and dive inputs"></canvas><i id="map-cursor"></i></div>'+
    '<div class="map-key"><span><i>▲</i> Arrival</span><span><i>▼</i> Release</span><span><i>◯</i> Lift</span><span><i>┄</i> Offset</span><output id="map-link"></output></div>'+
    '<div class="map-foot"><span>'+(player?'Green holds · White landings · Pink misses · Gold beats · Mint flow':initialStats(c))+
    '</span><button type="button" id="map-more" aria-expanded="false" aria-controls="map-details">'+(player?'Inspect ride':'Inspect events')+' '+icon('next')+'</button></div>'+
    '<div id="map-details" hidden>'+
    (spots.length?'<div class="map-spots" role="group" aria-label="Listen closely">'+spots.map((q,i)=>
     '<button type="button" data-spot="'+i+'" title="'+escape(q.description)+'">'+q.label+' <time>'+clock(q.time)+'</time></button>').join('')+
     '</div>':'')+'<div class="map-tabs" role="group" aria-label="Event details">'+
    '<button type="button" data-view="cues">Cues &amp; lifts</button><button type="button" data-view="meter">Form &amp; bars</button><button type="button" data-view="limits">Wave limits</button><button type="button" data-view="board">Rider</button><button type="button" data-view="world">World</button><button type="button" data-view="timing">Timing</button><button type="button" data-view="evidence">Pulse evidence</button>'+
    Object.entries(ledgers).map(([k,name])=>'<button type="button" data-view="'+k+'">'+name+'</button>').join('')+
    (player?'<button type="button" data-view="boosts">Boosts</button><button type="button" data-view="flights">Liftoffs</button>':'')+'</div>'+
    '<p class="audit-copy" id="map-about"></p><div id="map-table"></div>'+
    '<div id="map-pager" hidden><button type="button" id="rows-back">Previous</button><output id="map-page"></output>'+
    '<button type="button" id="rows-next">Next</button></div></div>')
  byId('overlay').classList.toggle('has-review',!!player)
  const plot=new SongPlot(byId<HTMLCanvasElement>('song-plot'),c,course,links)
  const plotWrap=plot.canvas.parentElement!
  const range=byId<HTMLInputElement>('map-range')
  const play=button('map-play'),cursor=byId('map-cursor')
  const det=byId('map-details')
  const vals=marks.map((_,i)=>byId('val-'+i))
  const zooms=Array.from(document.querySelectorAll<HTMLButtonElement>('[data-zoom]'))
  const sections=Float32Array.from(c.sections,s=>s.start)
  const phrases=Float32Array.from(c.phrases,p=>p.start)
  let t=0,zoom=0,playing=false,disposed=false,scrub=false,again=false,frame=0,version=0
  const level=byId('part-level')
  const part=byId<HTMLSelectElement>('map-part'),hint=byId('map-hint')
  const layerButtons=Array.from(document.querySelectorAll<HTMLButtonElement>('[data-lens]'))
  let nearest:Link|undefined
  let coastCursor:Element|null=null
  function redraw(){
    const span=zoom?Math.min(zoom,total):total
    const a=clamp(t-.35*span,0,total-span)
    plot.render(a,a+span)
  }
  function display(){
    if(!plot.end||t<plot.start||t>plot.end)redraw()
    cursor.style.left=plot.x(t)+'px'
    coastCursor?.setAttribute('transform','translate('+(t*1000/total)+' 0)')
    const k=Math.min(c.tempo.length-1,indexAt(c.beats,t))
    const b=c.tempo[k]
    const bar=indexAt(c.downbeats,t)
    const m=c.bars[bar]
    const section=c.sections[indexAt(sections,t)]
    const pitch=sample(c.register,t),slope=sample(c.contour,t)
    const note=Math.round(pitch)
    const noteName=['C','C♯','D','D♯','E','F','F♯','G','G♯','A','A♯','B'][note%12]+(Math.floor(note/12)-1)
    const q=lockAt(c,t),mode=timingMode(q)
    const estimate=mode==='beat'
    vals[0].textContent=estimate?Math.round(b.bpm)+' BPM':mode==='transition'?'Blend '+percent(q):'Flow'
    vals[0].title='Beat influence '+percent(q)+' · local confidence '+percent(b.confidence)
    const known=estimate&&m&&t>=m.start&&t<m.end
    vals[1].textContent=known?bar+1+' · '+m.meter.numerator+'/'+m.meter.denominator:'—'
    vals[1].title=known?'Estimated groups '+m.meter.groups.join(' + ')+' · confidence '+percent(m.meter.confidence):'Uncertain meter'
    const phrase=indexAt(phrases,t)
    vals[2].textContent=section.label+' · P'+(phrase+1)
    const shape=c.phrases[phrase]?.harmonicConfidence
    vals[2].title=shape?'Harmonic change score '+percent(shape):'Estimated section and phrase'
    vals[2].classList.toggle('harmonic',!!shape)
    vals[3].textContent=sample(c.voicing,t)>.22&&note>0?noteName+(slope>.12?' ↗':slope<-.12?' ↘':' →'):'—'
    vals[4].textContent=percent(sample(c.tension,t))
    vals[5].textContent=percent(sample(c.release,t))
    if(plot.lens==='Parts'){
      const a=laneAt(c,plot.part)
      const k=clamp(Math.round(t*c.listening.layers.hz),0,a.confidence.length-1)
      const confident=a.confidence[k]>=a.threshold&&plot.part!=='vocals'
      level.textContent=(confident?'Supported':plot.part==='vocals'?'Experimental':'Uncertain')+' · '+percent(a.confidence[k]/255)
    }
    const link=events.reduce<Link|undefined>((best,e)=>!best||Math.abs(e.time-t)<Math.abs(best.time-t)?e:best,undefined)
    if(nearest!==link||!link){
      nearest=link
      const lifted=link&&c.sections.some(s=>s.launch&&s.start===link.time)
      byId('map-link').textContent=link?'Nearest '+link.type+' '+clock(link.time)+(lifted?' · Lift':'')+
        ' · Crest '+ms(link.delta):'No confident events'
    }
    byId('map-clock').textContent=clock(t)+' / '+asTime(total)
    range.value=String(t)
    range.style.setProperty('--pos',(t/total*100)+'%')
    range.setAttribute('aria-valuetext',clock(t))
  }
  let paused=false
  function stop(keepPlace=false){
    ++version
    if(playing&&keepPlace){
      t=Math.min(total,sound.pause())
      paused=true
      display()
    }else if(!keepPlace){
      if(playing||paused)sound.stop()
      paused=false
    }
    playing=false
    setIcon(play,'play','Play track')
    cancelAnimationFrame(frame)
  }
  function tick(){
    if(disposed||!playing)return
    t=Math.min(total,sound.time)
    display()
    if(sound.finished){stop();return}
    frame=requestAnimationFrame(tick)
  }
  async function begin(){
    const token=++version
    try{
      await sound.ready()
      if(disposed||token!==version||document.hidden)return
      if(!paused&&t>=total-.001)t=0
      if(sound.muted)unmute()
      playing=true
      if(paused)sound.resume(track,t,true)
      else sound.start(track,t,true)
      paused=false
      setIcon(play,'pause','Pause track')
      tick()
    }catch{stop();notifyUser('This browser could not start audio playback.')}
  }
  function seek(next:number,center=false){
    const wasPlaying=playing
    if(wasPlaying||paused)stop()
    t=clamp(next,0,total)
    if(center)redraw()
    display()
    if(wasPlaying&&t<total-.001)void begin()
  }
  function changeLens(lens:Lens,note?:string){
    plot.lens=lens
    for(const b of layerButtons)b.setAttribute('aria-pressed',String(b.dataset.lens===lens))
    part.hidden=level.hidden=lens!=='Parts'
    hint.textContent=note??(lens==='Parts'&&plot.part==='vocals'?'Voice activity is experimental. It does not identify a singer or affect scoring.':
      lens==='Parts'&&laneAt(c,plot.part).threshold>255?'This part is unverified. Only the strength estimate is shown.':keys[lens])
    plot.canvas.setAttribute('aria-label','Song time, sections, musical clock, '+lens.toLowerCase()+', events, terrain and board inputs. '+hint.textContent)
    redraw();display()
  }
  for(const b of layerButtons)b.onclick=()=>changeLens(b.dataset.lens as Lens)
  part.onchange=()=>{plot.part=part.value as Instrument;changeLens('Parts')}
  for(const b of document.querySelectorAll<HTMLButtonElement>('[data-spot]'))b.onclick=()=>{
    const q=spots[Number(b.dataset.spot)]
    zooms.find(v=>v.dataset.zoom==='20')?.click()
    changeLens(q.lens,q.description)
    seek(q.time,true)
    byId('dialog').scrollTop=0
    range.focus({preventScroll:true})
  }
  play.onclick=()=>{if(playing)stop(true);else void begin()}
  button('map-save').onclick=()=>exportMap(track,links,player)
  button('map-prev').onclick=()=>seek(moments.filter(v=>v<t-.047).at(-1)??0,true)
  button('map-next').onclick=()=>seek(moments.find(v=>v>t+.047)??total,true)
  range.oninput=()=>seek(+range.value,true)
  for(const z of zooms)z.onclick=()=>{
    zoom=Number(z.dataset.zoom)
    for(const other of zooms)other.setAttribute('aria-pressed',String(other===z))
    redraw();display()
  }
  function grab(){
    again=playing
    stop();scrub=true
  }
  function letGo(){
    if(!scrub)return
    scrub=false
    if(again&&t<total-.001)void begin()
    again=false
  }
  range.onpointerdown=grab
  range.onpointerup=range.onpointercancel=range.onlostpointercapture=letGo
  plot.canvas.onpointerdown=e=>{
    if(e.button!==0||scrub)return
    e.preventDefault();plot.canvas.setPointerCapture(e.pointerId)
    grab();seek(plot.seek(e.clientX))
  }
  plot.canvas.onpointermove=e=>{if(scrub&&plot.canvas.hasPointerCapture(e.pointerId))seek(plot.seek(e.clientX))}
  plot.canvas.onpointerup=plot.canvas.onpointercancel=plot.canvas.onlostpointercapture=letGo
  const tabs=Array.from(document.querySelectorAll<HTMLButtonElement>('[data-view]'))
  let detail=player?'board':'cues'
  const pager=byId('map-pager')
  const prev=button('rows-back'),nextPage=button('rows-next')
  function page(view:Ledger,offset=0){
    const limit=120
    const list=view.rows.slice(offset,offset+limit)
    const field=(k:string|number)=>'<td>'+escape(String(k))+'</td>'
    const table=byId('map-table')
    table.innerHTML=list.length?'<table><thead><tr>'+view.heading.map(k=>'<th scope="col">'+escape(k)+'</th>').join('')+
      '</tr></thead><tbody>'+list.map(([t,...fields])=>'<tr><td><button type="button" data-jump="'+t+'">'+clock(t)+
      '</button></td>'+fields.map(field).join('')+'</tr>').join('')+'</tbody></table>':
      '<p class="fine">No observations on this ride.</p>'
    table.scrollTop=table.scrollLeft=0
    pager.hidden=view.rows.length<=limit
    prev.disabled=!offset
    nextPage.disabled=offset+limit>=view.rows.length
    byId('map-page').textContent=(offset+1)+'–'+(offset+list.length)+' of '+view.rows.length
    prev.onclick=()=>page(view,Math.max(0,offset-limit))
    nextPage.onclick=()=>page(view,offset+limit)
  }
  function rows(choice:string){
    detail=choice
    for(const tab of tabs)tab.setAttribute('aria-pressed',String(tab.dataset.view===choice))
    const extra=ledger(c,choice)
    pager.hidden=true
    coastCursor=null
    if(extra){
      byId('map-about').textContent=extra.about
      page(extra)
      return
    }
    const ref=c.plan!.reference!
    const rate=(60*ref.holds.length/total).toFixed(1)
    const who=ref===player?'You made ':'The reference rider makes '
    const detailText=ref===player?' Gold dots show beat boosts and mint dots show Flow. Rings mark unused presses.':''
    const about=choice==='evidence'?'Choose a time to inspect the local clock. Numbers show evidence strength, not probabilities. ∥ shares the estimated bar duration. Alternate rates never grade boosts. Rests separate independent estimates.':choice==='timing'?'Blue ticks show beats. Mint ticks show note attacks used during Flow. The thin line traces beat influence. The table also shows disagreements between the acoustic and neural clocks.':
      choice==='flights'?'Your releases at the gold crests. Negative times are early. Flight points include takeoff, airtime and the return bonus. Ordinary landing, speed and boost points are counted separately.':
      choice==='boosts'?'Perfect, Great and Good grant the same kick with different points. Flow works whenever charged and has no timing error. A negative offset means early.':
      choice==='world'?world.name+' · '+journey(world).featured.name+' · '+journey(world).featured.sky+'. Purple traces the melody-shaped skyline. Teal marks offshore islands, amber marks near islands and gold bands mark waterfalls carved from the music. The table shows each section’s palette blend, height multiplier and target spacing. Dashed lines mark staged arrivals. Course pace includes the current.':
      choice==='board'?(who+rate+' dive presses per minute. Offsets measure board passage over each moving crest, including in the air. Landing position is measured along the descending face. Only scored contacts are shown.'+detailText):
      choice==='limits'?'Wave limits keep neighboring hills rideable. Pace is in metres per second. Width, height and slope corrections are in metres.':
      'Offsets measure the time from the detected event to its nearest crest. Aligned is within 70 ms. A dashed link shows a larger offset. The first and final columns reveal changes made during safety checks.'
    const describe=choice==='meter'&&c.phrases.some(p=>p.harmonicConfidence)?
      ' Mint brackets mark phrases supported by a change in harmony. Percentages are model scores.':''
    byId('map-about').textContent=about+describe
    byId('map-table').innerHTML=(choice==='world'?coastStrip(c,routeFor(c,course)):'')+table(c,course,links,choice,player)
    coastCursor=document.getElementById('coast-now')
    coastCursor?.setAttribute('transform','translate('+(t*1000/total)+' 0)')
  }
  if(player){
    const choices=Array.from(document.querySelectorAll<HTMLButtonElement>('[data-trace]'))
    const compare=(personal:boolean)=>{
      const trace=personal?player:reference
      c.plan!.reference=trace
      plot.boostMarks=personal?player.boosts:[]
      for(const option of choices)option.setAttribute('aria-pressed',String((option.dataset.trace==='player')===personal))
      byId('run-summary').textContent=reviewStats(trace,total)
      if(!det.hidden)rows(detail)
      redraw();display()
    }
    for(const option of choices)option.onclick=()=>compare(option.dataset.trace==='player')
    compare(true)
  }
  for(const tab of tabs)tab.onclick=()=>rows(tab.dataset.view!)
  byId('map-table').onclick=e=>{
    const jump=(e.target as Element).closest<HTMLElement>('[data-jump]')
    if(!jump)return
    seek(Number(jump.dataset.jump),true)
    byId('dialog').scrollTop=0
  }
  button('map-more').onclick=()=>{
    det.hidden=!det.hidden
    button('map-more').setAttribute('aria-expanded',String(!det.hidden))
    if(!det.hidden){rows(detail);det.scrollIntoView({block:'nearest'})}
  }
  const shortcuts=(e:KeyboardEvent)=>{
    if(e.metaKey||e.altKey||e.ctrlKey)return
    if(e.target===part)return
    if(e.code==='KeyD'){e.preventDefault();e.stopPropagation();hideDialog();return}
    if(e.code==='Space'&&!(e.target as Element).closest('button')){
      e.preventDefault()
      if(!e.repeat)play.click()
    }
    if(e.target!==range&&['ArrowRight','ArrowLeft'].includes(e.code)){
      e.preventDefault()
      const i=indexAt(steps,t+.007)
      const next=e.code==='ArrowRight'?Math.min(i+1,steps.length-1):steps[i]<t-.065?i:i-1
      seek(steps[next]??0)
    }
  }
  const visibility=()=>{if(document.hidden){again=false;stop(true)}}
  const resize=new ResizeObserver(()=>{redraw();display()})
  resize.observe(plotWrap)
  document.addEventListener('keydown',shortcuts)
  document.addEventListener('visibilitychange',visibility)
  byId('dialog').addEventListener('dismiss',()=>{
    disposed=true;stop();resize.disconnect()
    document.removeEventListener('keydown',shortcuts)
    document.removeEventListener('visibilitychange',visibility)
  },{once:true})
  redraw();display()
}
