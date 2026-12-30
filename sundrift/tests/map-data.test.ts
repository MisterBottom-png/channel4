import { test } from 'node:test'
import { strict as assert } from 'node:assert'
import { impulseSequence } from './helpers.ts'
import { examples,ledger,ledgers } from '../src/map-ledger.ts'
import { mapData, serializeMap, reportTitle } from '../src/map-data.ts'
import { instrumentReport } from '../src/map-instruments.ts'
import { instruments, type Lane, type Parts } from '../src/music/parts.ts'
import type { Transient } from '../src/music/transients.ts'
import { alignment } from '../src/audit.ts'
import { preflight } from '../src/prepare.ts'
import type { Track } from '../src/sound.ts'

test('A v5 local report keeps the verified route, skips debug buffers and redacts the filename',()=>{
  const chart=preflight(impulseSequence(144,14,true))
  const track={chart,local:true,title:'private user/my song',audio:{path:'private user'},id:'private user'} as unknown as Track
  const story=chart.listening.story
  assert.equal(reportTitle({title:'Afterglow',local:false}),'Afterglow')
  const rows=ledger(chart,'moves')!.rows
  assert.equal(rows.length,story.events.length)
  for(const key of Object.keys(ledgers))assert.ok(ledger(chart,key))
  for(const a of examples(chart))assert.ok(a.time>=0&&a.time<chart.duration)
  const raw=serializeMap(mapData(track,alignment(chart)))
  assert.doesNotMatch(raw,/private user|"seed"|"scenerySeed"|"chroma":\[|"spectrum"|"fingerprint"|"affinity"|"experimental"|NaN/)
  const d=JSON.parse(raw)
  assert.equal(d.title,'Local track')
  assert.equal(d.version,5)
  const {instruments:report,listening}=d.analysis
  assert.equal(report.version,1)
  assert.deepEqual(Object.keys(report.summary),instruments)
  assert.equal(report.profile,chart.listening.layers.parts.profile)
  assert.equal(report.events.filter((e:{source:string})=>e.source==='transients').length,listening.transients.length)
  assert.equal(report.events.filter((e:{source:string,status:string})=>e.source==='parts'&&e.status==='detected').length,listening.parts.length)
  assert.equal(report.events.length,chart.listening.layers.transients.length+chart.listening.layers.parts.entries.length)
  for(const item of listening.events)if(['transients','parts'].includes(item.source)){
    const input=report.events.find((e:{source:string,origin:number})=>e.source===item.source&&e.origin===item.origin)
    assert.equal(input?.peak,item.peak)
  }
  assert.equal(d.analysis.beats.length,chart.tempo.length)
  assert.deepEqual(d.analysis.plan,chart.plan&&JSON.parse(JSON.stringify(chart.plan)))
  assert.equal(d.analysis.listening.events.length,rows.length)
  assert.equal(d.analysis.plan.reference.releases.length,ledger(chart,'splits')!.rows.length)
})

test('Instrument JSON keeps simultaneous hits, source links and unconfirmed activity separate',()=>{
  const parts:Parts={profile:'temporal',experimental:null,affinity:new Uint8Array(0),
    lanes:instruments.map((instrument):Lane=>({instrument,confidence:new Uint8Array(25),
      onset:new Uint8Array(25),sustain:new Uint8Array(25).fill(153),prominence:new Uint8Array(25),threshold:150})),
    entries:[
      {instrument:'vocals',start:0,peak:.21,end:.85,attack:.55,support:.91,strength:.89,confirmed:false},
      {instrument:'piano',start:.06,peak:.27,end:.62,attack:.29,support:.43,strength:.27,confirmed:false},
      {instrument:'bass',start:.16,peak:.4,end:.78,attack:.62,support:.96,strength:.84,confirmed:true}
    ]}
  const transients:Transient[]=(['impact','strike','tick'] as const).map(kind=>
    ({kind,start:.395,peak:.4,end:.46,spread:.01,strength:.9,evidence:.81}))
  const result=instrumentReport({parts,transients,hz:25,detail:'shared'},1)
  assert.deepEqual(result.events.map(q=>q.instrument),['vocals','piano','kick','snare','cymbals','bass'])
  assert.deepEqual(result.events.map(q=>q.status),['tentative','tentative','detected','detected','detected','detected'])
  assert.equal(result.events[5].origin,2)
  assert.equal(result.events[2].confidence,.81)
  assert.equal(result.events[5].confidence,.96)
  assert.ok(result.events.every(q=>q.sustain===.6))
  assert.equal(result.summary.vocals.detected,0)
  assert.equal(result.summary.vocals.tentative,1)
  assert.equal(result.summary.snare.detected,1)
  assert.equal(result.summary.guitar.available,true)
  assert.ok(!JSON.stringify(result).includes('"lanes"'))
  const fallback=instrumentReport({parts:{...parts,profile:'acoustic',entries:[]},transients,hz:25,detail:'acoustic'},1)
  assert.equal(fallback.events.length,3)
  assert.equal(fallback.summary.guitar.available,false)
  assert.equal(fallback.summary.kick.available,true)
})
