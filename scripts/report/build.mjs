/** Draw the offline interactive report from gameplay evidence only.
 * No recording data, user filenames or absolute paths are embedded. */
import { readFileSync as file,writeFileSync as save,readdirSync as ls } from 'node:fs'
import { strict as assert } from 'node:assert'
import { resolve } from 'node:path'
import { boostGrade } from '../../src/physics.ts'
const out=process.argv[2]||'../Sundrift-Results.html'
const src='scripts/report/'
const read=p=>file(p,'utf8')
const report=k=>JSON.parse(read('reports/'+k+'.json'))
const dataset=report('validation')
const example=report('timing/example')
assert.equal(example.title,'Afterglow')
assert.equal(example.recording,report('game').data.tracks.afterglow.audioSha256)
assert.equal(example.analysis.duration,105)
const pack={systems:dataset.systems,piano:dataset.piano,jazz:dataset.jazz,activation:dataset.activation,sensitivity:dataset.sensitivity,
  blues:dataset.blues,quartet:dataset.quartet,subdivision:dataset.subdivision,measures:dataset.measures,stages:dataset.stages,continuity:dataset.continuity,
  signals:dataset.signals,odd:dataset.odd,fugue:dataset.fugue,sonata:dataset.sonata,decoders:dataset.decoders,browsers:dataset.browsers,offline:dataset.offline,piecewise:dataset.piecewise,
  clocks:dataset.clocks,endpoint:dataset.endpoint,phase:dataset.phase,contour:dataset.contour,schubert:dataset.schubert,
  detector:dataset.detector,comparisons:dataset.comparisons,launches:dataset.launches,courses:dataset.courses,press:dataset.press,
  launchNames:report('liftoff').definitions,stress:dataset.stress,traces:{},missing:{},example}
for(const system of ['previous','game','quick']){
  const rows=report(system!=='previous'&&dataset.equivalence?'sync/'+system:system).data.tracks
  const summary=dataset.systems[system]
  assert.equal(summary.gameplay.count,21)
  const details=pack.traces[system]={}
  const missing=pack.missing[system]=[]
  const round=d=>+d.toFixed(7)
  for(const sample of summary.gameplay.perSong){
    const row=rows[sample.key]
    assert.ok(/^[-a-z]+$/.test(sample.key))
    assert.ok(row.path.startsWith('tests/')||row.path.startsWith('assets/'))
    assert.equal(sample.crests,row.crests.length)
    const goals=row.crests.slice(1).map(round)
    const runs={}
    for(const [name,r] of Object.entries(row.policies)){
      const crossed=r.crossings.slice(1).map(round)
      assert.ok(crossed.length<=goals.length&&crossed.length>0)
      runs[name]=crossed
    }
    details[sample.key]={goals,runs,seconds:row.duration}
    for(const p of row.links)if(Math.abs(p.delta)>.07)missing.push([sample.key,p.type,round(p.time),round(p.delta),p.removed])
  }
}
if(dataset.deviceSync){
  const init=report('output').engines,next=report('sync/output').engines
  const samples={}
  for(const [browser,old] of Object.entries(init)){
    const current=next[browser]
    samples[browser]=[old.previous,old.game,current.auto,current.adjusted].map(r=>{
      assert.equal(r.recordings.length,6)
      const series=r.recordings.map(s=>{
        assert.equal(s.err.length,s.full?s.schedule.length:0)
        return {key:s.key,full:s.full,times:s.schedule,errors:s.err.map(x=>+x.toFixed(5))}
      })
      assert.equal(series.reduce((a,x)=>a+x.errors.length,0),r.observed.measured)
      return series
    })
  }
  pack.sync={...dataset.deviceSync,samples,panels:dataset.panels,agreement:dataset.equivalence}
}
const data=(name,type)=>'data:'+type+';base64,'+file(name).toString('base64')
pack.handling={
  before:report('riding/handling-v1'),after:report('riding/handling-v2'),stress:report('riding/stress'),
  worlds:JSON.parse(read('assets/worlds.json')).map((w,i)=>{
    const id=w.title.toLowerCase().replaceAll(' ','-')
    assert.equal(report('riding/handling-v2').tracks[id].bpm,w.bpm)
    return {...w,id,image:data('assets/scene-'+i+'.webp','image/webp')}
  })
}
// Sample the shipped grading function rather than maintaining a second
// set of window constants in the report. Values are fractions of a beat.
const windows={}
for(let bpm=28;bpm<=224;bpm++){
  const period=60/bpm
  const grades=['perfect','great','good','offbeat']
  windows[bpm]=Object.fromEntries(grades.slice(0,3).map((grade,index)=>{
    let low=0,high=.5
    for(let i=0;i<32;i++){
      const mid=(low+high)*.5
      const result=boostGrade({mode:'beat',period,lock:1,distance:period*mid})
      if(grades.indexOf(result)<=index)low=mid
      else high=mid
    }
    return [grade,Number(low.toFixed(8))]
  }))
}
const project=report('timing/project')
const extended=ls('reports/timing').includes('benchmark.json')?report('timing/benchmark'):project
for(const part of ['development','diagnostic','builtIn','project'])assert.deepEqual(extended.groups[part],project.groups[part])
const pulseSets=extended===project?['project']:['project','archival','blues','bach','quartets','schubert']
const pulseRuns=pulseSets.map(k=>extended.groups[k].after)
assert.equal(pulseRuns.reduce((n,x)=>n+x.songs,0),extended===project?21:98)
assert.equal(pulseRuns.reduce((n,x)=>n+x.controllers,0),extended===project?210:980)
const transfers=Object.fromEntries(pulseSets.map(k=>{
  const rows=Object.values(extended.tracks).filter(r=>r.group===k&&r.new.match)
  const diff=rows.map(r=>r.new.match.beat.f1-r.old.match.beat.f1)
  const better=diff.filter(x=>x>1e-9).length,worse=diff.filter(x=>x< -1e-9).length
  assert.equal(extended.groups[k].after.scored,diff.length)
  return [k,{better,worse,same:diff.length-better-worse}]
}))
pack.pulse={windows,transfers,groups:extended.groups,steps:report('timing/steps').steps,
  tracks:Object.fromEntries(pack.handling.worlds.map(w=>[w.id,project.tracks[w.id].new]))}
const font=prefix=>data('dist/assets/'+ls('dist/assets').find(k=>k.startsWith(prefix)),'font/woff2')
const license=['@fontsource-variable/outfit','@fontsource/saira'].map(x=>read('node_modules/'+x+'/LICENSE')).join('\n')
const inserts={FONTMAIN:font('outfit-'),FONTIMPACT:font('saira-'),LOGOTYPE:data('assets/sundrift.svg','image/svg+xml'),
  HEROART:data('assets/dusk.webp','image/webp'),RUNDATA:JSON.stringify(pack).replaceAll('<','\\u003c')}
const html=read(src+'index.html').replace('INLINEJS',()=>read(src+'output.js')+'\n'+read(src+'ui.js')+'\n'+read(src+'review.js')+'\n'+read(src+'handling.js')+'\n'+read(src+'pulse.js')).replace('INLINECSS',()=>read(src+'style.css'))
  .replace(new RegExp(Object.keys(inserts).join('|'),'g'),s=>inserts[s])
assert.ok(!html.includes('/workspace/')&&!html.includes('audio/mpeg'))
save(out,html+'\n<!--\n'+license+'\n-->')
console.log('Wrote '+resolve(out)+' · '+Buffer.byteLength(html)+' bytes')
