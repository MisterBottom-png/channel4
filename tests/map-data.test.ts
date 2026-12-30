import { test } from 'node:test'
import { strict as assert } from 'node:assert'
import { impulseSequence } from './helpers.ts'
import { examples,ledger,ledgers } from '../src/map-ledger.ts'
import { mapData, serializeMap, reportTitle } from '../src/map-data.ts'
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
  assert.equal(d.analysis.beats.length,chart.tempo.length)
  assert.deepEqual(d.analysis.plan,chart.plan&&JSON.parse(JSON.stringify(chart.plan)))
  assert.equal(d.analysis.listening.events.length,rows.length)
  assert.equal(d.analysis.plan.reference.releases.length,ledger(chart,'splits')!.rows.length)
})
