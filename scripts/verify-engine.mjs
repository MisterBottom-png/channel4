/** Reject stale built-in activations before creating either package.
 * Generate proof only by running cache-verify against actual decoded PCM. */
import {readFileSync as file} from 'node:fs'
import {createHash} from 'node:crypto'
import {strict as assert} from 'node:assert'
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
    asset('engine/hits.json','Impact, strike and tick support. No instrument identity.','41 features per candidate on 5 ms centres','1266 raw bytes, little-endian FP16, Float32 parameters and JS number accumulation',
      {parameters:'Project model',source:digest('scripts/research/listening/fit.py'),
       training:'Sundrift nonmusical generated controls only. See scripts/research/listening/STUDENT.md',
       frontend:digest('src/music/transients.ts')})
  ]
}
export const credits=`Sundrift offline analysis
Beat This! small0 by Foscarin, Schlüter and Widmer. Code and published weights under MIT.
The training recordings are not part of this package. The built-in recordings were made for Sundrift with Sound.
The harmonic change detector used CC0 McGill Billboard numeric descriptors and times.
The transient head used Sundrift generated signal controls. No imported recordings were used to fit it.`
