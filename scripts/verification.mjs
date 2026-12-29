/** Regenerate the human-readable audit from measured outputs. Run in game/.
 * Input comes from a completed, offline gameplay benchmark. Never load any
 * of these reports while generating a chart or choosing its parameters. */
import { readFileSync as file,writeFileSync,existsSync,mkdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { resolve } from 'node:path'
import { strict as assert } from 'node:assert'
import { playability,sum } from './statistics.mjs'
import { summary } from './score.mjs'

const read=k=>JSON.parse(file('reports/'+k+'.json','utf8'))
const optional=k=>existsSync('reports/'+k+'.json')?read(k):null
const round=(v,n=1)=>Number.isFinite(v)?v.toFixed(n):'—'
const pct=(v,n=1)=>Number.isFinite(v)?round(v*100,n)+'%':'—'
const f=x=>pct(x?.f1)
const ratio=x=>x.tp+'/'+x.reference
const fraction=(a,b)=>a+'/'+b
const delta=v=>(v>0?'+':'')+round(v,2)
const link=(text,url)=>'['+text+']('+url+')'
const table=(fields,rows)=>[fields,fields.map(()=>'---'),...rows]
  .map(v=>'| '+v.map(s=>String(s??'—').replaceAll('|','\\|')).join(' | ')+' |').join('\n')
const sumGuards=g=>sum(Object.values(g.guards))
const stations=['beats','downbeats','sections','sectionLoose','type','crest','passage','lift','clock']
const label={previous:'Previous release',quick:'Quick scan',game:'Hybrid'}
function bySong(result){
  return result.labelled.map(({key,ref,group,metrics:m})=>({
    key,group,genre:ref.genre,meter:ref.meter,observed:result.data.tracks[key].meter,
    meterFraction:m.seconds/m.pulseEnd,...Object.fromEntries(stations.map(v=>[v,summary(m[v])]))
  }))
}
function snapshot(input){
  const tracks=input.data.tracks
  const diagnostic=Object.fromEntries(input.labelled.filter(x=>x.group==='holdout').map(({key})=>[key,tracks[key]]))
  return {browser:input.data.browser,groups:input.groups,overall:input.overall,songs:bySong(input),
    gameplay:playability(tracks),diagnostic:playability(diagnostic)}
}
function check(before,after){
  assert.deepEqual(Object.keys(before.data.tracks),Object.keys(after.data.tracks))
  for(const [k,track] of Object.entries(before.data.tracks)){
    const row=after.data.tracks[k]
    assert.equal(track.audioSha256,row.audioSha256,'Different transfer for '+k)
    assert.equal(track.duration,row.duration,'Different decoded duration for '+k)
  }
  assert.deepEqual(before.labelled.map(x=>x.ref),after.labelled.map(x=>x.ref))
}
export function writeReport(saved=optional('sync/game')||read('game')){
  assert.equal(saved.data.baseline,false,'For the main report use a full run')
  assert.equal(saved.data.quick,false,'For the main report use a full run')
  const runs={previous:read('previous'),quick:optional('sync/quick')||read('quick'),game:saved}
  check(runs.previous,saved)
  check(runs.quick,saved)
  const S=Object.fromEntries(Object.entries(runs).map(([k,z])=>[k,snapshot(z)]))
  const {previous,game}=S
  const initial=previous.gameplay,fresh=game.gameplay,a=initial.results.apex,b=fresh.results.apex
  const g=fresh.safeguards
  const data={units:{seconds:'s',clock:'ms',rate:'presses per minute',hold:'fraction of song'},
    systems:S,pipeline:saved.data.pipeline,referenceSets:{development:'reference',diagnostic:'holdout'}}
  const models=optional('models'),arch=optional('archival'),piano=optional('piano'),activation=optional('activations'),chroma=optional('chroma')
  const stress=optional('stress'),flights=optional('liftoff'),browser=optional('sync/browser')||optional('browser')
  const sections=[]
  const say=(...xs)=>sections.push(...xs)
  say('# Sundrift verification',
  'The default ride uses '+round(b.rate)+' dive presses per minute with the reference controller, down from '+round(a.rate)+'. Median crest spacing grew from '+round(initial.interval,2)+' to '+round(fresh.interval,2)+' seconds. Across '+fresh.count+' recordings the reference board crossed '+b.clock.onTime+' of '+b.targets+' scheduled moving crests within 70 ms. These are simulation results. Audio output latency and individual player timing are separate.',
  'The clearest improvements are the timing of the ride and the reduction in repeated inputs. Detecting formal sections in jazz and inferring a written meter from audio are still difficult. Results below keep those failures visible.',
  '## What was measured',
  '- The browser decodes the complete recording using the local file picker path at 48 kHz. The regular run performs fresh inference and then executes the production analysis worker, terrain generator, safety checks, moving surface and rider. Audio, labels and model comparisons stay separate. The game caches only model evidence for the six bundled tracks.',
  '- The previous release is rebuilt from the 19 hash-checked files in tests/baseline.json.gz. All runs use the same Playwright harness with networking disabled. Both versions use the same original audio bytes. Chromium '+game.browser+' ran the main test.',
  '- Every F1 below uses ordered, one-to-one matches. Maximize the number of matches, then minimize total absolute error. Pool counts within each named set. No test-time search for a favorable beat phase, half tempo or lag. Beat and downbeat tolerances are ±70 ms. Structural changes exclude the start and use ±0.5 s or ±3 s. Events match by type within ±0.25 s. Meter is scored by song and by time under the exact written signature.',
  '- The reference rider follows downhill faces and dives as vertical speed turns negative. Its decisions depend on the simulation, with no access to the labels. Press counts measure the workload of a reproducible scoring strategy. They are neither minimum input counts nor a human usability study. Boost is optional. Playback continues through every miss.',
  '## Independent checks')
  if(arch){
    const ar=arch.scores
    const names={previous:'Previous release',current:'Hybrid · shipped weights',withheldHybrid:'Hybrid · fold 4 withheld',fold4:'Beat This! · fold 4',small0:'Beat This! · small0',final0:'Beat This! · final0',barpointer:'Bar-pointer adaptation',allin1:'All-In-One'}
    say('### Archival jazz with human beat, downbeat, meter and form annotations',
      'The 1917 recording of “Livery Stable Blues” matches the performance in Jazz Audio-Aligned Harmony (JAAH). Musicians supplied and reviewed its form, beats and meter. A separately transferred recording requires correcting the recording speed and the time origin. The transform was fixed from audio features and synthetic impulses, without using beat labels. A second candidate, “Dippermouth Blues,” failed the transfer check and was excluded.',
      table(['System','Beat F1','Downbeat F1','Meter','Sections ±0.5 s','Sections ±3 s'],
        Object.entries(ar).map(([k,x])=>[names[k]||k,f(x.beats),f(x.downbeats),x.meter,f(x.sections),f(x.broad)])),
      'The deployed small0 network saw JAAH during training. The fold 4 checkpoint excludes this song. That ablation changes the inference evidence only. '+ratio(ar.current.sections)+' musician-marked boundaries matched within 0.5 s. A strong beat score does not establish an understanding of jazz form.',
      table(['Version','Presses/min','Scored / eligible','Crests','Pass on beat¹','Pass on bar¹','Form cues hit²','Meter by time','Fallback'],
        ['previous','current','withheldHybrid'].map(k=>{const x=ar[k];return [names[k],round(x.gesturesPerMinute),x.landingScore,x.waves,pct(x.actualCrossingToBeat.precision),pct(x.actualCrossingToBar.precision),ratio(x.actualCrossingToForm),pct(x.coverage),x.fallback?'Yes':'No']})),
      '¹ Precision of non-starting board crossings against annotated beats (±70 ms) and downbeats (±150 ms). ² Count of reference part changes actually crossed within ±150 ms. One archival performance cannot establish an average across jazz.',
      'The transfer clock is '+round(arch.calibration.offset,6)+' + '+round(arch.calibration.rate,9)+' × (label time − '+round(arch.centreSeconds,6)+') seconds. Median absolute residual on separate windows was '+arch.calibration.medianMs+' ms. Omitting the analysis-window centre gives '+f(arch.centreCheck.current.withoutCentre)+' beat F1. See '+link('the full sensitivity check','reports/archival.json')+' and '+link('impulse calibration','reports/frame-centre.json')+'.')
    data.jazz={recording:arch.recording,scores:ar}
  }
  const blues=optional('blues')
  if(blues){
    const ar=blues.scores
    const names={previous:'Previous release',current:'Hybrid · shipped weights',withheldHybrid:'Hybrid · fold 7 withheld',fold7:'Beat This! · fold 7',small0:'Beat This! · small0',final0:'Beat This! · final0',barpointer:'Bar-pointer adaptation',allin1:'All-In-One'}
    const g=blues.counts
    say('### Second transfer with a separate performance and a different held-out fold',
      'Bessie Smith and Louis Armstrong’s 1925 “St. Louis Blues” was added separately after the harmonic experiment. The same transfer check measured '+round(blues.calibration.agreement,3)+' chroma similarity and '+round(blues.calibration.medianMs)+' ms median absolute residual. The affine clock was fixed from features before timing predictions were inspected.',
      'The fourth and fifth parts have 63 and 49 beat entries in the original JAAH labels. The last of '+g.original+' positions is outside this transfer. The primary comparison uses the '+g.corrected+' corrected beats and '+g.correctedDownbeats+' downbeats supplied with the Beat This! annotations. The alternative uses all '+g.usable+' in-range original positions and counts bar starts from each part. Both use the same frame correction and the same tolerance.',
      table(['System','Corrected beat F1','Corrected bar F1','Original beat F1','Original bar F1','Meter','Sections ±0.5 s','Sections ±3 s'],
        Object.entries(ar).map(([k,x])=>[names[k]||k,f(x.correctedBeats),f(x.correctedDownbeats),f(x.beats),f(x.downbeats),x.meter,f(x.sections),f(x.broad)])),
      table(['Version','Presses/min','Clean contacts','Crests','Pass on beat','Pass on bar','Form cues hit','Clock p95','Completed','Retries','Fallback'],
        ['previous','current','withheldHybrid'].map(k=>{const x=ar[k]
          return [names[k],round(x.gesturesPerMinute),x.landingScore,x.waves,pct(x.actualCrossingToBeat.precision),pct(x.actualCrossingToBar.precision),ratio(x.actualCrossingToForm),round(x.motor.clock.p95,2)+' ms',fraction(x.completed,x.controllerCount),x.safeguards.retried,x.safeguards.fallback]})),
      'Both small0 and final0 have JAAH training overlap. Fold 7 excludes this performance. This comparison keeps any errors in its held-out predictions. A release using small0 and an ablation using the larger fold 7 network also differ in model size. Form uses four internal musician-marked part starts. '+link('Scoring protocol','scripts/research/ARCHIVAL.md')+' · '+link('Calibration and results','reports/blues.json')+'.')
    data.blues={recording:blues.recording,scores:ar,counts:g}
  }
  if(piano){
    const t=piano.totals
    const s=piano.systems
    say('### Independent classical piano performances',
      'All '+piano.transfers.length+' eligible Kimiko Ishizaka Open Well-Tempered Clavier I performances were processed in full. MusicNet provides musician-checked, automatically aligned notes. The score defines the pulse and meter. Derived positions include '+t.direct+' beats and '+t.directBars+' downbeats supported directly by note attacks. Other positions use local interpolation. Treat these as score-derived targets with alignment uncertainty. The dual-meter BWV 860 prelude contributes only to playability.',
      table(['Subset','Version','Beat F1','Downbeat F1','Direct beat recall','Direct bar recall','Signature','Time correct','Pulse grouping'],
        ['all','common','other','preludes','fugues'].flatMap(part=>Object.entries(s).map(([k,v])=>{
          const x=v[part]
          return [{all:'All',common:'4/4',other:'Other meters',preludes:'Preludes',fugues:'Fugues'}[part],label[k]||'Hybrid',f(x.beats),f(x.downbeats),pct(x.direct.recall),pct(x.directBars.recall),fraction(x.correct,x.count),pct(x.ratio),fraction(x.grouping,x.count)]
        }))),
      table(['Version','Input/min','Pass on beat','Pass on bar','Pass error p95','Clean contacts','Runs complete','Smoothing','Fallback'],
        Object.entries(s).map(([k,x])=>{const p=x.play,r=p.results.apex,g=p.safeguards
          return [label[k]||'Hybrid',round(r.rate),pct(x.all.passBeat.precision),pct(x.all.passBar.precision),round(r.clock.p95,2)+' ms',fraction(r.smooth,r.smooth+r.miss),fraction(sum(Object.values(p.results),z=>z.completed),Object.keys(p.results).length*p.count),p.count-g.smoothing[0],g.fallback]})),
      'Pass precision uses the derived pulse grid at ±70 ms and its downbeats at ±150 ms. A correctly scheduled crest may still correspond to a musically incorrect pulse. '+link('Inspect every piece and its recording hash','reports/piano.json')+'.')
    data.piano=Object.fromEntries(Object.entries(s).map(([k,x])=>[k,{all:x.all,play:x.play.results.apex,safeguards:x.play.safeguards}]))
  }
  const tactus=optional('tactus/trial')
  const comparisons=optional('tactus/models')
  const firstPulse=optional('tactus/initial')
  if(tactus&&firstPulse){
    const rows=[]
    for(const [name,set] of [['Previous release',firstPulse.systems.previous],['First hybrid',firstPulse.systems.current],['Subdivision trial',tactus.systems.current],['Shipping hybrid',piano?.systems.current],['Beat This! small0',comparisons?.models.small0],['Beat This! final0',comparisons?.models.final0]]){
      if(!set)continue
      const x=set.all
      rows.push([name,f(x.beats),f(x.downbeats),f(set.other.beats),f(set.other.downbeats),pct(x.direct?.recall??x.beatAnchorRecall),pct(x.directBars?.recall??x.barAnchorRecall),round(x.beats.detected/x.beats.reference,2)])
    }
    say('### What happens when the tracker follows subdivisions',
      'The first hybrid often followed more attacks than the score-defined pulse. The frozen trial tests whether a mutually consistent lower neural pulse can explain regular faster attacks as subdivisions. Piano data now inform development. The string quartets were kept out of this choice. The pretrained checkpoints use their standard postprocessor on the same decoded PCM.',
      table(['System on 38 pieces','Beat F1','Bar F1','Other meters · beat','Other meters · bar','Direct beat recall','Direct bar recall','Detected / expected'],rows),
      'Other meters covers all 15 works outside 4/4. The estimates have no octave correction or phase rotation. Matching a pulse interval does not prove a written time signature. '+link('Protocol','scripts/research/tactus/PROTOCOL.md')+' · '+link('Subdivision trial','reports/tactus/trial.json')+'.')
    data.subdivision={first:firstPulse.systems.current.all,trial:tactus.systems.current.all,models:comparisons?Object.fromEntries(Object.entries(comparisons.models).map(([k,v])=>[k,v.all])):null}
  }
  const stages=optional('tactus/stages')
  if(stages){
    const groups=stages.groups
    const piano=groups.piano
    const columns=group=>{
      const {all:a}=group
      return [...['beats','downbeats'].flatMap(metric=>[f(a.official[metric]),f(a.decoded[metric]),f(a.live[metric])]),group.gap.extraDetections,group.gap.matched]
    }
    say('### Where the piano beat discrepancy arises',
      'The first two columns for each metric use the same Beat This! small0 outputs, first with the authors’ peak detector and then with Sundrift’s peak detector. The game column runs the complete browser pipeline, including its half-precision weights, pulse selection, timing refinement and meter inference. Each row keeps the same target clock across all three columns.',
      table(['Recordings','Beats · official','Beats · decoded','Beats · live','Bars · official','Bars · decoded','Bars · live','Change in beat count','Change in hits'],
        [['Bach piano',groups.piano],['Project development',groups.reference],['Project diagnostic',groups.holdout],['1917 jazz',groups.jazz],['1925 blues',groups.blues]].map(([name,g])=>[name+' · '+g.all.count,...columns(g)])),
      'The changes compare the live game to the intermediate decoder. Over the Bach pulse windows the game produced '+piano.gap.extraDetections+' more predictions and '+Math.abs(piano.gap.matched)+' fewer correct matches. On the five project diagnostics, the same pipeline gained '+groups.holdout.gap.matched+' hits. The jazz and blues recordings overlap with the original training set. They use the full small0 checkpoint here.',
      table(['Pulse path on Bach','Pieces','Decoder F1','Live F1','Better','Worse','Unchanged','Decoded beats','Live beats'],
        Object.entries(piano.byPath).map(([name,r])=>[name,r.count,f(r.decoded.beats),f(r.live.beats),r.gain,r.loss,r.count-r.gain-r.loss,r.decoded.beats.detected,r.live.beats.detected])),
      'These groups reflect the decisions of the released code. A track in the neural group already passed a confidence test, so the scores across groups do not establish which path would have worked best for a new song. '+link('Stage results for each piece','reports/tactus/stages.json')+'.')
    data.stages=Object.fromEntries(Object.entries(groups).map(([k,v])=>[k,{all:v.all,gap:v.gap,byPath:v.byPath}]))
  }
  const piecewise=optional('tactus/local')
  if(piecewise){
    const names={reference:'Project development',holdout:'Project diagnostic',other:'Other game tracks',jazz:'1917 jazz',blues:'1925 blues',piano:'Bach piano',quartet:'Quartets¹',schubert:'Schubert¹'}
    const rows=[],safety=[]
    const changes=[]
    const runs=Object.entries(piecewise.groups)
    for(const [id,g] of runs){
      const {count,live:l,trial:t,improved,worse,changed}=g
      rows.push([names[id],count,changed.length,improved,worse,f(l.beat),f(t.beat),f(l.bar),f(t.bar),
        pct(l.ride?.precision),pct(t.ride?.precision)])
      safety.push([names[id],round(l.apex.rate,2),round(t.apex.rate,2),l.safeguards.retried,t.safeguards.retried,
        l.safeguards.fallback,t.safeguards.fallback,t.safeguards.suppressed,fraction(t.completed,t.trials)])
      for(const x of changed)changes.push([names[id],x.key,x.effects.join(', '),f(x.live.beat),f(x.trial.beat),
        f(x.live.bar),f(x.trial.bar),x.meter.map(s=>s||'unknown').join(' → '),x.presses.join(' → ')])
    }
    const p=piecewise.groups.piano,c=piecewise.complete
    const gates={pianoPieces:'More than one Bach improvement',timing:'Higher Bach beat and crest precision',noDownbeatLoss:'No loss on Bach bar starts',
      signature:'No loss on written signature',fullMeasure:'No loss on complete bars',safe:'All safety and preservation checks passed',transfer:'Higher pulse F1 and crossing precision in another group'}
    const decisions=Object.entries(piecewise.gates).map(([k,passed])=>[gates[k],passed?'Pass':'Fail'])
    const description='This trial lets a stable pulse continue across a sustained change in note density. It only acts if the existing test for a single subdivision fails. It uses the same model, board and audio as the release. All recordings had already been used in earlier experiments.'
    const text='Of '+sum(runs,([,g])=>g.count)+' tracks, '+changes.length+' changed. On the 38 scoreable Bach performances, complete measures with correct beat spacing and both bar lines went from '+c.live.aligned+' to '+c.trial.aligned+' out of '+c.live.complete+'. Exact signatures went from '+p.live.signature+' to '+p.trial.signature+' of 38.'
    const verdict=piecewise.eligible?'The trial met the predefined conditions for further testing. It still needs new recordings before a change to the live game.':'The trial missed at least one of the conditions set in advance. The release keeps its original rule.'
    const note='The first two timing columns are beat F1. The next pair is downbeat F1. Crest precision counts actual crossings within 70 ms of a reference pulse. ¹ These groups use score quarter notes. The changes column counts recordings with a changed grid, cue, wave or ride. Better and worse count changes in beat F1.'
    say('### Can the pulse survive a change in note density?',description,text,verdict,
      table(['Group','Tracks','Changes','Better','Worse','Live beat','Trial beat','Live bar','Trial bar','Live crest','Trial crest'],rows),note,
      table(['Group','Live dives/min','Trial dives/min','Live retries','Trial retries','Live fallback','Trial fallback','Trial lifts removed','Finished'],safety),
      table(['Selection rule','Outcome'],decisions))
    if(changes.length)say(table(['Group','Recording','Changes','Live beats','Trial beats','Live bars','Trial bars','Meter','Dives'],changes))
    if(piecewise.risks.length)say(table(['Recording','Reason to keep the released rule'],piecewise.risks.map(x=>[x.key,x.reason])))
    say(link('Frozen protocol','scripts/research/tactus/local/PROTOCOL.md')+' · '+link('All groups and conditions','reports/tactus/local.json')+'.')
    data.piecewise={description,text,verdict,note,rows,safety,decisions,changes}
  }
  const continuity=optional('tactus/continuity')
  if(continuity){
    const names={reference:'Project development',holdout:'Project diagnostic',jazz:'1917 jazz',blues:'1925 blues',piano:'Bach piano',quartet:'Quartets¹',schubert:'Schubert¹'}
    const versions={previous:'Previous release',game:'Hybrid',small0:'Beat This! small0',final0:'Beat This! final0'}
    const groups=Object.entries(continuity.groups).map(([id,{n,summary}])=>({name:names[id],n,summary}))
    const rows=groups.flatMap(({name,n,summary})=>Object.entries(summary).map(([mode,v])=>[
      name,versions[mode],pct(v.f1),pct(v.CMLt),pct(v.CMLc),pct(v.AMLt),pct(v.AMLc),fraction(v.halfOrOffbeat,n)]))
    say('### Can the pulse stay in time?',
      'A beat match at one instant gives no guarantee that the next interval is correct. The continuity metrics test both phase and period at the standard relative tolerance of 17.5%. Total counts all successful positions. Longest counts only the longest uninterrupted run, as a fraction of the comparison length. A single restart can cut that score sharply.',
      'The first pair uses the annotated pulse level (CML). The second permits half tempo, double tempo or an offbeat (AML). The final column counts recordings where this freedom adds at least 25 percentage points to the total. These alternative levels are diagnostic only. Every result in this table is a mean over pieces, including F1 at 70 ms. The main F1 tables pool matches instead.',
      table(['Set','System','Mean beat F1','CML total','CML longest','AML total','AML longest','Large changes'],rows),
      '¹ These two sets use quarter-note timing from aligned scores. A different plausible conducting level can make a poor fixed-reference score. The distribution of uninterrupted runs also depends on piece length. Neutral grids remain in the comparison. '+link('Per-recording continuity results','reports/tactus/continuity.json')+'.')
    data.continuity=groups
  }
  const quartet=optional('tactus/quartet')
  const fullMeasures=optional('tactus/full-bars')
  if(fullMeasures){
    const names={previous:'Previous release',initial:'First hybrid',subdivision:'Subdivision trial',release:'Shipping hybrid'}
    say('### Can the pulse grid and measure be right at the same time?',
      'A label like 4/4 can receive credit when the detector groups four eighth notes into a cycle half a measure long. In this additional, exploratory check, a complete measure has two adjacent annotated bar starts and all expected pulses between them. The estimates must match consecutively, allowing 70 ms per timestamp. The original metrics above are unchanged.',
      table(['System','Complete measures','All pulses','Adjacent bar starts','Both','Both and signature'],
        Object.entries(fullMeasures.systems).map(([k,{totals:x}])=>[names[k],x.complete,x.grid,x.edges,x.aligned,x.signature])),
      'I selected the slower pulse rule for its better beat alignment and fewer spurious pulses. Exact meter fell from 14 to 8 of 38 in the controlled subdivision comparison and direct bar recall fell. The number of fully aligned measures improved but remains low. '+link('Selection rationale','scripts/research/tactus/DECISION.md')+' · '+link('Per-piece results','reports/tactus/full-bars.json')+'.')
    data.measures=Object.fromEntries(Object.entries(fullMeasures.systems).map(([k,v])=>[k,v.totals]))
  }
  if(quartet){
    const systems=quartet.systems
    const labels={previous:'Previous release',initial:'First hybrid',trial:'Subdivision trial',final:'Shipping hybrid'}
    say('### New transfer to 16 public-domain string quartet movements',
      'All 16 Musopen movements identified in the MusicNet metadata were held apart until the subdivision decision was frozen. This is a separate, fixed quarter-note test with '+quartet.targets+' targets. '+quartet.direct+' coincide with a score attack and '+quartet.longInterpolation+' require interpolation beyond two adjacent units. The quarter note can differ from a performer’s tactus in compound or cut time. No exact meter, beat-tapping or downbeat claim follows from this set.',
      table(['System','Quarter F1','Macro F1','Precision','Recall','Direct recall','Predicted / grid','Crests on grid'],
        Object.entries(systems).map(([k,{scores:s}])=>[labels[k],f(s.quarter),pct(s.macroF1),pct(s.quarter.precision),pct(s.quarter.recall),pct(s.direct.recall),round(s.estimatedRatio,2),pct(s.passage.precision)])),
      table(['Composer','Movements',...Object.keys(systems).map(k=>labels[k])],
        Object.entries(systems.previous.composer).map(([name,s])=>[name,s.n,...Object.values(systems).map(v=>f(v.composer[name].quarter))])),
      table(['Version','Presses/min','Clock p95','Max error','Clean contacts','Runs complete','Adjusted waves','Smoothed','Fallback','Dropped lifts'],
        Object.entries(systems).map(([k,v])=>{const p=v.play,r=p.results.apex,g=p.safeguards
          return [labels[k],round(r.rate),round(r.clock.p95,2)+' ms',round(r.clock.max,2)+' ms',fraction(r.smooth,r.smooth+r.miss),fraction(sum(Object.values(p.results),z=>z.completed),Object.keys(p.results).length*p.count),fraction(g.guardedWaves,p.crests),p.count-g.smoothing[0],g.fallback,g.suppressed]})),
      'The quarter-grid metric is measured against independent score alignment. The clock columns measure actual board motion against the generated crest schedule. These measure different errors. '+link('All movement results, fingerprints and significant unpaired events','reports/tactus/quartet.json')+'.')
    data.quartet=Object.fromEntries(Object.entries(systems).map(([k,x])=>[k,{scores:x.scores,play:x.play.results.apex,safeguards:x.play.safeguards}]))
  }
  const pulseControl=optional('free/comparison')
  if(pulseControl){
    const {sets,controls,decision,transfers}=pulseControl
    const rows=Object.entries(sets).flatMap(([name,s])=>Object.entries(s.systems).map(([v,row])=>({
      name,group:name==='independent'?'New Schubert':'Motivating',v,system:v==='free'?'Recovery trial':label[v],
      ...row.total, ...row.safety
    })))
    const correct=Object.values(controls).filter(x=>x.game.pulse===0).length
    const neutral=Object.keys(controls).filter(k=>controls[k].game.pulse>0)
    const outcome=decision.eligible?'The trial met the numerical conditions for consideration.':
      'I kept the existing free timing policy. '+decision.refuse.join('. ')+'.'
    const cases=sets.independent.recovered
    const targets=sum(transfers,r=>r.count),direct=sum(transfers,r=>r.anchors)
    const after=sets.independent.systems.game
    assert.equal(after.total.count,transfers.length)
    assert.equal(after.total.beat.reference,targets)
    assert.equal(after.total.direct.reference,direct)
    say('### Can the pulse tracker recover when the first estimate is uncertain?',
      'A low-confidence recording remains playable on a neutral grid. That grid can pick up matches by chance. The first F1 column scores the playable grid, and the second excludes all predictions for a track with zero pulse confidence. This test asks if a neural proposal supported by local acoustic attacks can replace some neutral grids.',
      'The first four cases prompted the experiment. I froze the test before acquiring all '+transfers.length+' Musopen Schubert piano movements in MusicNet. Their '+targets+' quarter-note positions include '+direct+' that align with an annotated note attack. These evaluate score time and do not establish the perceived beat or the first beat of the bar.',
      table(['Set','System','Neutral grid','Grid F1','F1 excluding neutral','Direct recall','Board on grid','Presses/min','Clean contacts','Finished'],
        rows.map(x=>[x.group,x.system,fraction(x.neutral,x.count),f(x.beat),f(x.reported),pct(x.direct.recall),pct(x.board.precision),round(x.player.rate),fraction(x.player.smooth,x.player.smooth+x.player.miss),fraction(x.finished,x.cases)])),
      table(['Set','System','Crests','Adjusted','Smoothed courses','Fallback','Dropped lifts','Clock p95','Worst error'],
        rows.map(x=>[x.group,x.system,x.crests,x.adjustments.guardedWaves,x.count-x.adjustments.smoothing[0],x.adjustments.fallback,x.adjustments.suppressed,round(x.player.clock.p95,2)+' ms',round(x.player.clock.max,2)+' ms'])),
      'The trial recovered '+cases.length+' of '+after.total.neutral+' neutral grids in the new set. '+outcome,
      'Of '+Object.keys(controls).length+' nonmusical controls, '+correct+' had zero pulse confidence in the released version. '+(neutral.length?'Nonzero evidence appeared on '+neutral.join(', ')+'. ':'')+'The trial introduced '+decision.falseHits.length+' new positive controls. '+link('Decision criteria','scripts/research/free/PROTOCOL.md')+' · '+link('Movement results, controls and fingerprints','reports/free/comparison.json')+'.')
    data.schubert={targets,direct,outcome,rows,controls:correct,negatives:Object.keys(controls).length,extra:decision.falseHits.length,
      recovered:cases.length,initial:after.total.neutral}
  }
  const fugue=optional('fugue/tests')
  if(fugue){
    const names={previous:'Previous release',initial:'First hybrid',trial:'Subdivision trial',release:'Shipping hybrid'}
    const titles={cadence:'Cadence',subject:'Returning subject'}
    const tests={phrase:'Phrase',section:'Section',cue:'Cue',typed:'Release / arrival',passage:'Rider',launch:'Launch'}
    const t=fugue.totals
    const versions=Object.entries(fugue.versions)
    say('### Does the rider pass a crest when a phrase resolves?',
      'Giraud and colleagues independently marked musical events in Bach’s fugues. All '+fugue.pieces+' matching performances were included after model selection. The score starts of the first subjects agreed with MusicNet’s first attacks in every case. The primary check uses '+t.cadence.events+' cadences ('+t.cadence.direct+' direct attacks) and '+t.subject.events+' later complete primary subject entries ('+t.subject.direct+' direct attacks). Other timestamps were interpolated from the recorded note alignment. Repeated starts at an identical position count once. These performances were already used in development of the pulse detector.',
      table(['Event','System',...Object.values(tests)],
        Object.entries(titles).flatMap(([kind,name])=>versions.map(([key,x])=>[name,names[key],...Object.keys(tests).map(test=>ratio(x[kind][test].raw))]))),
      'Cells show matches / reference events. Phrase, section and cue starts use ±0.5 s. The typed column pairs cadences with releases, and returning subjects with arrivals. Actual crest crossings and automatic launches use ±0.15 s. These expert events are a subset of musical phenomena. A cadence may resolve harmonically with no change in level. A subject can enter against ongoing voices.',
      table(['Event','Measure','Predictions¹','Median error¹','Markers in full bars²','Observed²','Expected²','Rotation range²'],
        Object.entries(titles).flatMap(([kind,name])=>Object.entries(tests).map(([test,measure])=>{
          const x=(fugue.versions.release||fugue.versions.trial)[kind][test]
          return [name,measure,x.raw.detected,x.raw.median==null?'—':round(x.raw.median)+' ms',x.subset.reference,x.subset.observed,round(x.subset.mean),x.subset.bounds.join('–')]
        }))),
      '¹ All matched performances in the latest run. Timing uses absolute error among unique matches. ² Reference markers inside complete measures only. The control rotates markers within their piece by every nonzero number of whole measures, preserving their metrical phase. The expected count sums per-piece means. Intervals describe the middle 95% of 5,000 independent draws, without testing for significance or selecting a model. '+link('Protocol and citation','scripts/research/fugue/PROTOCOL.md')+' · '+link('All predictions and controls','reports/fugue/tests.json')+'.')
    data.fugue={pieces:fugue.pieces,totals:t,versions:Object.fromEntries(versions.map(([k,x])=>[k,Object.fromEntries(Object.keys(titles).map(kind=>[kind,
      Object.fromEntries(Object.entries(x[kind]).map(([test,{raw,subset}])=>[test,{raw,subset}]))]))]))}
  }
  const sonata=optional('sonata/structure')
  if(sonata){
    const names={previous:'Previous release',initial:'First hybrid',final:'Shipping hybrid'}
    const kinds={major:'Major divisions',supported:'Strong anchors',zones:'With secondary zones',cadence:'Cadences',minus:'One quarter earlier',plus:'One quarter later'}
    const ids={'1788':'K. 465 I','1791':'K. 465 IV','1822':'K. 421 I'}
    const counts=sonata.counts
    const rows=[],pieces=[],other=[]
    const heads=['Scope','Version','Marks','Sections','Hits ±0.5 s','F1 ±0.5 s','Hits ±3 s','F1 ±3 s','Phrases','Cues','Planned','Crossed']
    const detail=r=>[r.sections.reference,r.sections.detected,r.sections.tp,f(r.sections),r.broad.tp,f(r.broad),
      r.phrases.tp,r.cues.tp,r.crest.tp,r.passage.tp]
    for(const k of Object.keys(kinds)){
      const target=['major','zones'].includes(k)?rows:other
      for(const [name,v] of Object.entries(sonata.systems)){
        const x=v.all[k]
        assert.equal(x.sections.reference,counts[k].total)
        target.push([kinds[k],names[name],...detail(x)])
      }
    }
    for(const [id,p] of Object.entries(sonata.systems.final.pieces)){
      pieces.push([ids[id],p.major.sections.reference,p.major.sections.detected,p.major.sections.tp,p.major.broad.tp,p.major.phrases.tp,
        p.major.cues.tp,p.major.crest.tp,p.major.passage.tp])
    }
    const active=sonata.systems.final.all
    const intro='Musicologists at Algomus marked the structure of three Mozart quartet movements. The timings come from MusicNet’s alignment of notes in Musopen performances. The join used independent attack patterns to account for a repeat, pickup and change of meter. Every one of the '+counts.major.total+' main boundaries has a timed attack. These are expert score labels mapped to performances.'
    const interpretation='The release found '+active.major.sections.detected+' internal changes of texture, with '+active.major.sections.tp+' within half a second of a main division and '+active.major.broad.tp+' within three seconds. The broader list includes '+counts.zones.total+' internal starts, including secondary thematic zones. The small number of works limits this comparison.'
    const method='Sections and phrases have different roles. A brief change of instruments can create a game section within the same part of a sonata. A theme can return without a strong acoustic change. Phrase and cue matches use ±0.5 s. Planned and actual crest matches use ±150 ms. Each count uses the same one-to-one pairing as the main study.'
    const note='The six strongest anchors have clear rhythmic repetitions or gaps in note attacks. The earlier and later rows test mapping uncertainty by moving every main mark one score quarter. '+counts.minus.omitted+' earlier positions fell in long gaps and were omitted. The primary results keep the original mapping. Cadences and selected anchors measure overlap only.'
    say('### Can the game locate the main parts of a sonata?',intro,interpretation,method,
      table(heads,rows),
      table(['Shipping hybrid','Major divisions','Game sections','Hits ±0.5 s','Hits ±3 s','Phrases','Cues','Planned','Crossed'],pieces),
      note,table(['Scope','Version','Marks','Hits ±0.5 s','Hits ±3 s','Phrases','Cues','Planned','Crossed'],
        other.map(x=>[...x.slice(0,3),x[4],x[6],...x.slice(8)])),
      'Allegraud et al., '+link('Learning Sonata Form Structure on Mozart’s String Quartets','https://doi.org/10.5334/tismir.27')+' (2019). '+link('Algomus annotations','https://www.algomus.fr/sonata/')+' · '+link('ODbL','https://opendatacommons.org/licenses/odbl/1-0/')+' · '+link('Alignment protocol','scripts/research/sonata/PROTOCOL.md')+' · '+link('Per-movement scores','reports/sonata/structure.json')+'.')
    data.sonata={rows,other,pieces,intro,interpretation,method,note}
  }
  const contour=optional('contour')
  if(contour){
    const types={all:'All eligible frames',single:'One active note',multiple:'Several active notes'}
    const baselines={signal:'Game contour',rotated:'Rotated contour',centroid:'Spectral centroid'}
    say('### Does the pitch display follow the score?',
      'The same browser-decoded recordings and released feature code were used for all '+contour.items.length+' Open WTC performances. The first test checks whether the strongest estimated pitch class belongs to any active score note, ignoring octave. The uniform control accounts for the number of active classes. The rotation control shifts estimates by each nonzero fifth of the same piece.',
      table(['Pitch class','Frames','Matches','Uniform','Rotated'],Object.entries(contour.classes).map(([k,x])=>[types[k],x.frames,pct(x.accuracy),pct(x.chance),pct(x.control)])),
      'The second test asks whether the displayed curve goes up or down with the top of the score. It uses two overlapping 0.6-second windows and requires a one-semitone change in the mean upper voice. A response smaller than 0.1 counts as an abstention and a miss. Coverage is the share with a response. Balanced recall weights rising and falling windows equally. The final column averages balanced recall across pieces that contain both directions.',
      table(['Context','Estimate','Windows¹','Coverage','Correct if answered','All windows','Balanced','Per piece','Pieces'],Object.entries(contour.contour).flatMap(([k,g])=>Object.entries(g).map(([kind,x])=>[
        types[k],baselines[kind],x.total/(kind==='rotated'?4:1),pct(x.coverage),pct(x.answered),pct(x.recall),pct(x.balanced),pct(x.macro),x.pieces]))),
      '¹ Rotations use the same windows four times. Frames and overlapping windows are correlated. The musician-checked alignment supplies active notes, but the highest one need not be the melody that a listener would choose. The centroid is an independent brightness comparison. It has no magnitude threshold. '+link('Method','scripts/research/contour/PROTOCOL.md')+' · '+link('Counts by performance','reports/contour.json')+'.')
    data.contour={types,baselines,classes:contour.classes,curves:contour.contour}
  }
  const odd=optional('odd-grid')
  if(odd){
    const names={previous:'Previous release',plain:'Hybrid · grid alone',game:'Hybrid · bars',changes:'Hybrid · mark changes'}
    const active=odd.versions.game
    const lead='The '+odd.files+' public timing maps contain '+odd.labels+' bar starts in '+odd.signatures+' signatures. Removing the open-ended final measure leaves '+active.aggregate.measures+' complete measures. This test begins with supplied downbeats. It measures the wave planner and board. It cannot establish how well a detector would hear the meter.'
    const setup='Both releases receive the same complete measures with evenly spaced denominator units inside them. There is no audio, added phrase, launch or spectral change. The grid-alone control removes the extra weight for bar starts. The last condition gives each of the '+active.aggregate.changes+' internal meter changes the priority of a section boundary.'
    const rows=Object.entries(odd.versions).map(([k,{aggregate:g}])=>[
      names[k],fraction(g.complete,odd.files),g.crests,round(g.rate,2),pct(g.onBar),
      fraction(g.caught,g.changes),pct(g.onChange),round(g.clock.median,2),round(g.clock.max,2)])
    const safety=Object.entries(odd.versions).map(([k,{aggregate:g}])=>[names[k],g.clean,g.miss,
      fraction(g.within,g.crests),fraction(g.adjusted,g.waves),g.smoothed,g.fallback,g.lost])
    const order=Object.keys(active.meters).sort((a,b)=>active.meters[b].measures-active.meters[a].measures)
    const per=order.map(m=>{
      const get=k=>odd.versions[k].meters[m]
      const g=get('game')
      return [m,g.measures,pct(get('plain').onBar),fraction(g.hits,g.crests),pct(g.onBar),pct(get('changes').onBar),
        g.changes?fraction(g.caught,g.changes):'—',pct(get('changes').onChange)]
    })
    const note='The first crest is excluded. On bar counts actual crossings within 70 ms of a supplied bar start. Change coverage counts the share of meter changes with a crossing within 150 ms. The timing columns compare the board to its generated wave in milliseconds. There is no fitted phase or correction for human reaction time.'
    say('### Can the course follow unusual bar lengths?',lead,setup,note,
      table(['Input','Finished','Crests','Dives/min','On bar','Changes','Coverage','Clock median','Max |ms|'],rows),
      table(['Input','Clean','Missed','On schedule','Adjusted','Smoothed','Fallback','Changes lost on revision'],safety),
      table(['Written meter','Measures','Grid only','On bar','Bar-aware','Mark changes','Changes caught','If marked'],per),
      'A crossing close to the downbeat belongs to the incoming measure even if the board reached it a little early. Other crossings use the current measure. A dash means no relevant denominator. The number of 7/8 measures here excludes final measures of unknown length. The 13/16 row tests a supplied clock outside the automatic signature inventory. The source does not establish a human check of each time. '+link('Timing collection','https://github.com/anime-song/uncommon-meter-beat-dataset/tree/318d1f23b953c6e4329e9f4e21092a5f5a170aee')+' · '+link('Test design','scripts/research/odd-grid/PROTOCOL.md')+' · '+link('Full results','reports/odd-grid.json')+'.')
    data.odd={lead,setup,note,rows,per,safety}
  }
  const signals=optional('signals')
  if(signals){
    const versions=signals.versions
    const labels={hybrid:'Hybrid',previous:'Previous release',quick:'Quick scan'}
    say('### Controlled changes of tempo, grouping and missing attacks',
      'These '+signals.targets+' WAV files contain generated noise bursts with known sample clocks. They exercise pickup notes, odd groupings, overlapping rhythms, gaps, tempo changes and meter changes. They use the full browser pipeline. They are engineering diagnostics and carry no human annotations. Tempo accuracy is the fraction of inter-pulse estimates within 4% of the actual interval tempo. The change window covers the two seconds after each discrete jump.',
      table(['System','Beat F1','Bar F1','Audible recall','Tempo','After change','Meter by time','Bar at change','Rider at change','Crests on pulse'],
        Object.entries(versions).map(([k,{total:x}])=>[labels[k],f(x.beats),f(x.bars),pct(x.audibleBeatRecall),pct(x.tempoAccuracy),pct(x.nearTempo),pct(x.meterRatio),ratio(x.changeDownbeats),ratio(x.changeRide),pct(x.precisionOnBeat)])),
      table(['Case','Requested','Detected','Beat F1','Bar F1','Tempo','Meter by time','Crests on pulse','Clock p95'],
        versions.hybrid.items.map(x=>[x.title,x.expected,x.observed,f(x.beats),f(x.bars),pct(x.tempoAccuracy),pct(x.meterRatio),pct(x.precisionOnBeat),round(x.schedule.p95,2)+' ms'])),
      table(['System','Presses/min','Clock p95','Clean landings','Runs complete','Adjusted waves','Smoothed','Fallback','Dropped lifts'],
        Object.entries(versions).map(([k,{control:p}])=>{const r=p.results.apex,g=p.safeguards
          return [labels[k],round(r.rate),round(r.clock.p95,2)+' ms',fraction(r.smooth,r.smooth+r.miss),fraction(sum(Object.values(p.results),z=>z.completed),Object.keys(p.results).length*p.count),fraction(g.guardedWaves,p.crests),p.count-g.smoothing[0],g.fallback,g.suppressed]})),
      'Crest alignment uses ±70 ms against the intended pulse grid. Ride changes count a crest crossing within ±150 ms of a discrete switch. Clock error compares the actual rider with the generated crest schedule. '+link('Controlled signal protocol','scripts/research/signals/PROTOCOL.md')+' · '+link('All profiles, cases and unpaired events','reports/signals.json')+'.')
    data.signals=Object.fromEntries(Object.entries(versions).map(([k,x])=>[k,{total:x.total,items:x.items,play:x.control.results.apex,safeguards:x.control.safeguards}]))
  }
  const motivating=optional('phase/motivating'),extra=optional('phase/extra')
  if(motivating&&extra){
    const names={together:'Coincident accents',sparse:'Missing accents',bright:'Louder high frequencies off phase',bass:'Louder bass off phase',strong:'Louder in both bands off phase',shifted:'Shifted attacks'}
    const compare=(title,a,b)=>[title,a.n,f(a.beat),f(a.bar),f(b.bar),pct(a.meter),pct(b.meter),pct(a.board.precision),pct(b.board.precision)]
    const rows=[...([['Diagnostics',motivating],['New signals',extra]].map(([k,x])=>compare(k,x.systems.before.total,x.systems.candidate.total))),
      ...Object.entries(names).map(([k,label])=>compare(label,extra.systems.before.groups[k],extra.systems.candidate.groups[k]))]
    const {improved,lossExceedsTwoPoints}=extra.assessment
    let outcome=improved&&!lossExceedsTwoPoints.length
      ? 'The follow-up passed the synthetic guard. This alone does not establish an improvement on recorded music.'
      : 'The follow-up failed the predeclared synthetic guard. The release retains its previous phase rule.'
    say('### Can strong attacks overrule a misplaced bar line?',
      'On two of the original 18 signals, the shipping hybrid found a steady pulse in 4/4 yet moved the bar line one pulse late. Quick scan placed the bar correctly. An isolated experiment withheld the neural phase preference only when repeated low-frequency and broadband emphasis and the unreinforced acoustic model agreed. I froze the rule before creating the next 36 signals, including counterexamples to the assumption that the first beat must be loudest.',
      table(['Signal family','Files','Beat F1¹','Bar F1 released','Bar F1 trial','Meter released','Meter trial','Rider released²','Rider trial²'],rows),
      '¹ Both versions have identical beat arrays. ² Fraction of non-starting board passages within 150 ms of a known bar start. Meter uses time coverage. There were '+extra.changedBars.length+' changed bar grids and '+extra.changedCrests.length+' changed courses among the new signals. '+outcome,
      'The test required higher aggregate downbeat F1 and a loss of at most two percentage points per counterexample group. '+(lossExceedsTwoPoints.length?'The following groups exceeded the loss limit — '+lossExceedsTwoPoints.map(k=>names[k]).join(', ')+'. ':'Every counterexample group stayed within the loss limit. ')+link('Experiment','scripts/research/phase/PROTOCOL.md')+' · '+link('Original signals','reports/phase/motivating.json')+' · '+link('Counterexamples','reports/phase/extra.json')+'.')
    const real=optional('phase/transfer')
    let transfer=[]
    if(real){
      const {independent:r,groups:sets}=real
      const groupNames={reference:'Development',holdout:'Diagnostic',other:'Other game tracks',jazz:'1917 jazz',blues:'1925 blues',piano:'Bach',quartet:'Quartets',schubert:'Schubert'}
      const entries=Object.entries(sets)
      const total=k=>sum(entries,([,group])=>group.changed[k].length)
      const extra=' Of '+real.total+' actual recordings, '+total('downbeats')+' changed bar starts and '+total('crests')+' changed courses. '+
        (r.gains.length?'Downbeat F1 rose on '+r.gains.length+' independently timed performances and fell on '+r.losses.length+'.':
          'No independently timed recording gained downbeat accuracy. I kept the released phase rule.')
      outcome+=extra
      transfer=entries.map(([key,x])=>[groupNames[key],x.n,x.changed.downbeats.length,x.changed.crests.length,f(x.game.bar),f(x.trial.bar),
        pct(x.game.rider?.precision),pct(x.trial.rider?.precision),fraction(x.trial.completed,x.trial.trials)])
      say('#### Transfer to complete recordings',
        table(['Set','Files','Changed downbeats','Changed courses','Released bar F1','Trial bar F1','Released board','Trial board','Trial runs'],transfer),
        'The board columns use an independently timed beat or score quarter note at ±70 ms. Only the two archival performances and 38 of the Bach performances have independent bar targets. The project rows use separate diagnostic targets. '+extra.trim()+' '+link('Transfer design','scripts/research/phase/TRANSFER.md')+' · '+link('All comparisons','reports/phase/transfer.json')+'.')
    }
    data.phase={rows,outcome,transfer}
  }
  if(activation){
    const t=activation.all
    const names={original:'Published output',minimal:'Local peaks',model:'Sundrift evidence decoder'}
    const fmt=(l,k,x)=>[l,x.count??'—',f(x[k].beat),f(x[k].bar),fraction(x[k].meter.correct,x[k].meter.total)]
    say('### Ten genres with human timing references',
      'The GTZAN check uses public, held-out MD-BeatThis run 1 activations and the independently marked beat positions. No recordings were obtained. This isolates the JavaScript decoder. It cannot measure the browser frontend, the shipped small0 weights, hybrid pulse selection, terrain or physics.',
      table(['Output','Clips','Beat F1','Downbeat F1','Modal grouping'],
        Object.entries(names).map(([k,name])=>fmt(name,k,t))),
      table(['Genre','Clips','Beat F1','Downbeat F1','Modal grouping'],
        Object.entries(activation.byGenre).map(([k,x])=>fmt(k,'model',x))),
      'The local decoder is slightly below the authors’ released output. Grouping is the modal number of pulses per bar on clips with usable bar positions. These labels do not resolve a written denominator. '+link('Counts, macro scores and five-second sensitivity','reports/activations.json')+'.')
    data.activation={all:t,byGenre:activation.byGenre}
    if(activation.grouping){
      const {clips,local}=activation.grouping
      const sizes=Object.keys(clips.model.each)
      const rowNames={...names,majority:'Always guess four'}
      const clipRows=Object.entries(clips).map(([k,v])=>[rowNames[k],fraction(v.correct,v.n),pct(v.rate),pct(v.balanced),
        ...sizes.map(n=>fraction(v.each[n].correct,v.each[n].clips))])
      const timings=local.model
      const measures=Object.entries({...timings.each,'All':timings.all}).map(([n,x])=>[
        n,x.total,x.grid,x.adjacent,x.whole,pct(x.rate),pct((n==='All'?local.original.all:local.original.each[n]).rate)])
      const change=timings.switches
      const imbalanced='Four pulses dominate '+clips.majority.correct+' of '+clips.majority.n+' clips. A constant guess of four beats the isolated decoder on overall grouping accuracy. Giving each group size equal weight changes that comparison from '+pct(clips.majority.balanced)+' to '+pct(clips.model.balanced)+'. Only '+clips.model.each[5].clips+' clips have a five-pulse majority.'
      const transition='Of '+change.total+' changes in group length across '+change.mixed+' clips, '+change.located+' shared bar lines were detected. '+change.whole+' changes had two completely correct measures, one on either side. An annotated change of group size can be an individual irregular bar. No seven-pulse measure occurs in this set.'
      say('#### How much of the grouping score comes from four-pulse music?',
        imbalanced,
        table(['Method','Correct clips','Clip accuracy','Balanced recall',...sizes.map(k=>k+' pulses')],clipRows),
        'This additional audit uses the same held-out model outputs. Each complete measure begins and ends on independently annotated bar lines. The grid requires every annotated beat including both endpoints to match consecutive predicted beats within 70 ms. Bar edges must map to consecutive predicted bar lines within the same tolerance. A complete match requires both.',
        table(['Pulses','Measures','Grid','Bar edges','Both','Both %','Published %'],measures),
        transition+' These tests evaluate the published activations and their decoder. The full game also uses acoustic attacks and recurring harmony to choose meter.')
      data.activation.grouping={clipRows,measures,imbalanced,transition}
    }
    const other=optional('meter/cross')
    if(other){
      const {truth,model}=other.table
      const {agree,differ}=other.subsets
      assert.equal(truth.n+other.missing+other.incomplete,other.total)
      assert.equal(differ.count+agree.count,truth.n)
      const rows=Object.entries(other.table).map(([k,v])=>[
        ({truth:'Human pulse groups',four:'Always four'})[k]||names[k],fraction(v.correct,v.n),
        pct(v.balanced),...[3,4,5,7].map(n=>fraction(v.byLabel[n].correct,v.byLabel[n].count)),v.family])
      const why='Meter2800 assigns a single class to each clip by listening. GTZAN Rhythm supplies positions within each bar. We counted the most frequent group size in the latter source. Of '+other.total+' shared identifiers, '+other.missing+' lacked a timing file and '+other.incomplete+' more lacked a full measure. The two human references agree numerically on '+truth.correct+' of '+truth.n+' clips. Neither supplies a common written denominator.'
      const odd=truth.byLabel[5].count+truth.byLabel[7].count
      const four=truth.byLabel[5].choices[4]+truth.byLabel[7].choices[4]
      const note='Of the '+odd+' examples labeled five or seven by Meter2800, '+four+' have a most frequent count of four in the other annotation. The isolated Sundrift decoder matches '+(model.byLabel[5].correct+model.byLabel[7].correct)+' of these '+odd+' labels. The final column allows a group of six for class three and two for class four. Balanced recall weights each class equally.'
      const split=[['Same count',agree],['Different count',differ]].map(([k,v])=>[k,v.count,v.concordant,v.rated,f(v.beat),f(v.bar)])
      const details='Timing F1 still uses the original human timestamps. A difference in the two counts can reflect meter interpretation, pulse level or annotation error. The second study has no beat times. The recorded music was unavailable for this comparison.'
      say('#### How much do two human meter references agree?',why,
        table(['Output compared to Meter2800','Matches','Balanced recall','3','4','5','7','Allow 6 and 2'],rows),
        note,table(['Human references','Clips','Decoder matches pulse count','Matches class','Beat F1','Downbeat F1'],split),
        details+' '+link('Method','scripts/research/meter/PROTOCOL.md')+' · '+link('Totals by label','reports/meter/cross.json')+'.')
      data.activation.second={why,rows,note,split,details}
    }
    const recorded=optional('meter/recorded')
    if(recorded){
      const labels=recorded.recordings
      const methods=optional('meter/models')
      const out=labels.map(q=>[q.key,q.artist,q.genre,q.meter,q.previous.signature??'Free',q.game.signature??'Free',
        q.previous.observed??'—',q.game.observed??'—',pct(q.game.coverage)])
      const systems=[['previous','Previous release'],['game','Live game']]
      const summary=systems.map(([k,n])=>{
        const v=recorded[k]
        return [n,fraction(v.numerator.correct,v.n),pct(v.numerator.balanced),v.numerator.family,
          pct(v.coverage),fraction(v.observed.correct,v.n),v.observed.family]
      })
      const ride=systems.map(([k,n])=>{
        const {apex:x,safeguards:g,completed,trials,crests}=recorded[k]
        return [n,fraction(completed,trials),round(x.rate),x.smooth,x.miss,
          fraction(x.clock.onTime,x.clock.measured),round(x.clock.median,2),fraction(g.guardedWaves,crests),g.retried,g.fallback]
      })
      const help='Six additional 30-second excerpts have independent Meter2800 labels. Each public-domain MP3 ran through the complete browser pipeline from the first audio sample, including course construction and ten riding strategies. These cases are separate from the 98 longer and project recordings. The annotations cover meter class only. They provide no reference timestamps, written denominators or section boundaries.'
      const message='The label is compared separately with the predicted numerator and the most frequent number of pulses between consecutive bar starts. Duration coverage counts pickup and uncertain time in the denominator. The relaxed columns also allow a six for a three. Free timing earns no match. A constant three gets '+recorded.constant.correct+' of '+recorded.n+' right. With one five-count example and two tracks by one artist this sample cannot rank systems by genre.'
      const concern='For Veena Kinhal’s performance, Meter2800 says five. Sreeni Rajarao, the composer’s son, identifies the piece and performance as Ādi tāḷa, an eight-count cycle. Both releases report 4/4. The table keeps the published five as the target and counts both as misses. A four-pulse group is insufficient evidence for the eight-count cycle or its internal divisions.'
      const limit='Crest timing compares actual simulated horizontal crossings with the game’s own schedule. Input counts and contacts use the reference rider. Completion includes all ten policies. No beat F1 can be inferred from these measurements.'
      say('### Six new recordings with human meter classifications',help,
        table(['ID','Artist','FMA genre','Label','Old meter','Live meter','Old group','Live group','Live time'],out),
        table(['System','Numerator','Balanced recall','Relaxed','Time','Group','Relaxed group'],summary),message,
        concern+' '+link('Performance identification','https://www.rasikas.org/forums/viewtopic.php?p=112800')+' · '+link('Carnatic rhythm and tāḷa','https://mtg.github.io/IAM-tutorial-ismir22/indian_art_music/carnatic-music.html')+'.',
        table(['System','Finished','Dives/min','Clean','Missed','Within 70 ms','Median ms','Limited','Retried','Fallback'],ride),limit,
        link('Selection before measurement','scripts/research/meter/REAL.md')+' · '+link('Per-clip measurements','reports/meter/recorded.json')+'.')
      const group=data.activation.real={help,out,summary,ride,message,limit,concern}
      if(methods){
        const order=['previous','small0','final0','allin1','barpointer','game']
        const calls=methods.audio.map((v,i)=>{
          assert.equal(v.key,labels[i].key)
          assert.equal(v.meter,labels[i].meter)
          return [v.key,v.meter,...order.map(k=>v.values[k]??'—')]
        })
        calls.push(['Exact matches','',...order.map(k=>methods.accuracy[k].correct)],
          ['Allow 6 for 3','',...order.map(k=>methods.accuracy[k].family)])
        const info='Each value is the most common number of detected pulses per complete measure. A dash means insufficient bar positions. Beat This! supplies beats and bar starts. All-In-One’s standard metrical step supports three or four. The adapted bar-pointer model explicitly predicted '+methods.explicit.barpointer.join(', ')+' in table order. The original paper used different fitted weights.'
        say('#### Do the other approaches count the same number of pulses?',info,
          table(['ID','Class','Previous','Small','Full','All-In-One','Bar pointer','Live'],calls),
          link('Method','scripts/research/meter/MODELS.md')+' · '+link('Per-clip results','reports/meter/models.json')+'.')
        Object.assign(group,{calls,info})
      }
    }
  }
  if(chroma){
    const {base,combined}=chroma.total
    say('### Formal sections from independent jazz harmonic features',
      'The component check uses '+chroma.count+' JAAH chroma tracks and '+base[0].reference+' independently marked internal part starts. Both methods run on the same centre-corrected frames with the same time origin. Only structure candidates are tested here. Most proposed changes are not major form boundaries.',
      table(['Proposal method','Candidates','Hits ±0.5 s','Precision','Recall','F1','F1 ±3 s'],[['Local novelty',base],['Novelty + recurrence',combined]].map(([k,x])=>[k,x[0].detected,x[0].matched,pct(x[0].precision),pct(x[0].recall),f(x[0]),f(x[1])])),
      'Harmonic recurrence finds more boundaries and overproduces candidates. Full Sundrift also uses rhythm, energy, timbre and longer-term phrasing. Do not equate this isolated test with its accuracy. '+link('Per-track results','reports/chroma.json')+'.')
    data.form=chroma.total
  }
  const billboard=optional('billboard')
  if(billboard){
    const row=(name,x)=>[name,x.n,x.base[0].reference,x.combined[0].detected,
      pct(x.combined[0].precision),pct(x.combined[0].recall),
      f(x.base[0])+' → '+f(x.combined[0]),f(x.base[1])+' → '+f(x.combined[1])]
    say('### Structural recognition on the McGill Billboard data',
      'Independent human form labels and CC0 chromagrams provide a second test of the harmonic component. Chart entries can repeat recordings. The distinct set uses one row per unique input matrix. The comparison uses the original timestamps and the same frozen code as the JAAH check.',
      table(['Sample','Songs¹','Changes','Proposed','Precision²','Recall²','F1 ±0.5 s','F1 ±3 s'],
        [row('Chart entries',billboard.main),row('Distinct inputs',billboard.distinct),
          ...Object.entries(billboard.eras).map(([k,x])=>row(k+'s',x))]),
      '¹ The first row counts every chart entry. ² Proposal counts, precision and recall refer to the combined detector at ±0.5 s. Arrows compare novelty alone with novelty plus repetition. The 1970s subset worsened at strict tolerance. This test precedes the separate learned detector experiment below. '+link('Raw results and sensitivity analysis','reports/billboard.json')+'.')
    data.billboard={main:billboard.main,distinct:billboard.distinct,bootstrap:billboard.bootstrap}
  }
  const trial=optional('detector/test'),transfer=optional('detector/waveform')
  if(trial){
    const test=trial.collections.test
    const keys={local:'Local novelty',combined:'Novelty + recurrence',temporal:'Temporal detector'}
    const rows=[]
    for(const [key,x] of Object.entries(trial.collections)){
      for(const [k,q] of Object.entries(x.perSong)){
        rows.push([key==='test'?'Billboard test artists':'JAAH transfer',keys[k],q[0].detected,q[0].reference,
          pct(q[0].precision),pct(q[0].recall),f(q[0]),f(q[1])])
      }
    }
    const ci=levels=>levels.map(v=>round(100*v,1)).join(' to ')
    say('### Testing a more selective boundary detector',
      'After examining the published-feature baseline I froze a new experiment. I split the 740 unique Billboard inputs by artist credit, then fitted a small temporal convolutional network on 510 and selected its checkpoint and threshold on 119. The remaining '+test.count+' inputs from '+test.groups+' separate artist groups were reserved for evaluation. The model receives changes in tonal similarity and repetition at multiple time scales. It has no access to the underlying recording, title or artist. No JAAH or Sundrift recording entered training or checkpoint selection.',
      table(['Evaluation','Component','Proposed','Reference','Precision','Recall','F1 ±0.5 s','F1 ±3 s'],rows),
      'The 95% paired bootstrap interval for the change in micro F1 versus novelty plus recurrence was '+ci(test.bootstrap[0])+' percentage points at ±0.5 s and '+ci(test.bootstrap[1])+' at ±3 s. Samples resampled whole artist groups. JAAH is a separate transfer test. '+link('Protocol','scripts/research/structure/PROTOCOL.md')+' · '+link('Evaluation','reports/detector/test.json')+'.')
    data.detector=Object.fromEntries(Object.entries(trial.collections).map(([k,x])=>[k,{count:x.count,groups:x.groups,perSong:x.perSong,bootstrap:x.bootstrap,pass:x.pass}]))
    if(transfer){
      const samples={reference:'Development six',holdout:'Diagnostic five',archival:'Archival jazz'}
      say('#### Transfer to the browser’s waveform features',
        'This separate check substitutes chromagrams from the actual waveform analyzer for the published music descriptors. It tests the proposal stage without the other signals used by gameplay. It measures the risk of taking a model trained with a different feature extractor into production.',
        table(['Set','Local novelty','Combined','Temporal','Temporal ±3 s','Temporal count','Reference count'],
          Object.entries(transfer.metrics).map(([k,m])=>[samples[k],f(m.local[0]),f(m.combined[0]),f(m.temporal[0]),f(m.temporal[1]),m.temporal[0].detected,m.temporal[0].reference])),
        'See '+link('waveform comparison','reports/detector/waveform.json')+' and the deployment decision in '+link('RESEARCH.md','RESEARCH.md')+'.')
      data.transfer=transfer.metrics
    }
  }
  const roles=optional('detector/roles')
  if(roles){
    const names={initial:'First hybrid',sections:'Extra sections',phrases:'Phrase candidates'}
    say('#### How the detector affects a playable course',
      'The same frozen temporal network was tried in two roles. The first promoted accepted changes inside sustained passages to sections. The second allowed them to strengthen a possible internal phrase. Both required a confident nearby bar, left eight seconds between cues and preserved the energy rules for launches. The latter is a follow-up test after observing the first result.',
      table(['Role','Proposals used¹','Sections²','F1 ±0.5 s','F1 ±3 s','Actual event hits','Courses with different crests','Dives/min','Clean','Finished','Fallback'],
        Object.entries(roles.versions).map(([k,x])=>{const {music:m,play:p}=x
          return [names[k],x.total,m.sections.detected,f(m.sections),f(m.sectionLoose),ratio(m.passage),x.changed.crests.length,round(p.reference.rate),fraction(p.reference.smooth,p.reference.smooth+p.reference.miss),fraction(p.completed,p.count*p.policies),p.safeguards.fallback]})),
      '¹ Accepted harmonic cues, crest changes and ride outcomes count all 21 tracks. ² Sections, F1 and event matches use the 11 diagnostic tracks. Actual event hits are matched one-to-one within 150 ms against 39 marked events.',
      table(['Role on 1917 jazz','Form as section','Form as phrase','Form at board','On beat','On bar','Crests','Inputs/min','Clean','Adjusted waves','Retries'],
        Object.entries(roles.versions).map(([k,x])=>{const v=x.archive.performance
          return [names[k],ratio(v.sections),ratio(v.phraseEdges),ratio(v.actualCrossingToForm),pct(v.actualCrossingToBeat.precision),pct(v.actualCrossingToBar.precision),v.waves,round(v.gesturesPerMinute),v.landingScore,v.safeguards?.guardedWaves??'—',v.safeguards?.retried??'—']})),
      'Form as a section or phrase counts hits at ±0.5 s. Board passage uses ±150 ms for form and bar, ±70 ms for beats. The extra sections introduced false boundaries. The selected phrase role preserved the diagnostic cue and launch results. It produced more crossings on formal changes in this jazz performance, but fewer crossings on a downbeat. The 1917 example informed this choice. '+link('Decision rule','scripts/research/structure/ROLE.md')+' · '+link('All three results','reports/detector/roles.json')+'.')
    data.roles=Object.fromEntries(Object.entries(roles.versions).map(([k,x])=>[k,{music:x.music,total:x.total,crestsChanged:x.changed.crests.length,archive:x.archive.performance}]))
  }
  say('## Diagnostic recordings and model comparisons',
    'The eleven original instrumentals have separate references prepared outside the game using madmom, spectrum and onset inspection, listening and AI review. They are **not human ground truth**. Six were used in development. Five were held out for the previous release, then investigated during the redesign. Both sets are now diagnostic. Their first-run records and the unchanged labels remain in tests/.',
    '### Timing, meter, structure and detected events',
    table(['Set','System','Beat F1','Downbeat F1','Meter','Time correct','Sections ±0.5 s','Sections ±3 s','Typed event F1'],
      ['holdout','reference'].flatMap(k=>Object.entries(S).map(([v,s])=>{
        const m=s.groups[k]
        return [k==='holdout'?'Diagnostic five':'Development six',label[v],f(m.beats),f(m.downbeats),fraction(m.meter.correct,m.meter.count),pct(m.meter.ratio),f(m.sections),f(m.sectionLoose),f(m.type)]
      }))),
    'Time correct is the duration of correctly labeled bars divided by annotated time. Uncovered pickups remain in the denominator. The old and current figures below always use the same reference for each recording.',
    table(['Recording','Genre','Truth','Old → new meter','Beat F1','Downbeat F1','Section F1 ±0.5 s','Typed events F1'],
      game.songs.map((r,i)=>{
        const x=previous.songs[i]
        const diff=k=>f(x[k])+' → '+f(r[k])
        return [r.key,r.genre,r.meter,(x.observed||'—')+' → '+(r.observed||'—'),diff('beats'),diff('downbeats'),diff('sections'),diff('type')]
      })))
  const subset=previous.songs.filter(x=>x.group==='holdout')
  const absent=x=>x.beats.reference-x.beats.tp
  const errors=sum(subset,absent)
  const causes=subset.filter(x=>['canopy','parallax'].includes(x.key))
  const major=sum(causes,absent)
  const jazz0=previous.songs.find(x=>x.key==='azul'),jazz1=game.songs.find(x=>x.key==='azul')
  const miss=x=>x.reference-x.tp
  say('### The three timing failures',
    '- **Orchestral and 7/8 omissions.** '+major+' of '+errors+' missing beats ('+pct(major/errors)+') came from Canopy and Parallax. A bass-led clock heard about 61 broad pulses per minute in the waltz and discarded subdivisions. In the 7/8 track, seven 0.28 s pulses and two 0.98 s groups both span about 1.96 s. An accent change moved the estimator to the slower pulse. Local neural evidence now competes with the mathematical path. A common subdivision is retained when supported on both sides of the change. Missed beats on these two tracks fell from '+major+' to '+sum(game.songs.filter(x=>causes.some(c=>c.key===x.key)),absent)+'.',
    '- **Jazz downbeat phase.** The pulse was plausible, but syncopated bass accents displaced the start of the bar. The new meter path weighs simultaneous rises in several bands and consistent neural bar evidence. Azul matched '+ratio(jazz0.downbeats)+' before and '+ratio(jazz1.downbeats)+' after. '+miss(jazz1.downbeats)+' still went unmatched.',
    '- **Early crossings.** A constant forward term in the old horizontal controller survived the position correction. It created a stable lead, even on a perfectly timed chart. The replacement compares the board against the preceding fixed step, lets player momentum act between waves and increases position feedback near a moving crest. It does not delay the music or shift the reference labels.',
    '### Actual crossings on the diagnostic five',
    table(['System','Early','Measured','Signed median','Median absolute','p95 absolute','Maximum absolute','Missing'],
      Object.entries(S).map(([k,s])=>{const r=s.diagnostic.results.apex,t=r.clock
        return [label[k],t.early,t.measured,delta(t.median),round(t.medianAbsolute,2),round(t.p95,2),round(t.max,2),r.missing]})),
    'All errors in this table are milliseconds. Negative means early. A sub-millisecond negative value still counts as early. Crossing times use signed separation between board and moving crest before and after the frame. The first crest at t = 0 is excluded. No nearest-crest reassignment is allowed.')
  if(models){
    const names={original:'Previous release',small0:'Beat This! small0',final0:'Beat This! final0',allin1:'All-In-One ensemble',barpointer:'Odd-meter bar pointer¹',current:'Hybrid'}
    say('### Same recordings, alternative estimators',
      table(['Set','Method','Beat F1','Downbeat F1','Pulse grouping','Sections ±0.5 s','Sections ±3 s','Trimmed ±0.5 s'],
        ['holdout','reference'].flatMap(set=>Object.entries(names).map(([k,name])=>{
          const x=models.results[k+'-'+set]
          return [set==='holdout'?'Five':'Six',name,f(x.beats),f(x.downbeats),fraction(x.matchedCycle,x.count),f(x.sections),f(x.loose),f(x.trimmed)]
        }))),
      '¹ A song-adapted implementation of the bar-pointer method in Tracking the Odd. Its observation model differs from the original fitted model. The two Beat This! checkpoints and All-In-One ran their released weights offline. A dash means that the method supplies no corresponding output. Trimmed scores omit boundaries within 0.5 s of track edges. This helps separate All-In-One silence labels from arrangement changes.',
      'Modal grouping counts the most frequent number of pulses between downbeats. The 6/8 jig has two dotted pulses and the 7/8 example has seven units. Correct grouping alone does not establish meter or phase. See '+link('research notes','RESEARCH.md')+' and '+link('model outputs','reports/models.json')+'.')
    data.comparisons=models.results
  }
  say('### Independently marked events versus scheduled and actual play',
    table(['Set','Version','Typed hits ±250 ms','Crests ±150 ms','Rider ±150 ms','Launch / arrival','Launch clock'],
      ['holdout','reference'].flatMap(k=>Object.entries(S).map(([v,s])=>{
        const q=s.groups[k]
        return [k==='holdout'?'Five':'Six',label[v],ratio(q.type),ratio(q.crest),ratio(q.passage),ratio(q.lift),ratio(q.clock)]
      }))),
    'The typed column requires a matching arrival or release. The crest and rider columns count any reference event with a corresponding crest or actual crossing. The fourth count measures triggered dramatic launches against marked arrivals. It intentionally has lower coverage. Launch clock checks the actual physics event against its own scheduled lift within one 120 Hz step. On the development six, typed event F1 moved from '+f(previous.groups.reference.type)+' to '+f(game.groups.reference.type)+'.')
  say('## Riding the generated courses',
    'The main playability set contains the six bundled songs, four varied recordings used for stress cases, and the eleven labeled instrumentals. All '+round(fresh.seconds,1)+' s are included. Physics integrates at 120 Hz with inputs sampled at 60 Hz. Each controller must reach the end with finite state, forward motion and no terrain escape.',
    table(['Version','Crests¹','Median gap','Dives/min','Held time','Clean / scored','Near crest²','Lifts','Clock median','Max |error|'],
      Object.entries(S).map(([v,s])=>{const p=s.gameplay,r=p.results.apex,t=r.clock
        return [label[v],p.crests,round(p.interval,2)+' s',round(r.rate,2),pct(r.hold),fraction(r.smooth,r.smooth+r.miss),fraction(r.contacts.top,r.contacts.count),p.lifts,delta(t.median)+' ms',round(t.max,2)+' ms']})),
    '¹ Includes one starting crest per song. ² Within the nearest 18% of the adjacent face on either side of the crest, measured at first contact following more than 210 ms in the air. Crossing a crest in flight and landing on its tip are different events.',
    '### Input sensitivity',
    table(['Controller','Finished','Dives/min','Held time','Boost attempts/min','Smooth¹','Miss','Near crest','Contact phase²','p95 |error|','Crossings ±70 ms'],
      Object.entries(fresh.results).map(([name,r])=>[name,fraction(r.completed,fresh.count),round(r.rate),pct(r.hold),round(r.boostRate),r.smooth,r.miss,fraction(r.contacts.top,r.contacts.count),pct(r.contacts.phase),round(r.clock.p95,2)+' ms',fraction(r.clock.onTime,r.targets)])),
    '¹ Smooth includes perfect landings. Contacts that never engaged the scoring controls are excluded from both scored categories. ² Median location on the downhill face. Negative positions are on the uphill side. The idle and held controllers finish the song. Their respective scores across this set are '+fresh.results.idle.points+' and '+fresh.results.held.points+'.',
    'The early and late controllers dive at vertical speeds below +4 and −5 m/s. Relaxed uses a steeper ground threshold and −4 m/s in flight. Alternate skips landing opportunities. Clock follows the scheduled face. Random toggles at seeded intervals and tries boosts. Boost attempts use the actual rhythm and recharge logic.',
    '### Per recording',
    table(['Track','Crests old → new','Dives/min old → new','Launches','Perfect','Smooth¹','Miss','Signed median ms','Max |ms|','Adjusted waves'],
      fresh.perSong.map((p,i)=>{const q=initial.perSong[i]
        return [p.key,q.crests+' → '+p.crests,round(q.rate)+' → '+round(p.rate),p.lifts,p.perfect,p.landings,p.misses,delta(p.actual.median),round(p.actual.max,2),p.guardedWaves]})))
  const simulated=optional('input')
  if(simulated){
    const {previous:old,game:current}=simulated.systems
    const controls={delay0:'Original controls','delay-300':'300 ms early','delay-150':'150 ms early',delay150:'150 ms late',delay300:'300 ms late',jitter0:'±70 ms variation',jitter150:'150 ms late ±70 ms',keep4_5:'Keep 4 in 5',keep2_3:'Keep 2 in 3',keep1_2:'Keep 1 in 2',keep1_3:'Keep 1 in 3',keep1_4:'Keep 1 in 4',keep0_1:'No presses'}
    const modes={wired:'60 Hz · no queue',buffer:'60 Hz · 120 ms',large:'60 Hz · 240 ms',mobile:'30 Hz · 120 ms',stalls:'60 Hz · 120 ms + stalls',unavailable:'60 Hz · 120 ms, no stamp',stale:'60 Hz · 120 ms, stale stamp'}
    const counts=x=>Number.isInteger(x)?x:round(x,2)
    const flow=x=>[fraction(x.matchingCrests,x.count),fraction(x.matchingScores,x.count),round(x.interval.p05,2),round(x.interval.median,2),round(x.hold.median,2),fraction(x.interval.below1500,x.interval.count)]
    say('### How much time is there between presses?',
      'I reran both browser applications’ production audio and riding code with the six bundled songs on the library path and the other 15 files on the import path. The cold run in the main report analyzes every file as an import. In this experiment a matching replay requires equal total points, clean landings, perfect ratings and misses with the original input times.',
      table(['System','Same crests','Matching replay','Gap p05 (s)','Median gap (s)','Median hold (s)','Gaps under 1.5 s'],[['Previous release',...flow(old)],['Hybrid',...flow(current)]]),
      'The same reference actions were then shifted in time, randomly displaced or thinned out without reacting to the new trajectory. Ratios compare points to that version’s own unchanged controls. No boosts. The previous and revised courses have different numbers of available points. The two variation rows average four fixed seeds.',
      table(['Input change','Dives/min old → new','Points old → new','Clean old → new','Miss old → new','Near a crest old → new','New crossings ±70 ms'],
        Object.entries(controls).map(([k,name])=>{
          const x=old.trials[k],y=current.trials[k],both=(field,fmt=counts)=>fmt(x[field])+' → '+fmt(y[field])
          return [name,both('rate',n=>round(n)),both('ratio',n=>pct(n)),both('clean'),both('miss'),both('tip'),fraction(counts(y.within),counts(y.targets))]
        })),
      'At zero dives a song can finish without a score. A thinned sequence can leave the next jump poorly prepared. These examples show sensitivity to missing inputs, without finding an optimal minimum or predicting human scores.',
      '### Clock at the first displayed crossing',
      'The same application playback clock and physics ran against a controlled virtual audio device. The device reports an output timestamp 24 ms old, omits it or supplies a stale timestamp 800 ms old. Each value compares the first sampled frame with the board beyond the crest to the scheduled time on the simulated audible clock. The stall case adds 180 ms every 100th frame.',
      table(['Synthetic timing','Median old → new','p95 absolute old → new','Within 70 ms old → new','Lifts within 70 ms old → new'],
        Object.entries(modes).map(([k,name])=>{
          const x=old.frames[k],y=current.frames[k],both=fmt=>fmt(x)+' → '+fmt(y)
          return [name,both(z=>delta(z.first.median)),both(z=>round(z.first.p95,2)),both(z=>fraction(z.first.onTime,z.targets)),both(z=>fraction(z.lifts.onTime,z.arrivals))]
        })),
      'Times are milliseconds. Simulation step crossings can be closer than the first frame showing them. In this initial test a missing or stale timestamp left the game using the graph clock. The board could appear early by the audio queue length. These are engineering simulations. Physical speaker delay, browser timestamp error, compositor latency and device frame rates remain unmeasured. '+link('Protocol','scripts/research/input/PROTOCOL.md')+' · '+link('Results','reports/input.json')+'.')
    data.sensitivity={controls,modes,previous:old,game:current}
  }
  const clocks=optional('clock-probe')
  if(clocks){
    say('### What the browsers reported',
      'A second test ran an actual Web Audio context with a silent source on an isolated Linux virtual output. Each row represents one run. The game requests interactive mode. Playback is a comparison. The graph gap is the median difference between the context clock and the estimated output time after the same validity checks used in the original hybrid. Times are milliseconds.',
      table(['Engine','Request','Sample rate','Accepted stamps','Base latency','Output latency','Stamp age','Graph gap'],
        clocks.trials.flatMap(x=>x.trials.map(t=>[x.engine+' '+x.browser,t.hint,t.sampleRate,fraction(t.gap.valid,t.count),...[t.base,t.estimate,t.age,t.gap].map(y=>round(y.median,2))]))),
      'These APIs can disagree. Firefox reported a nonzero output latency and no median gap. WebKit returned times far enough in the future to trip the validity check. In that case the initial hybrid used the graph clock. A shared correction for all engines would have no basis in these readings. The test did not time a loudspeaker. '+link('Clock observations','reports/clock-probe.json')+'.')
    data.clocks=clocks
  }
  const endpoint=optional('output')
  if(endpoint){
    const rows=Object.entries(endpoint.engines).flatMap(([engine,s])=>['previous','game'].map(name=>({engine,name,...s[name]})))
    say('### Crossing time against an independent audio output before device adjustment',
      'A second test followed the first 42 seconds of each bundled course at browser animation-frame cadence. Both versions first loaded the complete recording normally. Only the playback buffer was then replaced with brief test signals at the scheduled crest times. A separate 48 kHz consumer timed the signals as they arrived through a private PulseAudio FIFO. The comparison uses the first browser callback at or beyond each crest. Negative means early. All times are milliseconds.',
      table(['Browser','System','Complete tracks','Matched / scheduled','Median','p95 absolute','Within 70 ms','Early','Typical callback interval','Worst p95 interval'],
        rows.map(({engine,name,verified,trials,scheduled,observed:x,medianFrame,worstP95})=>[engine,label[name],fraction(verified,trials),fraction(x.measured,scheduled),delta(x.median),round(x.p95,2),fraction(x.onTime,x.measured),x.early,round(medianFrame,2),round(worstP95,2)])),
      'The test counts missing and surplus signals separately. It scores only complete sequences, with no offset correction. Clock span error compares the 42.5 seconds between the two additional markers with elapsed time at the output. Sample error uses output frame numbers. Stalls include consumer delays longer than five milliseconds. Each diagnostic column reports the worst complete run.',
      table(['Browser','System','All signals received / expected','Cold crest times ±1 ms','Clock span error','Sample error','Accumulated stalls','Timer discrepancy¹'],
        rows.map(x=>[x.engine,label[x.name],fraction(x.pulses,x.signals),fraction(x.within1msOfCold,x.verified),round(x.drift,2),round(x.sampleDrift,2),round(x.virtualStall,2),round(x.hostWallChange,2)])),
      '¹ Difference of host real-time and monotonic elapsed time at the separate consumer. A small indicator replaces the 3D scene so software rendering speed does not dominate the clock test. This is a measurement of browser and virtual output behavior on one host. It cannot determine physical sound or display latency, actual GPU performance or a universal device correction. '+link('Procedure','scripts/research/output/PROTOCOL.md')+' · '+link('Per-crest measurements','reports/output.json')+'.')
    data.endpoint=rows.map(({recordings,...r})=>r)
  }
  const follow=optional('sync/output')
  if(follow&&endpoint){
    const labels={auto:'Automatic',adjusted:'From clicks'}
    const rows=Object.entries(follow.engines).flatMap(([engine,s])=>['auto','adjusted'].map(name=>({
      engine,name,setting:name==='auto'?0:s.setting,...s[name]})))
    const evidence=Object.entries(follow.engines).map(([engine,s])=>{
      const trace=s.calibration.at(-1),estimated=trace.residual.slice().sort((a,b)=>a-b)
      const mid=(estimated[5]+estimated[6])/2
      return {engine,tries:s.calibration.length,discarded:s.calibration.slice(0,-1).map(z=>fraction(z.markers.length,12)),
        pairs:estimated.length,median:mid,setting:s.setting,before:s.motivating.median,now:s.auto.observed.median,withSetting:s.adjusted.observed.median}
    })
    say('### Device timing and the optional adjustment',
      'The automatic clock checks whether the browser subtracted the same output latency from both coordinates of its timestamp. Projecting such a pair to the current frame would cancel the reported delay. If a pair is unusable, the game accepts a credible explicit output latency. Otherwise it keeps the graph clock. There are no browser names or device-specific corrections in the game.',
      'Before any song trials, the virtual listener compared separate test clicks with the first callback showing each flash. It applied the negative median to the nearest 5 ms, exactly once per browser. The adjustment stayed fixed for six recordings. Only the player can save a setting in the game. A positive value delays the picture. The listed values belong to this test machine only.',
      table(['Engine','Attempts','Incomplete onsets','Complete pairs','Test median','Adjustment','Earlier median','Auto median','Adjusted median'],
        evidence.map(z=>[z.engine,z.tries,z.discarded.join(' · ')||'—',z.pairs,...[z.median,z.setting,z.before,z.now,z.withSetting].map(delta)])),
      table(['Engine','Clock','Complete runs','Matched / scheduled','Median','Absolute p95','Within 70 ms','Early','Typical callback interval','Worst p95 interval'],
        rows.map(({engine,name,verified,trials,scheduled,observed:x,medianFrame,worstP95})=>[engine,labels[name],fraction(verified,trials),fraction(x.measured,scheduled),delta(x.median),round(x.p95,2),fraction(x.onTime,x.measured),x.early,round(medianFrame,2),round(worstP95,2)])),
      table(['Engine','Clock','All onsets','Cold crests ±1 ms','Clock span error','Sample error','Accumulated stalls','Timer discrepancy'],
        rows.map(x=>[x.engine,labels[x.name],fraction(x.pulses,x.signals),fraction(x.within1msOfCold,x.verified),round(x.drift,2),round(x.sampleDrift,2),round(x.virtualStall,2),round(x.hostWallChange,2)])),
      'Times are milliseconds. As above, each condition has one playback per recording. A missing or extra onset disqualifies that entire playback for matching. No latency is fitted to any song. '+(follow.timingPassed?'The timing goals fixed before the new runs were met.':'At least one timing goal was missed.')+' These estimates use an independent software endpoint and a small visual indicator. No listener was asked to tune the game. Actual displays and speakers can behave differently. '+link('Plan','scripts/research/output/sync/PROTOCOL.md')+' · '+link('Test clicks','scripts/research/output/sync/CALIBRATION.md')+' · '+link('Full timing results','reports/sync/output.json')+'.')
    data.deviceSync={rows:rows.map(({recordings,...r})=>r),evidence,checks:follow.checks,timingPassed:follow.timingPassed}
  }
  const compiled=optional('sync/bundle')
  if(compiled){
    assert.ok(compiled.sameAfterMovingPureMathDefinitions)
    say('### Scope of the playback update',
      'The original recording studies use their measured game version. During the release check, both builds emitted '+compiled.old.size+' bytes for the unminified browser benchmark. Moving one unchanged '+compiled.movedMathBlock.size+'-byte block of math definitions to the start made the code identical. This includes file analysis, course generation, the simulation and its workers. The last update changes playback and the interface. We did not repeat the full 98-recording study and the six meter excerpts for this update. See the '+link('release notes','scripts/research/output/sync/RELEASE.md')+' and '+link('code comparison','reports/sync/bundle.json')+'.')
    data.compiled=compiled
  }
  const repeated=optional('sync/equivalence')
  if(repeated){
    const sets={'latest-game':'Project recordings','quick':'Quick scan on the same recordings','archival-latest':'Archival jazz','stlouis-latest':'Archival blues','piano-final':'Bach piano','quartet-final':'String quartets','schubert-game':'Schubert','meter-game':'Meter excerpts'}
    const overview=Object.entries(repeated.collections).map(([k,t])=>[sets[k],t.tracks,round(t.seconds,2),t.crests,t.launches,fraction(t.completed,t.simulations)])
    say('### Do timing changes affect the music or course?',
      'The new browser release reanalyzed '+repeated.matched+' recordings and repeated '+repeated.quick+' with quick scan. Each recording went through the local file picker pipeline, preflight and ten scripted playthroughs. Every stored recording field except processing duration agreed exactly, including audio hashes, control times, courses, event labels, crest crossings, contacts and scores. The earlier metrics remain applicable to the new engine. The wall-clock tests above measure a different quantity.',
      table(['Collection','Agreements','Seconds','Crests','Lifts','Completed'],overview),
      link('Per-recording checksums','reports/sync/equivalence.json')+' · '+link('Comparison code','scripts/research/output/sync/equivalence.mjs')+'.')
    data.equivalence={matched:repeated.matched,quick:repeated.quick,overview,completed:repeated.completed}
  }
  const capture=optional('capture')
  if(capture){
    assert.equal(capture.frames,sum(capture.clips,c=>c.telemetry.verifiedFrames))
    say('### Gameplay footage',
      'The six chapters use the real browser game, with scripted controls and stepped time at 30 frames per second. The score was checked during capture. I replayed every frame against the released implementation, including board height and water contact. The final film was then decoded and compared to the source pictures and Web Audio. These tests check fidelity, without estimating real-world frame rate.',
      table(['Chapter','From','Frames replayed','Score','Contact','Dive','Max position error¹','Audio lag L / R²','Audio correlation L / R','Video offset³'],
        capture.clips.map(({chapter,telemetry:t,channelCheck:c,errorsByFrameOffset:v})=>[chapter,t.from+' s',t.verifiedFrames,t.correctScore,t.correctGround,t.correctControl,round(Math.max(t.maxDx,t.maxDy,t.maxHeightError),6),c.map(x=>x.lagSamples).join(' / '),c.map(x=>round(x.correlation,4)).join(' / '),Object.keys(v).sort((a,b)=>v[a]-v[b])[0]])),
      '¹ Maximum absolute difference in world coordinates or clearance above water. ² Samples at 48 kHz, excluding chapter fades. ³ Best grayscale frame alignment over a ±3-frame search, excluding the added captions. '+link('Checks and chapter metadata','reports/capture.json')+'.')
    data.capture={frames:capture.frames,seconds:capture.seconds,chapters:capture.clips.map(c=>c.chapter)}
  }
  const comparison=optional('camera')
  if(comparison){
    const checked=[read('clips/earlier-replay'),read('clips/current-replay')]
    assert.ok(checked.every(t=>t.match && t.correctScore===comparison.frames && t.correctControl===t.correctGround && t.verifiedFrames===t.correctGround))
    assert.equal(checked[0].sha256,checked[1].sha256)
    assert.ok(comparison.panels.every(c=>c.matchingCaptions===comparison.frames && c.verifiedFrames===comparison.frames))
    say('### Matched passage in the comparison film',
      'Both panels follow Sol through seconds 10–19 of Afterglow with the same control strategy. The ribbon shows each press sampled at 60 Hz. The Dive or Glide caption follows the visible game state at 30 Hz. A brief tap entirely between pictures still counts in the ribbon. These are scripted examples, so five presses and two presses describe just this clip.',
      table(['Panel','Presses','Frames replayed','Correct captions','Max cursor error (px)','Worst picture MAE¹','Frame offset'],
        comparison.panels.map(c=>[c.version,c.presses,c.verifiedFrames,c.matchingCaptions,round(c.maxCursorErrorPx,2),round(c.worstFrameMAE,2),Object.keys(c.errorsByFrameOffset).sort((a,b)=>c.errorsByFrameOffset[a]-c.errorsByFrameOffset[b])[0]])),
      '¹ Compared with the original 1280 × 720 game captures reduced to 160 × 90 grayscale. Average absolute difference in 8-bit levels for the worst frame. The audio follows the lower panel. Its left and right channel offsets were '+comparison.channels.map(x=>x.lagSamples).join(' and ')+' samples at 48 kHz. '+link('Film checks','reports/camera.json')+' · '+link('Control logs','reports/clips')+'.')
    data.comparison=comparison
  }
  if(flights){
    say('### Matched launch experiment',
      'Both releases generated their own terrain for '+flights.count+' identical synthetic musical charts. Pair by chart ID, launch ordinal and controller. The table uses completed flights present in both versions. Every dive policy starts with the same approach, then varies the in-flight response.',
      table(['Flight inputs','Pairs','Near crest old → new','Uphill old → new','Middle of face old → new'],
        Object.entries(flights.paired).map(([k,x])=>[flights.definitions[k],x.count,...['top','uphill','middle'].map(m=>x.previous[m]+' → '+x.current[m])])),
      'Middle means '+flights.middle+'. The assisted flight path gives a deliberately broad safe range. Correct dive timing and board angle still affect perfect landings and points. '+link('Launch data','reports/liftoff.json')+'.')
    data.launches=flights.paired
  }
  say('## Safety adjustments and sacrificed musical events',
    'A geometry guard limits dimensions while building the first course. Smoothing is a separate retry after a failed simulation. A fallback can suppress dramatic launches. A regular clock can replace unverified wave times. These counts distinguish first-pass decisions from later safety interventions.',
    table(['Version','Courses','First-pass guarded','Adjusted waves','Operations','Retried','Smoothing 1 / 2','Regular clock','Fallback','Dropped lifts'],
      [...Object.entries(S).map(([v,s])=>{const p=s.gameplay,z=p.safeguards
        return [label[v],p.count,z.guardedCharts,fraction(z.guardedWaves,p.crests),sumGuards(z),z.retried,z.smoothing[1]+' / '+z.smoothing[2],z.regularGrid,z.fallback,z.suppressed]}),
        ...(stress?[['Synthetic stress',stress.total,stress.guardedCharts,fraction(stress.distinctAdjustedWaves,stress.waves),sumGuards(stress),stress.total-stress.attempts[0],stress.smoothing[1]+' / '+stress.smoothing[2],stress.regularGrid,stress.fallback,stress.suppressed]]:[])]),
    'The hybrid applied '+Object.entries(g.guards).map(([k,n])=>n+' '+({heightChange:'height-change',pace:'pace',width:'width',slope:'slope'}[k]||k)).join(', ')+' limits. Multiple limits can affect a single wave.',
    table(['Detected landmark','Count','Within 70 ms','70–320 ms','Farther away','Lost on retry'],
      Object.entries(fresh.byType).map(([kind,t])=>[kind,t.total,t.aligned,t.shifted,t.unpaired,t.sacrificed])),
    'These are distances from each internally detected landmark to the nearest final crest, so coincident landmarks can share a crest. Independent event scores above require one-to-one matches. Fewer waves leave many bars and shorter phrases without a dedicated crest. They still feed the water, lighting and particle effects.')
  const omissions=fresh.outliers.filter(x=>x.type!=='phrase'||x.lost)
  if(omissions.length)say('### Significant landmarks more than 70 ms from a crest',
    table(['Track','Event','At (s)','Nearest crest minus cue (s)','Cause'],
      omissions.map(x=>[x.key,x.type,round(x.time,3),(x.delta>0?'+':'')+round(x.delta,3),x.lost?'Course revision':'Initial spacing / priority'])))
  say('The '+link('machine-readable report','reports/validation.json')+' includes every unpaired phrase in gameplay.outliers. All bars, guard operations and initial offsets are in '+link('game.json','reports/game.json')+'.')
  if(stress){
    say('### Unusual inputs and synthetic stress',
      'A deterministic generator created '+stress.total+' synthetic charts with uneven cue spacing, varying meters, pitch changes and wide energy contrasts. It measured '+stress.crossings+' moving crest crossings and '+stress.landings+' scored landings. Maximum absolute crossing error was '+round(1000*stress.maxError,2)+' ms. '+stress.failed.length+' courses failed. This checks the generator over a finite sample. No inference accuracy is implied. '+link('Stress output','reports/stress.json')+'.')
    data.stress=stress
  }
  const allCourses=optional('all-courses')
  if(allCourses){
    const rows=Object.entries(allCourses.groups)
    const {previous:old,game:current,differences:d}=allCourses.groups['All recordings']
    const tally=g=>Object.values(g.byType).reduce((s,z)=>s+z.sacrificed,0)
    const trajectory=rows.map(([name,{previous:p,game:r,differences:v}])=>[
      name,r.count,round(r.seconds/60),round(p.results.apex.rate),round(r.results.apex.rate),v.lower,
      fraction(r.results.apex.smooth,r.results.apex.smooth+r.results.apex.miss),fraction(r.results.apex.clock.onTime,r.results.apex.targets),
      round(r.results.apex.clock.max,2),fraction(r.finished,r.trials)])
    const safeguards=rows.map(([name,{game:r}])=>[name,r.neutral,fraction(r.limits.guardedWaves,r.crests),r.limits.retried,
      r.limits.fallback,r.limits.suppressed,tally(r),fraction(r.earlyTopLift,r.results.early.lifts.count)])
    const names={bar:'Bars',phrase:'Phrases',section:'Sections',arrival:'Arrivals',release:'Releases',lift:'Launches'}
    const decisions=Object.entries(current.byType).map(([k,x])=>[names[k],x.total,x.aligned,x.shifted,x.unpaired,x.sacrificed])
    const summaryText='The same '+allCourses.files+' recordings went through both versions. The reference controller used fewer presses on '+d.lower+', the same number on '+d.equal+' and more on '+d.higher+'. '+current.finished+' of '+current.trials+' new runs finished. The chart tests include uncertain music on a neutral grid. All results in this comparison use the full analysis.'
    const inputText='The median interval between presses rose from '+round(old.gaps.median,2)+' to '+round(current.gaps.median,2)+' seconds. Intervals under 1.5 seconds fell from '+old.gaps.short+' of '+old.gaps.count+' to '+current.gaps.short+' of '+current.gaps.count+'. Exactly 1.5 seconds occurred '+old.gaps.equal+' and '+current.gaps.equal+' times respectively. Equality uses a tolerance of ten nanoseconds for floating-point arithmetic.'
    const clockText='For '+current.results.apex.clock.measured+' moving crests after the start, the signed median board error was '+round(current.results.apex.clock.median,2)+' ms compared with '+round(old.results.apex.clock.median,2)+' ms on the earlier courses. This is measured in simulation time against the generated layout.'
    const earlyText='With the early-dive policy, '+old.earlyTopLift+' of '+old.results.early.lifts.count+' launch landings were near a crest in the previous release, compared with '+current.earlyTopLift+' of '+current.results.early.lifts.count+' now. Each version chose its own launch points. These are different sets of landings. The controlled launch test uses shared musical transitions.'
    say('### Complete release comparison across recordings',
      summaryText,inputText,clockText,
      'These tables pool only physics and course decisions. The references for musical timing differ by collection. The last row is weighted by duration for input rates and by individual crossings for timing. The long classical performances contribute most of the time. This set should not be treated as a sample of the typical player’s music library.',
      table(['Set','Files','Minutes','Old dives/min','New dives/min','Files with fewer dives','Clean landings','Crests ±70 ms','Worst ms','New runs'],trajectory),
      table(['Set','Neutral grids','Adjusted waves','Retried','Fallback','Suppressed lifts','Lost events','Early near-top after lift'],safeguards),
      earlyText,
      table(['Internal cue','Detected','Within 70 ms','70–320 ms','Farther away','Lost on revision'],decisions),
      'The original planner intentionally leaves many cues without their own crest. Loss on revision counts a removed event or an initially aligned event displaced by a subsequent safety pass. Adjacent cues can share a crest. '+link('Per-track adjustments, off-grid phrases, major cues and every loss','reports/all-courses.json')+'.')
    data.courses={summaryText,inputText,clockText,earlyText,trajectory,safeguards,decisions}
  }
  const pace=optional('press')
  if(pace){
    const p=pace.policies,q=pace.facts
    const names={reference:'Reference',close:'Skip first of close pair',brief:'Skip brief holds'}
    const policy=key=>names[key]||('At least '+key.slice(3)+' s')
    const scores=Object.entries(p).map(([k,r])=>[policy(k),r.presses,round(r.rate,2),round(r.minGap,2),
      pct(r.held),pct(r.fraction),pct(r.median),pct(r.p10),r.worse,r.better])
    const riding=Object.entries(p).map(([k,r])=>[policy(k),r.songs,r.smooth,r.perfect,r.miss,r.landings,r.tip,r.lifts,
      fraction(r.within70,r.scheduled),round(r.worst,2)])
    const details=pace.affected.map(r=>[r.set,r.id,round(r.start,3),round(r.gapMs,1),round(r.holdMs,1),
      round(r.launch,3),r.after-r.previous,r.perfect,r.miss])
    const overview='There were '+q.under+' intervals strictly below 1.5 s and '+q.equal+' ties at exactly 1.5 s. Omitting the earlier press in each pair changed the score on '+(p.close.worse+p.close.better)+' recordings. '+p.close.better+' improved and '+p.close.worse+' lost points. These are measurements of fixed button schedules. They do not measure a person’s reaction time or establish a minimum number of presses.'
    const rule='The next test removes '+q.brief+' holds shorter than 200 ms, excluding the last hold in each song because the ending could cut it short. '+q.briefWithLaunch+' of those holds overlapped an automatic launch. Each following row also keeps a minimum gap between presses. Surviving presses and releases keep their exact times.'
    const correct='All '+pace.recordings+' cold browser loads reproduced the released beat times, crests and automatic launch decisions. Replaying the original presses reproduced each reference score, miss count and clean landing count. Every scenario uses the actual moving course. The score columns report the pooled share of reference points and the per-song median and tenth percentile.'
    say('### Do the fastest presses contribute?',overview,rule,correct,
      table(['Press rule','Dives','Per min','Min gap (s)','Held','Points','Median','p10','Worse','Better'],scores),
      table(['Press rule','Completed','Clean','Perfect','Misses','Contacts','Near crest','Lifts','Crests ±70 ms','Worst ms'],riding),
      'A contact includes an unscored landing. The last three columns measure launch count and timing of the board against the generated layout. A release can lead into a clean glide without a scored landing.',
      table(['Set','Recording','First press (s)','Gap ms','Hold ms','Lift (s)','Points change','Perfect change','Miss change'],details),
      'The last table covers every affected recording. The score change compares omission of the first press against the complete sequence. '+link('Protocol','scripts/research/input/press/PROTOCOL.md')+' · '+link('Measurements','reports/press.json')+'.')
    data.press={scores,riding,details,overview,rule,correct}
  }
  const decoders=optional('decoders')
  if(decoders){
    say('## MP3 timing across browser engines',
      'I measured cross-correlation with the first four seconds of a local FFmpeg reference at 48 kHz. A positive offset means the browser retained extra samples at the start. Only tagged MPEG-1 Layer III streams with a matching full padded frame count are trimmed. Silence is never used to detect padding.',
      table(['Engine','File','Native samples late','Native delay','Corrected samples late','Correlation','Corrected duration'],
        decoders.flatMap(r=>Object.entries(r.tracks).map(([k,x])=>[r.engine+' '+r.browser,k,x.native.offset.samples,round(x.native.offset.ms,2)+' ms',x.game.offset.samples,round(x.game.offset.correlation,5),round(x.game.duration,5)+' s']))),
      'This measures the decoded file clock. It excludes speaker delay, display latency and touch response. '+link('Measurements','reports/decoders.json')+'.')
    data.decoders=decoders
  }
  if(browser){
    const engines=[browser,optional('sync/browser-firefox')||optional('browser-firefox'),optional('sync/browser-webkit')||optional('browser-webkit')].filter(Boolean)
    say('## Browser checks',
      'Playwright exercised the production and single-file builds. Touch checks use a phone viewport with emulated touch and software WebGL. They do not measure physical handset performance or speaker latency.',
      table(['Engine','Mode','Adjustment in ms','Requests¹','Library path','Local path','Review','Errors','Rejected requests'],
        engines.flatMap(x=>x.report.map(r=>[(x.engine||'chromium')+' '+x.browser,r.kind,r.syncMs??0,r.requests,r.home.path,r.local.path,r.review?'Passed':'—',r.errors.length,r.rejected.length]))),
      '¹ HTTP requests seen by the isolated local route handler, including the page. Standalone checks allow no external traffic. Chromium and Firefox also disable the network after loading the HTML. Playwright’s WebKit offline switch disables local file and Blob reads as well, so WebKit uses the route restriction alone. Firefox and WebKit use a local virtual audio output. These Linux builds are distinct from the native iOS browser.',
      'The touch test disables WebAssembly for the local upload to verify the spectral fallback. The unavailable-output test holds audio startup in a suspended state, exercises the voluntary muted ride and then replays with audio available. The review test checks the actual ride trace, the independent reference, and return to the same score. Desktop profiles check exported data.')
    data.browser=browser
    data.browsers=engines
  }
  const panels=['chromium','firefox','webkit'].map(k=>optional('sync/panel-'+k)).filter(Boolean)
  if(panels.length){
    data.panels=panels
    const yn=b=>b?'Passed':'Failed'
    say('### The listening control',
      'The single-file game opens the sync panel from Help. The test starts and stops the local signal with the game muted, saves a change, cancels another, resets to automatic timing and checks reduced motion. Widths include portrait and landscape phone sizes.',
      table(['Engine','Sizes','Requests','Test clicks','Save','Cancel','Mute retained','Reset','Keys','Reduced motion','Errors'],
        panels.map(z=>[z.engine+' '+z.version,z.checks.length,z.requests,...[z.tick,z.save,z.discard,z.mute,z.reset,z.keyboard,z.reduced].map(yn),z.errors.length])))
  }
  const offline=['chromium','firefox','webkit'].map(k=>optional('sync/offline-'+k)||optional('offline-'+k)).filter(Boolean)
  if(offline.length){
    const yes=x=>x?'Yes':'No'
    say('### Save offline and reopen',
      'With a clean browser profile, I deliberately damaged one neural weight file during the first download. I then retried with the intact build, closed the server and opened a fresh page. The test switched tracks, imported a temporary file, finished a ride, checked its review and removed the offline copy. Cache inspections compared the asset list before and after the import.',
      table(['Engine','Offline files','Tracks','Corrupt model rejected','Server stopped','Ride and review','Upload cached','Removed','Errors','External requests'],
        offline.map(x=>[x.engine+' '+x.browser,x.cached,x.tracks,yes(x.damagedRejected),yes(x.serverClosed),yes(x.completed&&x.review),yes(x.uploadCached),yes(x.removed),x.faults.length+x.denied.length,x.external.length])),
      'The test covers a saved copy in the same profile. A browser can later reclaim storage. The standalone HTML keeps everything required for the six original tracks in one file. '+link('Test script','scripts/offline-test.mjs')+'.')
    data.offline=offline
  }
  say('## Reproduce the checks',
    'Run the commands in '+link('README.md','README.md')+' using the included recordings. For the article comparisons, sources, exact model versions and calibration procedure see '+link('RESEARCH.md','RESEARCH.md')+'. The source archive includes results and the replay scripts. External reference corpora, personal uploads and third-party recordings are excluded.')
  mkdirSync('reports',{recursive:true})
  writeFileSync('reports/validation.json',JSON.stringify(data,null,2)+'\n')
  writeFileSync('VERIFICATION.md',sections.join('\n\n')+'\n')
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url))writeReport()
