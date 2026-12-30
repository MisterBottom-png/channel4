/** Reject stale built-in activations before creating either package.
 * Generate proof only by running cache-verify against actual decoded PCM. */
import {readFileSync as file} from 'node:fs'
import {createHash} from 'node:crypto'
import {strict as assert} from 'node:assert'
import {hitPolicy,harmonicPolicy,legacyPolicy} from '../src/music/model-policy.ts'
import {activityModel} from '../src/music/recognition.ts'
import {pairedModel} from '../src/music/form-local.ts'
import {unpackForm} from '../src/music/form-context.ts'
import {parameters} from '../src/music/integrity.ts'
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
  const hits=json('engine/hits.json')
  const weights=Buffer.from(hits.data,'base64')
  assert.equal(sha(weights),hits.digest)
  assert.equal(weights.length,1266)
  assert.ok(hitPolicy(hits),'Unknown attack operating points')
  parameters(hits.data,hits.digest,633)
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

const version='060b1798a49f043a6ba7b077a31d805cb300a15a'
export function models(){
  const cache=verifyEngine()
  const common={source:version,code:'Sundrift project. No additional code grant implied.',
    parameters:'None',training:'No trained parameters',credit:'Sundrift',frontend:cache.input}
  const pretrained={credit:'Foscarin, Schlüter & Widmer, ICP, JKU Linz. https://github.com/CPJKU/beat_this',
    parameters:'MIT. See engine/Beat-This-LICENSE.txt. Weight license does not convey rights to training recordings.',
    training:'Released small0.ckpt (SHA256 6074be2c4d490c5f6101fcc374a1ec72ae93456e23bb6019783b849f5dc7d47b). Published training sets, arXiv 2407.21658. Unknown overlap on diagnostic material.'}
  const input='48 kHz mono to 22050 Hz, 128 log mel features at 50 Hz, 1500 frames with 6 frames of context at each end'
  const asset=(path,role,input,precision,props={})=>{
    const data=file(path)
    return {path,role,bytes:data.length,sha256:sha(data),...common,input,precision,...props}
  }
  return [
    asset('engine/filter.bin','Centred resampler','48 kHz mono, 147 phases of 544 taps','Float32'),
    asset('engine/beat.wasm','SIMD CPU beat and bar inference',input,'Float32 arithmetic'),
    ...['a','b'].map(part=>asset('engine/small0-'+part+'.bin','Beat This! small0 '+part,input,'FP16 expanded to Float32',pretrained)),
    asset('engine/library.bin','Built-in inference cache only',input,'Two Float32 logit sequences per built-in song',
      {...pretrained,source:digest('engine/guide-3.4.json'),inputManifest:cache.entries.map(({name,sha256,frames})=>({name,sha256,frames}))}),
    asset('src/music/boundary.json','Harmonic block change proposal','41 change features at 4 Hz','Decimal JSON loaded into Float32',
      {parameters:'Project model',training:'McGill Billboard CC0 numeric descriptors and block times, scripts/research/structure/PROTOCOL.md',
       frontend:digest('src/music/form-input.ts')}),
    asset('engine/timbre.wasm','Embedded SIMD matrix products with an equivalent scalar path','Signed byte vectors, zero padded tiles','Signed INT8 products with Int32 sums',
      {source:digest('engine/timbre.c'),frontend:digest('src/music/matrix.ts'),container:'engine/instruments.json'}),
    asset('engine/instruments.json','Mixed activity and four conditional line estimates. Diagnostic voice scores only.',
      '25 Hz, 56 shared observations plus 32 per line, up to 4 lines','9,841 parameters, signed INT8 convolutions with per-output Float32 scale and bias',
      {parameters:'Project model',source:digest('scripts/research/listening/fit_timbre.py'),checkpoint:'z-bank',
       training:'Generated signal controls and CC0 isolated sounds. See ARRANGEMENT.md. No commercial recording or test-bank training.',
       credit:'Sundrift, Versilian Studios VSCO 2 CE and FreePats isolated samples (CC0). No sample bank included.',
       frontend:digest('src/music/color.ts'),preprocessing:digest('src/music/field.ts')}),
    asset('engine/contexts.json','Full-song and local structure pair with seven section functions',
      'Quarter-second summaries of 12-bin pitch-class features and recurrence, 109 / 69 inputs',
      'INT8 per-output scales, Float32 bias. Shared signed SIMD kernel or identical scalar sums',
      {parameters:'Project model',source:digest('scripts/research/listening/hierarchy.py'),
       decision:digest('scripts/research/listening/STRUCTURE-LOCK.json'),
       training:'510 McGill Billboard CC0 training matrices with section and function annotations. FORM-2.md partitions.',
       frontend:digest('src/music/form-input.ts'),extension:digest('src/music/form-detail.ts'),
       context:digest('src/music/form-pair.ts'),decoder:digest('src/music/form-intervals.ts')}),
    asset('engine/structure.json','Fallback harmonic block and seven-way function estimates','69 harmonic and recurrence features at 4 Hz',
      'Fused kernels, FP16 expanded to Float32',
      {parameters:'Project model',source:digest('scripts/research/listening/fit-form.py'),
       training:'510 McGill Billboard CC0 matrices with boundary and function labels. FORM.md partitions.',
       frontend:digest('src/music/form-input.ts')}),
    asset('engine/family.json','Repeated-material agreement','29 pair contrasts and an intercept','Float32',
      {parameters:'Project model',source:digest('scripts/research/listening/fit-family.mjs'),
       training:'McGill Billboard CC0 training partition, supplied repeated-group labels and descriptors only.',
       frontend:digest('src/music/association.ts')}),
    asset('engine/hits.json','Impact, strike and tick support. No instrument identity.','41 features per candidate on 5 ms centres','1266 raw bytes, little-endian FP16, Float32 parameters and JS number accumulation',
      {parameters:'Project model',source:digest('scripts/research/listening/fit.py'),
       training:'Sundrift nonmusical generated controls only. See scripts/research/listening/STUDENT.md',
       frontend:digest('src/music/transients.ts')})
  ]
}
export const credits=`Sundrift offline analysis
Beat This! small0 by Foscarin, Schlüter and Widmer. Code and published weights under MIT.
The training recordings are not part of this package. The built-in recordings were made for Sundrift with Sound.
Harmonic changes, function and recurrence models used CC0 McGill Billboard numeric descriptors and labels.
The activity model used generated signals and CC0 isolated sounds from Versilian Studios VSCO 2 CE and FreePats.
No sample banks, test recordings or user data are included.
The transient head used Sundrift generated signal controls. No imported recordings were used to fit it.`
