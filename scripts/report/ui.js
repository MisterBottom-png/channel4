const $=id=>document.getElementById(id)
const all=q=>[...document.querySelectorAll(q)]
const words=k=>k.replace(/-/g,' ').replace(/(^| )\w/g,c=>c.toUpperCase())
const num=(n,d=1)=>Number.isFinite(n)?n.toFixed(d):'—'
const pct=(n,d=1)=>Number.isFinite(n)?(n*100).toFixed(d)+'%':'—'
const f=x=>pct(x?.f1)
const sign=n=>Number.isFinite(n)?(n>0?'+':'')+n.toFixed(2):'—'
const clock=t=>{const ms=Math.round(t*1000);return Math.floor(ms/60000)+':'+(ms%60000/1000).toFixed(3).padStart(6,'0')}
const pair=(n,d)=>n+' / '+d
const ratio=x=>pair(x.tp,x.reference)
const escape=s=>String(s??'—').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
function table(el,labels,rows,active=-1){
  const td=(a,tag='td')=>a.map(v=>'<'+tag+'>'+escape(v)+'</'+tag+'>').join('')
  const root=$(el)
  root.tabIndex=0
  root.setAttribute('aria-label',labels.join(', '))
  root.innerHTML='<table><thead><tr>'+td(labels,'th')+'</tr></thead><tbody>'+
    rows.map((r,i)=>'<tr'+(i===active?' class="active"':'')+'>'+td(r)+'</tr>').join('')+'</tbody></table>'
}
function options(el,items){$(el).innerHTML=items.map(([a,b])=>'<option value="'+escape(a)+'">'+escape(b)+'</option>').join('')}
function stats(el,data){$(el).innerHTML=data.map(([n,v,c])=>'<div class="stat"><span class="over">'+escape(n)+'</span><b>'+escape(v)+'</b><small>'+escape(c)+'</small></div>').join('')}
const names={apex:'Reference',early:'Dive early',late:'Dive late',boost:'Boost on beat',clock:'By wave phase',alternate:'Skip a wave',relaxed:'Relaxed',random:'Random',held:'Always hold',idle:'Hands off'}
const tracks=D.systems.game.gameplay.perSong.map(x=>x.key)
const title=k=>({'iron-tide':'Iron Tide','neon-current':'Neon Current','paper-skies':'Paper Skies','void-signal':'Void Signal','wild-horizon':'Wild Horizon'}[k]||words(k))
let version='game',rider='apex',song='canopy',scope='timing',scale='all',range=null
function tabs(next){
  scope=next
  all('[data-go]').forEach(e=>e.setAttribute('aria-pressed',String(e.dataset.go===next)))
  all('article').forEach(e=>e.hidden=e.id!==next)
  if(next==='timing')draw()
  if(next==='personal')reviewView.draw()
}
const previous='previous'
const label=()=>version==='game'?'Hybrid':'Quick scan'
const selected=()=>D.systems[version].gameplay
const comparison=()=>D.systems.previous.gameplay
const pass=(system)=>D.traces[system][song]
function points(system){
  const tr=pass(system)
  return tr.runs[rider].map((x,i)=>({x,t:tr.goals[i],error:1000*(x-tr.goals[i]),n:i+1}))
}
function nearest(rows,t){return rows.reduce((a,b)=>Math.abs(b.x-t)<Math.abs(a.x-t)?b:a)}
function resizePick(){
  $('pick').max=String(Math.max(0,points(version).length-1))
  $('pick').value=String(Math.floor(+$('pick').max*.5))
}
function summary(){
  const last=comparison().results[rider],now=selected().results[rider],a=last.clock,b=now.clock
  stats('riding',[
    ['Dive presses / min',num(now.rate),'Previously '+num(last.rate)],
    ['Median error',sign(b.median)+' ms','Previously '+sign(a.median)+' ms'],
    ['Within 70 ms',pair(b.onTime,now.targets),'Previously '+pair(a.onTime,last.targets)],
    ['Near-crest contacts',pair(now.contacts.top,now.contacts.count),'Previously '+pair(last.contacts.top,last.contacts.count)]
  ])
  const entries=Object.entries(selected().results)
  table('allriders',['Strategy','Dives/min','Held','Clean','Missed','Near crest','95th % |error|','On time'],
    entries.map(([name,r])=>[names[name],num(r.rate),pct(r.hold),r.smooth,r.miss,pair(r.contacts.top,r.contacts.count),num(r.clock.p95,2)+' ms',pair(r.clock.onTime,r.targets)]),entries.findIndex(([k])=>k===rider))
  all('.replace').forEach(el=>el.textContent=label())
  draw()
}
function draw(){
  if(scope!=='timing')return
  const chart=$('chart'),rect=chart.getBoundingClientRect()
  const w=Math.round(rect.width),h=Math.round(rect.height)
  if(w<70||h<70)return
  const ratio=Math.min(3,window.devicePixelRatio||1)
  chart.width=Math.round(w*ratio);chart.height=Math.round(h*ratio)
  const g=chart.getContext('2d')
  g.scale(ratio,ratio)
  const prior=points(previous),now=points(version),duration=pass(version).seconds
  const active=now[+$('pick').value]
  if(!active)return
  const old=nearest(prior,active.x)
  const xMin=w<510?44:63,xMax=w-19,yMin=17,yMax=h-33
  let min=-300,max=100,step=100
  if(scale==='close'){min=-10;max=10;step=5}
  else{
    const vals=prior.concat(now).map(v=>v.error)
    min=Math.min(min,Math.floor(Math.min(...vals)/100)*100)
    max=Math.max(max,Math.ceil(Math.max(...vals)/100)*100)
    step=Math.max(100,Math.ceil((max-min)/600)*100)
    min=Math.floor(min/step)*step
    max=Math.ceil(max/step)*step
  }
  const X=x=>xMin+x/duration*(xMax-xMin),Y=y=>yMax-(y-min)/(max-min)*(yMax-yMin)
  range={xMin,xMax,duration,now}
  function line(a,b,c,d,stroke='#26375a',size=1){
    g.beginPath();g.moveTo(a,b);g.lineTo(c,d);g.strokeStyle=stroke;g.lineWidth=size;g.stroke()
  }
  function dot(x,y,r,fill){g.fillStyle=fill;g.beginPath();g.arc(x,y,r,0,Math.PI*2);g.fill()}
  g.fillStyle='#153647'
  g.fillRect(xMin,Y(Math.min(70,max)),xMax-xMin,Y(Math.max(-70,min))-Y(Math.min(70,max)))
  g.textAlign='right';g.textBaseline='middle'
  g.font=(w<480?'11px':'13px')+' Outfit, sans-serif'
  for(let value=min;value<=max;value+=step){
    const y=Y(value)
    line(xMin,y,xMax,y,value===0?'#9ae0e3':'#34476d')
    g.fillStyle=value===0?'#95eee4':'#c3d0eb'
    g.fillText((value>0?'+':'')+value,xMin-8,y)
  }
  g.textAlign='center';g.fillStyle='#b9c9e6'
  const stride=[5,10,15,20,30,45,60].find(s=>s/duration*(xMax-xMin)>=(w<480?43:66))||60
  for(let t=0;t<=duration;t+=stride){
    const x=X(t)
    line(x,yMin,x,yMax,'#93b7d326')
    g.fillText(Math.floor(t/60)+':'+String(t%60).padStart(2,'0'),x,yMax+17)
  }
  function dots(rows,color){
    for(const d of rows){
      if(d.error<min||d.error>max)continue
      dot(X(d.x),Y(d.error),w<510?2.45:3.85,color)
    }
  }
  dots(prior,'#ffa584');dots(now,'#5ff1df')
  g.setLineDash([4,4]);line(X(active.x),yMin,X(active.x),yMax,'#ffcb74',1.5);g.setLineDash([])
  for(const [d,c] of [[old,'#ffa584'],[active,'#5ff1df']]){
    if(d.error<min||d.error>max)continue
    dot(X(d.x),Y(d.error),7,'#fff');dot(X(d.x),Y(d.error),5,'#0e1936');dot(X(d.x),Y(d.error),3.7,c)
  }
  const rows=[['Target '+active.n+' of '+pass(version).goals.length,clock(active.t),''],['Board passage',clock(active.x),''],[label()+' error',sign(active.error)+' ms','t'],['Previous at '+clock(old.x),sign(old.error)+' ms','o']]
  $('inspect').innerHTML=rows.map(([t,v,c])=>'<div><span>'+escape(t)+'</span><b class="'+c+'">'+escape(v)+'</b></div>').join('')
}
function movePointer(e){
  if(!range)return
  const x=e.clientX-$('chart').getBoundingClientRect().left
  const {xMin,xMax,duration,now}=range
  const chosen=nearest(now,(x-xMin)/(xMax-xMin)*duration)
  $('pick').value=String(chosen.n-1);draw()
}
const tests=[['jazz','1917 · Livery Stable Blues'],['blues','1925 · St. Louis Blues'],['piano','Bach · Solo piano'],['stages','Beat tracking · Model to game'],['continuity','Beat tracking · Continuity'],['fugue','Bach · Musical events'],['quartet','Classical · Quartets'],['schubert','Schubert · Free timing'],['signals','Lab · Changes of pulse']]
const versionNames={previous:'Previous release',current:'Hybrid',hybrid:'Hybrid',quick:'Quick scan',withheldHybrid:'Hybrid · withheld fold',small0:'Beat This! · small',final0:'Beat This! · full',fold4:'Beat This! · fold 4',fold7:'Beat This! · fold 7',initial:'First hybrid',trial:'Subdivision trial',final:'Shipping hybrid',subdivision:'Subdivision trial',release:'Shipping hybrid',allin1:'All-In-One',barpointer:'Bar-pointer adaptation'}
tests.push(['sonata','Mozart · Sonata form'],['odd','Odd meters · Given the bars'],['piecewise','Pulse · Changes in note density'])
const named=k=>versionNames[k]||words(k)
options('reference',tests.filter(([key])=>D[key]))
function showRecord(){
  const k=$('reference').value,v=D[k]
  const set=(...copy)=>['recordTitle','recordIntro','refLeft','clockNote','refRight','written','expandRecord'].forEach((id,i)=>{$(id).textContent=copy[i]})
  $('recordDetails').hidden=false
  if(k==='jazz'||k==='blues'){
    const s=v.scores,jazz=k==='jazz'
    const markers=jazz?'Musicians marked beat, meter and form.':'Beat times use the corrected public JAAH annotations. Four original part boundaries test the structure.'
    set(jazz?'Livery Stable Blues · 1917':'St. Louis Blues · 1925',markers+' The entire archival performance goes through the game.',
      'A different recording clock','A separate transfer can start at a different time and run at a slightly different speed. Matching harmonic features set this correction before beat scoring.',
      'Training overlap','The shipped model trained on the jazz collection. The withheld checkpoint excludes this song. It scored '+f(jazz?s.withheldHybrid.downbeats:s.withheldHybrid.correctedDownbeats)+' on bar starts. The larger model also uses a different number of parameters.',
      'Compare actual rider crossings')
    const rows=Object.entries(s)
    table('human',['Analysis','Beat F1','Downbeat F1','Meter','Form ±0.5 s','Form ±3 s'],rows.map(([name,x])=>[
      named(name),f(jazz?x.beats:x.correctedBeats),f(jazz?x.downbeats:x.correctedDownbeats),x.meter,f(x.sections),f(x.broad)]),rows.findIndex(([name])=>name==='current'))
    table('refExtra',['Ride','Crests','On beat','On bar','Changes crossed','Dives/min','Clean landings'],rows.filter(([,a])=>a.actualCrossingToForm).map(([name,x])=>[
      named(name),x.waves,pct(x.actualCrossingToBeat.precision),pct(x.actualCrossingToBar.precision),ratio(x.actualCrossingToForm),num(x.gesturesPerMinute),x.landingScore]),1)
  }else if(k==='piano'){
    const current=v.current.all,trial=D.subdivision
    set('Bach · The Well-Tempered Clavier','MusicNet aligns notes to the Open WTC performances. A musician checked the alignments. Pulses are derived from score positions. One prelude with simultaneous meters is included only for playability.',
      'Written and heard pulses','The shipping hybrid identified '+current.correct+' of '+current.count+' exact time signatures. '+current.grouping+' pieces had the expected pulse count per bar. The subdivision change improved timing and reduced signature accuracy on these development examples.',
      'A full measure','Two adjacent bar starts and every consecutive pulse between them must land within 70 ms. A short cycle can have the correct label and still lose half the written measure.',
      'Inspect the full-measure diagnostic')
    const rows=[['previous',v.previous.all],['initial',trial?.first],['current',current],...Object.entries(trial?.models||{})].filter(x=>x[1])
    table('human',['Analysis','Beat F1','Downbeat F1','Exact meter','On beat','On bar','Pulses / score'],rows.map(([key,x])=>[
      named(key),f(x.beats),f(x.downbeats),Number.isFinite(x.correct)?pair(x.correct,x.count):'—',pct(x.passBeat?.precision),pct(x.passBar?.precision),num(x.beats.detected/x.beats.reference,2)]),rows.findIndex(([key])=>key==='current'))
    if(D.measures)table('refExtra',['Analysis','Measures','Pulse grid','Bar edges','Both','Both + signature'],Object.entries(D.measures).map(([name,x])=>[named(name),x.complete,x.grid,x.edges,x.aligned,x.signature]))
    else $('recordDetails').hidden=true
  }else if(k==='stages'){
    const labels={piano:'Bach piano',reference:'Project · development',holdout:'Project · diagnostic',jazz:'1917 jazz',blues:'1925 blues'}
    const a=v.piano.gap
    set('Where the beat changes','The first two tests use identical small-model outputs. Only the rule for finding peaks changes. The live game runs the packed browser model and combines those peaks with an acoustic estimate.',
      'Following the faster notes','Against the Bach score pulses, the game made '+a.extraDetections.toLocaleString('en-US')+' more predictions and found '+Math.abs(a.matched)+' fewer correct matches than the peak detector. The largest loss came when the acoustic estimate led.',
      'A different tradeoff','On the five diagnostic tracks the full game found '+v.holdout.gap.matched+' additional correct beats. They informed the design. Both archival performances overlap with small-model training. Every F1 score uses the same 70 ms tolerance.',
      'Compare the three pulse choices on Bach')
    table('human',['Study','Tracks','Beat · model','Beat · peaks','Beat · game','Bar · model','Bar · peaks','Bar · game'],Object.entries(v).map(([name,{all:r}])=>[
      labels[name],r.count,...['beats','downbeats'].flatMap(m=>[f(r.official[m]),f(r.decoded[m]),f(r.live[m])])]),0)
    table('refExtra',['Chosen path','Tracks','Peak F1','Live F1','Better','Worse','Tied'],Object.entries(v.piano.byPath).map(([name,x])=>[
      ({spectral:'Acoustic',neural:'Neural',fusion:'Both'})[name],x.count,f(x.decoded.beats),f(x.live.beats),x.gain,x.loss,x.count-x.gain-x.loss]))
  }else if(k==='piecewise'){
    set('Following a pulse through faster notes',v.description,'How to read the comparison',v.note,'Selection',v.text+' '+v.verdict,
      'Check the predefined conditions')
    table('human',['Study','Tracks','Changes','Better','Worse','Live beat','Trial beat','Live bar','Trial bar','Live crest','Trial crest'],v.rows)
    table('refExtra',['Condition','Outcome'],v.decisions)
  }else if(k==='continuity'){
    set('Does the pulse stay in time?','A close beat can still follow the wrong interval. These tests require both phase and period within 17.5% of the reference interval. Here each piece has equal weight.',
      'Total and longest','Total counts all correct positions. Longest measures the longest continuous span as a share of the comparison. One restart can shorten it, especially in a long movement.',
      'Allowing another pulse','The alternate score accepts half or double tempo, or the offbeat. A large gain can indicate the wrong pulse level. The main timing results always use the original reference. The two sets marked ¹ use score quarter notes.',
      'Compare with the released neural checkpoints')
    const show=(keys)=>v.flatMap(({name,n,summary})=>Object.entries(summary).filter(([mode])=>keys.includes(mode)).map(([mode,x])=>[
      name+' · '+n,named(mode),pct(x.f1),pct(x.CMLt),pct(x.CMLc),pct(x.AMLt),pct(x.AMLc)]))
    const cols=['Study','Tracker','Mean F1','Total','Longest','Alt. total','Alt. longest']
    table('human',cols,show(['previous','game']))
    table('refExtra',cols,show(['small0','final0']))
  }else if(k==='odd'){
    set('Given the bar starts, can the rider meet them?',v.lead,
      'What the controls change',v.setup,'Reading the numbers',v.note,'Inspect the results by time signature')
    table('human',['Test','Finished','Crests','Dives/min','On bar','Changes','Coverage','Median ms','Worst ms'],v.rows,2)
    table('refExtra',['Meter','Measures','Grid only','On bar','Bar-aware','Mark changes','Changes caught','If marked'],v.per,v.per.findIndex(x=>x[0]==='7/8'))
  }else if(k==='sonata'){
    set('Where do the main sections begin?',v.intro,'Musical form',v.interpretation,'Rider timing',v.method+' Allegraud et al. (2019), DOI 10.5334/tismir.27. ODbL annotations.',
      'Check the main boundaries in each movement')
    table('human',['Scope','Version','Marks','Sections','Hits ±0.5 s','F1 ±0.5 s','Hits ±3 s','F1 ±3 s','Phrases','Cues','Planned','Crossed'],v.rows)
    table('refExtra',['Release','Marks','Sections','Hits ±0.5 s','Hits ±3 s','Phrases','Cues','Planned','Crossed'],v.pieces)
  }else if(k==='fugue'){
    const kinds={cadence:'Cadence',subject:'Returning theme'}
    const rows=Object.entries(v.versions)
    const end=v.versions.release||v.versions.trial
    const s=end.cadence.passage.subset
    set('Does the board catch a cadence?','Algomus musicologists marked cadences and the return of the primary subject in 18 Bach fugues. Independent MusicNet timings place those events on each recording. The same performances informed pulse development.',
      'What the counts mean','Each cell counts matches among the expert events. A cadence is a harmonic resolution. It need not trigger a leap. Cues use a 0.5 s window and the rider uses 0.15 s. Each prediction can match only once.',
      'Would it happen by chance?','On complete measures, the rider matched '+s.observed+' of '+s.reference+' cadences. Moving the markers by whole bars while keeping their beat position gave an average of '+num(s.mean)+' matches. The ranges below cover the middle 95% of 5,000 rotations.',
      'Compare observed crossings with shifted markers')
    table('human',['Event','System','Phrase starts','Sections','Cues','Rider','Lifts'],Object.entries(kinds).flatMap(([kind,name])=>rows.map(([key,x])=>[
      name,named(key),...['phrase','section','cue','passage','launch'].map(m=>ratio(x[kind][m].raw))])))
    table('refExtra',['Event','Test','Markers','Observed','Expected','95% range'],Object.entries(kinds).flatMap(([kind,name])=>Object.entries(end[kind]).map(([key,{subset:x}])=>[
      name,({typed:kind==='subject'?'Arrivals':'Releases',passage:'Rider'})[key]||words(key),x.reference,x.observed,num(x.mean),x.bounds.join('–')])))
  }else if(k==='schubert'){
    const rows=v.rows.filter(r=>r.name==='independent'),trial=rows.findIndex(x=>x.v==='game')
    set('Twenty Schubert piano movements','The test uses all '+v.targets.toLocaleString('en-US')+' aligned score quarter notes in the Musopen performances. Of these, '+v.direct.toLocaleString('en-US')+' correspond to a note attack. The most natural listening pulse may differ.',
      'When timing is uncertain','With zero confidence the game uses a neutral half-second grid. Grid F1 includes chance matches with this grid. The next column counts no detections in these cases. Rider timing measures the share of actual crossings within 70 ms of a score quarter.',
      'A second check','The experimental correction recovered '+v.recovered+' of '+v.initial+' neutral grids. '+v.outcome+' Across '+v.negatives+' noise and silence controls the trial introduced '+v.extra+' new pulses.',
      'Compare course safety and input effort')
    table('human',['Analysis','Neutral grid','Grid F1','Excluding neutral','Direct recall','Rider timing'],rows.map(r=>[
      r.system,pair(r.neutral,r.count),f(r.beat),f(r.reported),pct(r.direct.recall),pct(r.board.precision)]),trial)
    table('refExtra',['Ride','Dives/min','Error p95','Worst error','Clean contacts','Finished','Fallback'],rows.map(({system,player:r,adjustments:g,finished,cases})=>[
      system,num(r.rate),num(r.clock.p95,2)+' ms',num(r.clock.max,2)+' ms',pair(r.smooth,r.smooth+r.miss),pair(finished,cases),g.fallback]),trial)
  }else if(k==='quartet'){
    const rows=Object.entries(v)
    set('Sixteen string quartet movements','A separate transfer after choosing the pulse rule. Mozart, Haydn, Dvořák and Beethoven performances use the original Musopen clocks.',
      'An independent grid','The targets are score quarter notes at MusicNet timings. A quarter note can differ from a performer’s felt beat. There are no human downbeat or meter claims on this set.',
      'Where the rider crosses','“On grid” measures the share of actual crest crossings within 70 ms of a quarter note. The schedule error below measures the board against its own generated waves.',
      'Compare the controllers on these pieces')
    table('human',['Analysis','Quarter F1','Per-piece F1','Precision','Recall','Direct recall','On grid'],rows.map(([key,{scores:x}])=>[
      named(key),f(x.quarter),pct(x.macroF1),pct(x.quarter.precision),pct(x.quarter.recall),pct(x.direct.recall),pct(x.passage.precision)]),rows.length-1)
    table('refExtra',['Ride','Dives/min','Error p95','Worst error','Clean contacts','Finished','Fallback'],rows.map(([name,{play:r,safeguards:g}])=>[
      named(name),num(r.rate),num(r.clock.p95,2)+' ms',num(r.clock.max,2)+' ms',pair(r.smooth,r.smooth+r.miss),r.completed,g.fallback]))
  }else{
    const rows=Object.entries(v)
    set('Eighteen controlled timing signals','These synthetic WAV files isolate pickups, missing attacks, odd cycles, overlapping rhythms and tempo changes. They test the production pipeline without human annotations.',
      'Accuracy through a change','Tempo counts intervals within 4% of the expected rate. The change score covers the first two seconds after each discrete jump. Half-time and double-time estimates count as misses.',
      'A separate clock','Crest alignment compares the rider with the known pulse. Schedule error compares the rider with the generated crest time. Low schedule error can coexist with poor musical timing.',
      'Inspect all eighteen signals')
    table('human',['Analysis','Beat F1','Bar F1','Tempo','After change','Meter by time','On pulse','Dives/min'],rows.map(([key,{total:x,play}])=>[
      named(key),f(x.beats),f(x.bars),pct(x.tempoAccuracy),pct(x.nearTempo),pct(x.meterRatio),pct(x.precisionOnBeat),num(play.rate)]),rows.findIndex(([key])=>key==='hybrid'))
    table('refExtra',['Case','Target','Detected','Beat F1','Bar F1','Tempo','Meter coverage','Schedule p95'],v.hybrid.items.map(x=>[
      x.title,x.expected,x.observed,f(x.beats),f(x.bars),pct(x.tempoAccuracy),pct(x.meterRatio),num(x.schedule.p95,2)+' ms']))
  }
}
function deviceReport(){
  outputDetails(D.sync)
  $('pressCheck').hidden=!D.press
  if(D.press){
    const {overview,rule,correct,scores,riding,details}=D.press
    $('pressIntro').textContent=overview
    $('pressMethod').textContent=rule
    $('pressCold').textContent=correct
    table('pressDetail',['Set','ID','Press (s)','Gap ms','Hold ms','Lift (s)','Δ points','Δ perfect','Δ misses'],details)
    table('pressScore',['Press rule','Dives','Per min','Min gap (s)','Held','Points','Median','p10','Worse','Better'],scores,1)
    table('pressRide',['Press rule','Runs','Clean','Perfect','Misses','Contacts','Near crest','Lifts','±70 ms','Worst ms'],riding)
  }
  $('wholeCourse').hidden=!D.courses
  if(D.courses){
    const {summaryText,inputText,clockText,earlyText,trajectory,safeguards,decisions}=D.courses
    $('allCourseText').textContent=[summaryText,inputText].join(' ')
    $('allCourseEarly').textContent=[clockText,earlyText].join(' ')
    table('allCoursePlay',['Set','Files','Minutes','Old / min','New / min','Fewer dives','Clean landings','Crests ±70 ms','Worst ms','Runs'],trajectory,trajectory.length-1)
    table('allCourseGuards',['Set','Neutral grids','Adjusted waves','Retried','Fallback','Dropped lifts','Lost cues','Early near-top'],safeguards,safeguards.length-1)
    table('allCourseDecisions',['Event','Detected','Within 70 ms','70–320 ms','Farther','Lost on revision'],decisions)
  }
  $('contourCheck').hidden=!D.contour
  if(D.contour){
    const {types,baselines,classes,curves}=D.contour
    table('pitchScores',['Pitch classes','Frames','Match','Uniform','Rotation'],Object.entries(classes).map(([k,x])=>[
      types[k],x.frames,pct(x.accuracy),pct(x.chance),pct(x.control)]))
    table('curveScores',['Frames','Estimate','Coverage','If answered','Balanced recall','Per piece'],
      Object.entries(curves).flatMap(([k,g])=>Object.entries(g).map(([type,x])=>[
        types[k],baselines[type],pct(x.coverage),pct(x.answered),pct(x.balanced),pct(x.macro)])))
  }
  $('phaseCheck').hidden=!D.phase
  if(D.phase){
    table('phaseScores',['Signal','Files','Beat F1','Bar F1','Trial bar F1','Meter','Trial meter','Rider','Trial rider'],D.phase.rows,1)
    $('phaseDecision').textContent='Rider counts crossings within 150 ms of a known bar start. '+D.phase.outcome
    $('phaseRecordings').hidden=!D.phase.transfer?.length
    if(D.phase.transfer?.length)table('phasePerformance',['Set','Files','Bars changed','Courses changed','Bar F1','Trial bar F1','Rider','Trial rider','Runs'],D.phase.transfer)
  }
  $('outputCheck').hidden=!D.endpoint
  if(D.endpoint){
    table('fifo',['Browser','Version','Runs','Crests','Median','Absolute p95','Within 70 ms','Early'],D.endpoint.map(x=>
      [words(x.engine),x.name==='game'?'Hybrid':'Previous',pair(x.verified,x.trials),pair(x.observed.measured,x.scheduled),
      sign(x.observed.median)+' ms',num(x.observed.p95,2)+' ms',pair(x.observed.onTime,x.observed.measured),x.observed.early]))
  }
  if(!D.browsers||!D.decoders){$('devices').hidden=true;return}
  $('apiCheck').hidden=!D.clocks
  if(D.clocks){
    table('api',['Browser','Mode','Valid stamps','Clock gap','Stamp age','Base latency','Output latency'],
      D.clocks.trials.flatMap(r=>r.trials.map(t=>[words(r.engine),t.hint,pair(t.gap.valid,t.count),
        ...[t.gap,t.age,t.base,t.estimate].map(x=>num(x.median,2))])))
  }
  table('tested',['Browser','Test','Picture offset','Requests','Song path','Review','Errors','Rejected'],D.browsers.flatMap(x=>x.report.map(v=>[
    words(x.engine||'chromium')+' '+x.browser,v.kind,(v.syncMs??0)+' ms',v.requests,v.local.path,v.review?'Passed':'—',v.errors.length,v.rejected.length])))
  table('decoder',['Browser','MP3','Native offset','Game offset','Correlation'],D.decoders.flatMap(x=>Object.entries(x.tracks).map(([name,z])=>[
    words(x.engine),name,num(z.native.offset.ms,2)+' ms',num(z.game.offset.ms,2)+' ms',num(z.game.offset.correlation,5)])))
  $('storage').hidden=!D.offline
  if(D.offline){
    const yes=x=>x?'Yes':'No'
    table('pwa',['Browser','Files','Tracks','Damage detected','Reopened offline','Review','Upload cached','Removed','Off-site requests'],
      D.offline.map(x=>[words(x.engine),x.cached,x.tracks,yes(x.damagedRejected),yes(x.serverClosed&&x.completed),yes(x.review),yes(x.uploadCached),yes(x.removed),x.external.length]))
  }
}
function sensitivity(){
  const d=D.sensitivity
  $('interactions').hidden=$('presentation').hidden=!d
  if(!d)return
  const a=d.previous,b=d.game
  const both=(left,right,fmt)=>fmt(left)+' → '+fmt(right)
  $('replayNote').textContent='Across 21 songs the median interval between dive presses grew from '+num(a.interval.median,2)+' to '+num(b.interval.median,2)+' seconds. Gaps under 1.5 seconds fell from '+a.interval.below1500+' to '+b.interval.below1500+'.'
  options('perturbation',Object.entries(d.controls))
  const n=x=>Number.isInteger(x)?String(x):num(x,2)
  function show(){
    const selection=$('perturbation').value
    const previous=a.trials[selection],current=b.trials[selection]
    stats('inputStats',[
      ['Dives / min',num(current.rate),'Previously '+num(previous.rate)],
      ['Points retained',pct(current.ratio),'Previously '+pct(previous.ratio)],
      ['Clean landings',n(current.clean),'Previously '+n(previous.clean)],
      ['Misses',n(current.miss),'Previously '+n(previous.miss)]])
    const rows=Object.entries(d.controls)
    table('inputs',['Test','Dives/min','Points retained','Clean','Missed','Near crest'],rows.map(([name,title])=>{
      const field=(k,format=n)=>both(a.trials[name][k],b.trials[name][k],format)
      return [title,field('rate',n=>num(n)),field('ratio',n=>pct(n)),field('clean'),field('miss'),field('tip')]
    }),rows.findIndex(([k])=>k===selection))
  }
  $('perturbation').value='delay150'
  $('perturbation').onchange=show
  show()
  table('display',['Frame rate and queue','Median (ms)','Absolute p95 (ms)','Crests ±70 ms','Lifts ±70 ms'],Object.entries(d.modes).map(([name,title])=>{
    const row=fn=>both(a.frames[name],b.frames[name],fn)
    return [title,row(x=>sign(x.first.median)),row(x=>num(x.first.p95,2)),row(x=>pair(x.first.onTime,x.targets)),row(x=>pair(x.lifts.onTime,x.arrivals))]
  }))
}
$('reference').onchange=showRecord
showRecord()
deviceReport()
sensitivity()
function music(){
  const genreRow=(name,meta)=>{
    const a=meta.model,b=meta.original
    return [name,meta.count,f(a.beat),f(b.beat),f(a.bar),f(b.bar),pair(a.meter.correct,a.meter.total)]
  }
  table('genre',['Genre','Clips','Beat F1','Published','Downbeat F1','Published','Grouping'],[
    genreRow('All genres',D.activation.all),...Object.entries(D.activation.byGenre).map(([k,v])=>genreRow(k==='hiphop'?'Hip-hop':words(k),v))
  ],0)
  const grouped=D.activation.grouping
  $('groupCheck').hidden=!grouped
  if(grouped){
    $('groupsNote').textContent=grouped.imbalanced
    table('clipGroups',['Method','Correct','Accuracy','Balanced','2 pulses','3 pulses','4 pulses','5 pulses'],grouped.clipRows,3)
    table('wholeGroups',['Pulses','Measures','Grid','Bar edges','Both','Both %','Published %'],grouped.measures,4)
    $('groupsChange').textContent=grouped.transition+' The full game also uses acoustic and harmonic features.'
  }
  const second=D.activation.second,extra=D.activation.real
  $('labelCheck').hidden=!second
  if(second){
    $('meterWhy').textContent=second.why
    table('meterMatch',['Output','Matches','Balanced','3','4','5','7','Allow 6 and 2'],second.rows,4)
    $('meterOdd').textContent=second.note
    table('meterSplit',['Human references','Clips','Matches count','Matches class','Beat F1','Downbeat F1'],second.split)
    $('meterScope').textContent=second.details
  }
  $('fmaCheck').hidden=!extra
  if(extra){
    $('fmaHelp').textContent=extra.help
    table('fmaRecord',['ID','Artist','Genre','Class','Previous','Live','Old group','Live group','Time'],extra.out)
    $('fmaNote').textContent=extra.message
    $('fmaContext').textContent=extra.concern
    table('fmaResults',['System','Numerator','Balanced','Relaxed','Time','Group','Relaxed group'],extra.summary,1)
    $('fmaLimit').textContent=extra.limit
    table('fmaRide',['System','Finished','Dives/min','Clean','Missed','Within 70 ms','Median ms','Limited','Retried','Fallback'],extra.ride,1)
    $('fmaExternal').hidden=!extra.calls
    if(extra.calls){
      $('fmaCompare').textContent=extra.info
      table('fmaGroups',['ID','Class','Previous','Small','Full','All-In-One','Bar pointer','Live'],extra.calls)
    }
  }
  const modes=[['combined','Novelty + repetition'],['temporal','Temporal network']]
  table('form',['Sample','Method','Candidates','Reference','Precision','Recall','F1 ±0.5 s','F1 ±3 s'],[
    ...Object.entries(D.detector).flatMap(([k,x])=>modes.map(([c,n])=>{
      const [a,b]=x.perSong[c]
      return [k==='test'?'McGill Billboard':'Jazz (JAAH)',n,a.detected,a.reference,pct(a.precision),pct(a.recall),f(a),f(b)]
    }))
  ])
  const set=$('set').value
  const rows=[['original','Previous'],['small0','Beat This! · small'],['final0','Beat This! · full'],['allin1','All-In-One'],['barpointer','Bar-pointer adaptation'],['current','Sundrift hybrid']]
  table('models',['Approach','Beat F1','Downbeat F1','Grouping','Form ±0.5 s','Form ±3 s'],rows.map(([k,n])=>{
    const v=D.comparisons[k+'-'+set]
    return [n,f(v.beats),f(v.downbeats),pair(v.matchedCycle,v.count),f(v.sections),f(v.loose)]
  }),rows.length-1)
  const old=D.systems.previous.songs.filter(x=>x.group===set)
  const fresh=D.systems.game.songs.filter(x=>x.group===set)
  const change=(x,y)=>f(x)+' → '+f(y)
  table('songs',['Track','Reference','Estimated','Beat F1','Downbeat F1','Form ±0.5 s','Events crossed'],fresh.map(x=>{
    const a=old.find(y=>y.key===x.key)
    return [title(x.key)+' · '+x.genre,x.meter,x.observed,change(a.beats,x.beats),change(a.downbeats,x.downbeats),change(a.sections,x.sections),ratio(a.passage)+' → '+ratio(x.passage)]
  }))
  const a=D.systems.previous.groups[set],b=D.systems.game.groups[set]
  $('events').textContent='On these recordings, event detection by type changed from '+f(a.type)+' to '+f(b.type)+' F1. The reference rider crossed '+b.passage.tp+' of '+b.passage.reference+' labelled events in time, compared with '+a.passage.tp+' before. These sets were examined during development. Their scores are diagnostic.'
}
function safety(){
  const s=selected(),t=D.stress,g=s.safeguards
  stats('checks',[
    ['Waves adjusted',pair(g.guardedWaves,s.crests),'Dimension limits on first pass'],
    ['Smoothing retries',g.retried,'Across '+s.count+' recordings'],
    ['Fallback courses',g.fallback,'After safety checks'],
    ['Launches dropped',g.suppressed,'During generation']
  ])
  const row=(name,total,passed,x)=>[name,total,passed,x.smoothing[1],x.smoothing[2],x.fallback,x.suppressed]
  const standard=(name,d)=>row(name,d.count,d.count-d.safeguards.retried,d.safeguards)
  table('safety',['Run','Courses','First-pass safe','Smooth once','Smooth twice','Fallback','Dropped lifts'],[
    standard('Previous',comparison()),standard(label(),s),row('Synthetic stress',t.total,t.attempts[0],t)
  ],1)
  const count=g.guards
  $('adjust').textContent='Across all 21 songs the generator applied '+count.width+' width limits, '+count.pace+' pace limits, '+count.heightChange+' height-change limits and '+count.slope+' slope limits. One wave can need several. In the separate stress test '+t.guardedCharts.toLocaleString('en')+' synthetic courses used a dimension limit, with '+t.failed.length+' failed courses.'
  const metrics=['lift','section','arrival','release','phrase','bar']
  $('distances').innerHTML=metrics.map(k=>{
    const x=s.byType[k]
    const parts=[x.aligned,x.shifted,x.unpaired].map((n,i)=>'<i style="width:'+n*100/x.total+'%;background:'+['#5ff1df','#ffbe61','#788dc5'][i]+'"></i>')
    const cn=words(k==='lift'?'launch':k)
    return '<div class="distance" title="'+cn+' · '+x.aligned+' aligned, '+x.shifted+' shifted, '+x.unpaired+' farther away"><b>'+cn+'</b><div class="track">'+parts.join('')+'</div><span>'+pair(x.aligned,x.total)+'</span></div>'
  }).join('')
  const kind=$('kind').value
  const x=D.missing[version].filter(v=>kind==='all'||kind==='major'&&!['bar','phrase'].includes(v[1])||v[1]===kind)
  table('decisions',['Track','Event','At','Crest offset','Cause'],x.length?x.map(([key,k,t,d,r])=>[title(key),words(k),clock(t),sign(d*1000)+' ms',r?'Safety retry':'Spacing or stronger cue']):[['No unpaired cues','—','—','—','—']])
  $('decisions').scrollTop=0
  table('launches',['Flight input','Flights','Near crest','Uphill','Mid-face'],Object.entries(D.launches).map(([k,x])=>[
    D.launchNames[k],x.count,...['top','uphill','middle'].map(s=>x.previous[s]+' → '+x.current[s])]))
}
function update(){resizePick();summary();safety()}
options('track',tracks.map(k=>[k,title(k)]))
options('rider',Object.entries(names))
$('track').value=song
$('chromium').textContent=D.systems.game.browser
all('[data-go]').forEach(x=>x.addEventListener('click',()=>tabs(x.dataset.go)))
all('.system').forEach(x=>x.addEventListener('change',()=>{
  version=x.value;all('.system').forEach(y=>y.value=version);update()
}))
$('rider').onchange=e=>{rider=e.target.value;resizePick();summary()}
$('track').onchange=e=>{song=e.target.value;resizePick();draw()}
$('scale').onchange=e=>{scale=e.target.value;draw()}
$('pick').oninput=draw
$('back').onclick=()=>{$('pick').stepDown();draw()}
$('next').onclick=()=>{$('pick').stepUp();draw()}
$('set').onchange=music
$('kind').onchange=safety
$('chart').onpointerdown=e=>{movePointer(e);e.target.setPointerCapture(e.pointerId)}
$('chart').onpointermove=e=>{if(e.buttons===1)movePointer(e)}
window.addEventListener('resize',draw)
update();music()
document.fonts.ready.then(draw)
