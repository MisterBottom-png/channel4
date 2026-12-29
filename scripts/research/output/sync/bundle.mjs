/** Compare the browser benchmark entry points of two releases. Vite strips
 * playback-only code from this entry point. Use unminified output, so that
 * changed import order cannot disguise identical functions via renaming. */
import { build } from 'vite'
import { digest } from '../../../benchmark-bundle.mjs'
import { readFileSync as file,writeFileSync as save } from 'node:fs'
import { resolve,join } from 'node:path'
import { strict as assert } from 'node:assert'
const [old,out]=process.argv.slice(2)
const root=process.cwd(),base=resolve(old)
const original=JSON.parse(file('reports/game.json')).data.pipeline
const allowed=['src/main.ts','src/interface.ts','src/sound.ts','src/song-map.ts']
const files=['package-lock.json','vite.config.mjs','scripts/benchmark.mjs','scripts/benchmark-entry.ts',
  'scripts/benchmark-bundle.mjs','scripts/score.mjs','scripts/annotations.mjs']
const identical={}
for(const [k,h]of Object.entries(original)){
  assert.equal(digest(file(join(base,k))),h,k)
  if(!allowed.includes(k))files.push(k)
}
for(const k of files){
  identical[k]=digest(file(k))
  assert.equal(identical[k],digest(file(join(base,k))),k)
}
const decoder=name=>file(join(name,'src/sound.ts'),'utf8').split('export class Sound')[0]
assert.equal(decoder(root).replace("import { adjustment, outputClock, playbackPlan, PlaybackPosition, playTicks } from './output-clock.ts'\n",''),decoder(base))
async function emit(dir){
  process.chdir(dir)
  const r=await build({root:dir,logLevel:'error',build:{minify:false,write:false,lib:{entry:'scripts/benchmark-entry.ts',formats:['es']}}})
  return (Array.isArray(r)?r:[r]).flatMap(b=>b.output).find(x=>x.isEntry).code
}
const release=await emit(base),current=await emit(root)
const math=current.slice(0,current.indexOf('// src/music/mp3.ts'))
assert.ok(math.startsWith('// src/math.ts\nvar TAU')&&math.endsWith('};\n}\n'))
assert.ok(math.length===564)
assert.equal(release.split(math).length,2)
assert.equal(current.split(math).length,2)
const same=current===math+release.replace(math,'')
const info={node:process.version,identical,
  old:{size:Buffer.byteLength(release),sha256:digest(release)},
  build:{size:Buffer.byteLength(current),sha256:digest(current)},
  movedMathBlock:{size:Buffer.byteLength(math),sha256:digest(math)},sameAfterMovingPureMathDefinitions:same}
console.log(info.old,info.build,same)
assert.ok(same,'Check executable difference before assuming measurement equivalence.')
if(out)save(out,JSON.stringify(info,null,2)+'\n')
