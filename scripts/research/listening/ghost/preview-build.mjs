/** Opt-in preview only. Never rewrite a frozen detector or a game source.
 * Use the real 48 kHz channels while the game owns them. Store each short
 * spectrum summary once, transfer it with the existing observations, and
 * reuse the frozen temporal windows in the worker and fallback. */
import {strict as assert} from 'node:assert'
import {readFileSync as file,writeFileSync as save,readdirSync as ls,existsSync} from 'node:fs'
import {join,resolve} from 'node:path'
import {execFileSync} from 'node:child_process'
import {build} from 'vite'
import {held} from './nomination.mjs'
import {standalone} from '../../../standalone.mjs'
const outDir=resolve(process.argv[2]??'dist-frozen')
assert(!existsSync(outDir),'Use a new output directory')
const {spec,lock}=held()
assert.equal(lock,'26a24762ef601329a6e82e8f9ce624e5539487ab7fef538a47548d283217ad06')
assert.equal(spec.bytes,8568)
assert.equal(spec.integrity.summary.robust,27)
const base='../../scripts/research/listening/'
const impl=`import {stage} from './pass.ts'
import {classify,transientSteps} from './transients.ts'
import {fieldSteps} from '${base}quiet/fields.ts'
import {attach} from '${base}ghost/duet.ts'
import {patches} from '${base}ghost/patch.ts'
let model
export function transientModel(){
  if(model===undefined)try{model=attach(${JSON.stringify(spec.candidate)})}catch{model=null}
  return model
}
export function* footprintSteps(pcm,rate,air){
  const m=air?.broad&&rate===12000?transientModel():null
  if(!m)return classify(yield* stage(transientSteps(pcm,rate,air),0,.94),pcm.length/rate)
  const inputs=yield* stage(fieldSteps(pcm,rate,air),0,.52)
  return yield* stage(m.inferSteps(inputs,pcm.length/rate,()=>patches(null,null,air.broad)),.52,1)
}`
function edit(source,a,b){
 assert.equal(source.split(a).length,2,a)
 return source.replace(a,()=>b)
}
export function bridge(source){
 let s=edit(source,'right=left){','right=left,prepared?:Float32Array){')
 s=edit(s,"if(!left.length||left.length!==right.length)","if(!prepared&&(!left.length||left.length!==right.length))")
 s=edit(s,"const count=Math.ceil(left.length/step)","const count=prepared?prepared.length/(B*3):Math.ceil(left.length/step)")
 s=edit(s,"const from=i*step-half","const begin=(i%ring)*3*B\n    if(prepared){frames.set(prepared.subarray(i*B*3,(i+1)*B*3),begin);return}\n    const from=i*step-half")
 return edit(s,"return {write}",`function* collect(){
    const table=new Float32Array(count*B*3)
    for(let i=0;i<count;i++){
       if(!(i%96))yield i/count
       analyze(i)
       const pos=(i%ring)*3*B
       table.set(frames.subarray(pos,pos+3*B),3*B*i)
    }
    return table
 }
 return {write,collect}`)
}
const plugin=()=>({
 name:'sundrift-local-try-5',enforce:'pre',
 transform(source,id){
   if(id===resolve('src/music/hits.ts'))return impl
   if(id===resolve('scripts/research/listening/ghost/patch.ts'))return bridge(source)
   if(id===resolve('src/music/spatial.ts')){
      const s=edit(edit(source,'),0,.8)','),0,.35)'),'),.80,1)','),.35,.43)')
      return `import {patches} from '${base}ghost/patch.ts'\n`+edit(s,'return {...input,air}',
         'air.broad=yield* stage(patches(left,right).collect(),.43,1)\n  return {...input,air}')
   }
 },
 transformIndexHtml(html){return html.replace('<title>Sundrift — Ride the rhythm</title>',
    '<meta name="robots" content="noindex"><title>Sundrift · Drum preview 3</title>')
    .replace('>Ride setup</h2>','>Drum preview</h2>')
    .replace('</body>', '<!-- Preview 3 · instrument JSON export and experimental drum detector, trained on isolated CC0 lab sounds. No training audio included. -->\n</body>')}
})
await build({plugins:[plugin()],worker:{plugins:()=>[plugin()]},build:{outDir,emptyOutDir:false}})
const js=ls(join(outDir,'assets')).filter(k=>k.endsWith('.js'))
const text=js.map(k=>file(join(outDir,'assets',k),'utf8')).join('\n')
const old=JSON.parse(file('engine/hits.json'))
assert(!text.includes(old.data))
assert(text.includes('Vocal evidence is experimental.')&&text.includes('tentative'))
assert(text.includes(spec.candidate.digest)&&text.includes(spec.candidate.data))
assert(file(join(outDir,'index.html'),'utf8').includes('Drum preview</h2>'))
await standalone(outDir)
execFileSync(process.execPath,['scripts/offline.mjs',outDir],{stdio:'inherit'})
save(join(outDir,'_headers'),file('_headers'))
console.log('Verified preview',spec.bytes,spec.payload)
