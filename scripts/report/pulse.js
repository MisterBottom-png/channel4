function pulseView({windows,groups,steps,tracks,transfers}){
  const describe=()=>{
    const free=$('pulse-state').value==='free',tempo=$('pulse-bpm'),bpm=Number(tempo.value)
    const display=$('pulse-bands')
    const {perfect,great,good}=windows[bpm]
    const ms=fraction=>'±'+Math.round(60000/bpm*fraction)+' ms'
    tempo.disabled=free
    $('pulse-rate').textContent=free?'Follow the notes':bpm+' BPM'
    display.classList.toggle('free',free)
    all('#pulse-bands i').forEach((band,i)=>band.style.width=200*[good,great,perfect][i]+'%')
    $('pulse-axis').hidden=free
    $('pulse-values').hidden=free
    if(!free)stats('pulse-values',[
      ['Perfect',ms(perfect),'+36 bonus points'],['Great',ms(great),'+18 bonus points'],
      ['Good',ms(good),'Full boost'],['Inside',pct(good*2,0),'of one beat']])
    $('pulse-copy').textContent=free?
      'Use the entire mint band. With no reliable pulse, the bolt charges over one swell. A charged tap works at any time and adds 18 bonus points.':
      'Aim at the center for Perfect. The three grades give the same push. Only the bonus changes. A miss leaves your charge intact.'
  }
  $('pulse-state').onchange=describe
  $('pulse-bpm').oninput=describe
  describe()
  const prior=steps[0],final=steps.at(-1)
  table('pulse-accuracy',['Recordings','Beats before','Beats after','Downbeats before','Downbeats after'],
    [['development','Development'],['diagnostic','Diagnostics'],['piano','Piano']].map(([key,title])=>[
      title+' · '+final[key].songs,...['beat','bar'].flatMap(field=>[prior,final].map(t=>pct(t[key][field].f1,2)))
    ]))
  const previous=groups.project.before.riderBeat,current=groups.project.after.riderBeat
  $('pulse-crossings').textContent='On the labelled songs the rider crossed '+pair(previous.tp,previous.detected)+
    ' crests within 70 ms of an annotated beat before the change and '+pair(current.tp,current.detected)+
    ' afterward. A wave can now follow a note or phrase when the beat is uncertain.'
  const set=$('pulse-set')
  for(const item of Array.from(set.options))if(!transfers[item.value])item.remove()
  if(set.options.length<2)set.closest('label').hidden=true
  const rides=Object.keys(transfers).reduce((n,k)=>n+groups[k].after.songs,0)
  $('pulse-styles').textContent=rides+' courses with ten simulated riding styles each.'
  const compare=()=>{
    const k=$('pulse-set').value,{before,after}=groups[k]
    const {better,same,worse}=transfers[k]
    const ref=k==='project'?'Independent references cover 11 songs. We also checked ten unlabelled courses.':
      k==='bach'?'Note and score annotations give 38 beat and bar references. The extra recording has two simultaneous meters and only a ride check.':
      k==='quartets'||k==='schubert'?'These timings interpolate quarter notes between aligned notes in the score. A listener may choose a different pulse. No bar labels are available.':
      'The original transfer calibration maps the independent jazz labels to this archival recording.'
    $('pulse-reference').textContent=ref
    const row=(name,get)=>[name,get(before),get(after)]
    const rows=[
      row('Beat F1',g=>pct(g.beat.f1,3)),
      row('Matched beats',g=>ratio(g.beat)),
      row('Extra beats',g=>g.beat.detected-g.beat.tp),
      ...(after.downbeat?[row('Downbeat F1',g=>pct(g.downbeat.f1,3))]:[]),
      row('Crests within 70 ms of a beat',g=>pair(g.riderBeat.tp,g.riderBeat.detected)),
      row('Largest course error',g=>num(g.maxErrorMs,2)+' ms'),
      row('Dives per minute',g=>num(g.pressesPerMin,2)),
      row('Waves limited for safety',g=>g.attempts.guardedWaves),
      row('Courses retried',g=>g.attempts.retried),
      row('Fallback courses',g=>g.attempts.fallback),
      row('Completed rides',g=>pair(g.controllers,g.songs*10))
    ]
    table('pulse-transfer',['Measure','2.0','2.1'],rows)
    const changes=after.scored===1?(better?'Beat F1 improved.':worse?'Beat F1 fell.':'Beat F1 was unchanged.'):
      'Beat F1 rose on '+better+' recordings, held on '+same+' and fell on '+worse+'.'
    $('pulse-changes').textContent=changes+
      ' The music rows use the labelled intervals. Course error compares the reference rider with scheduled crests across all '+after.songs+(after.songs===1?' ride.':' rides.')
  }
  $('pulse-set').onchange=compare
  compare()
  table('pulse-courses',['Song','Flow','Blend','Clean landings','Worst offset','Dives / min'],
    Object.entries(tracks).map(([k,v])=>[title(k),num(v.free)+' s',num(v.transition)+' s',
      pair(v.landings,v.landings+v.misses),num(v.maxErrorMs,2)+' ms',num(v.presses*60/v.seconds)]))
}
pulseView(D.pulse)
