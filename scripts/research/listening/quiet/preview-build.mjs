/** Isolated opt-in test build. The default game and its hit policy remain
 * identical. Only a selected, verified SDQ4 head enters the worker and its
 * local fallback. No names, lab inputs, traces or extra songs are included. */
import {strict as assert} from 'node:assert'
import {readFileSync as file,writeFileSync as save,readdirSync as ls,existsSync} from 'node:fs'
import {join,resolve} from 'node:path'
import {execFileSync} from 'node:child_process'
import {build} from 'vite'
import {sha,unseal} from '../inputs.mjs'
import {attachCompact} from './response.ts'
import {standalone} from '../../../standalone.mjs'
const folder=resolve(process.argv[2]),outDir=resolve(process.argv[3])
assert(!existsSync(outDir),'Use an empty new output path')
const key='counterBody-i8-naturalstrict'
const path=join(folder,'wire-safe.json')
const verified=unseal(join(folder,'wire-safe-verified.json'))
assert.equal(verified.source,sha(file(path)))
const source=unseal(path)
const choice=source.choices[key]
for(const [k,d] of Object.entries(source.sources))assert.equal(sha(file(new URL(k,import.meta.url))),d)
assert.equal(choice.wire.digest,'a03ea006ae7d3bc14d883851c74b7ce097a12a5154e22ea31c0b4b5520999dc4')
const report=verified.audit[key]
assert.equal(report.logits,270291)
assert(report.max<3e-8)
assert.equal(report.json,JSON.stringify(choice.wire).length+1)
assert(report.json<=10000)
assert.equal(attachCompact(choice.wire).bytes,report.bytes)
const impl=`import {stage} from './pass.ts'
import {classify,transientSteps} from './transients.ts'
import {fieldSteps} from '../../scripts/research/listening/quiet/fields.ts'
import {attachCompact} from '../../scripts/research/listening/quiet/response.ts'
let model
export function transientModel(){
  if(model===undefined)try{model=attachCompact(${JSON.stringify(choice.wire)})}catch{model=null}
  return model
}
export function* footprintSteps(pcm,rate,air){
  const m=air&&rate===12000?transientModel():null
  if(!m)return classify(yield* stage(transientSteps(pcm,rate,air),0,.94),pcm.length/rate)
  const inputs=yield* stage(fieldSteps(pcm,rate,air),0,.90)
  return m.infer(inputs,pcm.length/rate)
}`
const plugin=()=>({
 name:'sundrift-local-try',
 enforce:'pre',
 transform(_,id){if(id===resolve('src/music/hits.ts'))return impl},
 transformIndexHtml(html){return html.replace('<title>Sundrift — Ride the rhythm</title>',
    '<meta name="robots" content="noindex"><title>Sundrift · Drum preview</title>')
    .replace('>Ride setup</h2>','>Drum preview</h2>')
    .replace('</body>', '<!-- Preview · trained with isolated CC0 percussion and instrument sounds from VCSL, VSCO CE and additional CC0 lab banks. No samples distributed in this model. -->\n</body>')}
})
await build({plugins:[plugin()],worker:{plugins:()=>[plugin()]},build:{outDir,emptyOutDir:false}})
const js=ls(join(outDir,'assets')).filter(k=>k.endsWith('.js'))
const text=js.map(k=>file(join(outDir,'assets',k),'utf8')).join('\n')
const old=JSON.parse(file('engine/hits.json'))
assert(!text.includes(old.data))
assert(text.includes(choice.wire.digest)&&text.includes(choice.wire.data))
assert(file(join(outDir,'index.html'),'utf8').includes('Drum preview</h2>'))
await standalone(outDir)
execFileSync(process.execPath,['scripts/offline.mjs',outDir],{stdio:'inherit'})
save(join(outDir,'_headers'),file('_headers'))
console.log('Verified preview',key,report.json,choice.wire.digest)
