/** Reject stale built-in activations before creating either package.
 * Generate proof only by running cache-verify against actual decoded PCM. */
import {readFileSync as file} from 'node:fs'
import {createHash} from 'node:crypto'
import {strict as assert} from 'node:assert'
import {harmonicPolicy,legacyPolicy} from '../src/music/model-policy.ts'
import {activityModel} from '../src/music/recognition.ts'
import {pairedModel} from '../src/music/form-local.ts'
import {unpackForm} from '../src/music/form-context.ts'
import {attach} from '../src/drums/ghost/duet.ts'
const sha=data=>createHash('sha256').update(data).digest('hex')
const digest=path=>sha(file(path))
const json=path=>JSON.parse(file(path))
export function verifyEngine(){
  const proof=json('engine/guide-3.4.json')
  const baseline=json('engine/library.json')
  assert.equal(proof.input,'gapless-48k-phase-v2')
  const protectedSources=['engine/library.json','engine/library.bin','src/music/tiles.ts','src/music/mp3.ts','src/math.ts',...Object.keys(baseline.engine)]
  assert.deepEqual(Object.keys(proof.sources).sort(),protectedSources.sort())
  for(const path of protectedSources)assert.equal(digest(path),proof.sources[path],'Run uncached verification after changing '+path)
  const data=file('engine/library.bin')
  assert.equal(sha(data),baseline.hash)
  let index=0
  assert.equal(proof.entries.length,baseline.entries.length)
  for(const [i,row] of proof.entries.entries()){
    const original=baseline.entries[i]
    for(const k of Object.keys(original))assert.equal(original[k],row[k])
    const audio=file('assets/'+original.name)
    assert.equal(audio.length,row.bytes)
    assert.equal(sha(audio),row.sha256,'Audio changed for '+row.name)
    assert.equal(row.length,1+Math.floor(Math.round(row.frames*147/320)/441))
    assert.equal(row.index,index)
    index+=row.length*2
    assert.equal(sha(data.subarray(row.index*4,index*4)),row.evidenceSHA256)
  }
  assert.equal(index*4,data.length)
  const bytes=file('engine/detector.json')
  assert.equal(bytes.length,8568)
  assert.equal(sha(bytes),'c62159836b104b69fe7dd3199ee7384483e8aa369029a4d3c9dbaea12724ae38')
  const detector=JSON.parse(bytes)
  assert.equal(sha(Buffer.from(detector.data,'base64')),detector.digest)
  attach(detector)
  const legacy=json('engine/structure.json')
  assert.ok(legacyPolicy(legacy),'Invalid section operating point')
  unpackForm(legacy)
  pairedModel(json('engine/contexts.json'))
  assert.ok(harmonicPolicy(json('src/music/boundary.json')),'Changed harmonic block model')
  const family=json('engine/family.json')
  assert.equal(family.version,1)
  assert.equal(family.weights.length,30)
  const raw=Buffer.alloc(120)
  for(const [i,x] of family.weights.entries()){
    assert.ok(Number.isFinite(x))
    raw.writeFloatLE(x,4*i)
  }
  assert.equal(sha(raw),family.digest)
  const activity=json('engine/instruments.json')
  assert.equal(digest('engine/timbre.wasm'),activity.model.kernel)
  assert.deepEqual(Buffer.from(activity.model.program,'base64'),file('engine/timbre.wasm'))
  activityModel(activity,true)
  return proof
}

export const credits=`Sundrift offline analysis
Beat This! small0 by Foscarin, Schlüter and Widmer. Code and published weights under MIT.
The training recordings are not part of this package. The built-in recordings were made for Sundrift with Sound.
Harmonic changes, function and recurrence models used CC0 McGill Billboard numeric descriptors and labels.
The activity model used generated signals and CC0 isolated sounds from Versilian Studios VSCO 2 CE and FreePats.
No sample banks, test recordings or user data are included.
The transient head used Sundrift generated signal controls. No imported recordings were used to fit it.`
