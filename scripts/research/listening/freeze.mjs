/** Run once against the pinned control. Never updates an existing manifest. */
import {readFileSync as file,writeFileSync as save,readdirSync as ls} from 'node:fs'
import {join,resolve} from 'node:path'
import {createHash} from 'node:crypto'
import {execFileSync as exec} from 'node:child_process'
import {fileURLToPath} from 'node:url'
const [control,dest]=process.argv.slice(2)
if(!control||!dest)throw Error('control root, fresh output file')
const root=resolve(control)
const sha=bytes=>createHash('sha256').update(bytes).digest('hex')
const paths=(d,re)=>ls(join(root,d)).sort().filter(f=>re.test(f)).map(f=>join(d,f))
const files=paths('engine',/\.(wasm|bin|json|c|py|mjs)$/).concat('package-lock.json','package.json','scripts/benchmark.mjs','scripts/benchmark-entry.ts','scripts/score.mjs','scripts/research/cadence.ts',paths('src',/\.ts$/),paths('src/music',/\.(json|ts)$/),paths('tests',/\.sha256$/))
const hash=f=>sha(file(join(root,f)))
const tracks=Object.entries({assets:'playable','tests/fixtures':'stress','tests/recordings':'development','tests/holdout':'diagnostic'})
 .flatMap(([dir,split])=>paths(dir,/\.mp3$/).map(path=>{
   const id=path.split('/').pop().split('.')[0]
   const labels=split==='development'?'tests/annotations':split==='diagnostic'?'tests/holdout-labels':null
   return {id,split,compressedSHA256:hash(path),labels:labels?hash(labels+'/'+id+'.json'):null}
 }))
const lock=JSON.parse(file(join(root,'package-lock.json')))
const manifest={schema:1,control:'060b1798a49f043a6ba7b077a31d805cb300a15a',protocol:sha(file(fileURLToPath(new URL('PROTOCOL.md',import.meta.url)))),
 environment:{node:process.version,platform:process.platform,arch:process.arch,chromium:exec('/usr/bin/chromium',['--version'],{encoding:'utf8'}).trim(),
 dependencies:Object.fromEntries(Object.keys({...lock.packages[''].dependencies,...lock.packages[''].devDependencies}).map(k=>[k,lock.packages['node_modules/'+k].version]))},
 origin:'first retained decoded sample',decoder:'Web Audio 48000, gapless edit, 12000 DSP, 22050 model',profiles:['full/cadence','quick','full'],
 reference:'Original project production annotations. Known diagnostics.',tracks,inputs:Object.fromEntries(files.map(f=>[f,hash(f)])),
 units:'seconds',tolerances:{pulse:[.07,.03],sharp:.05,boundary:[.5,3],trim:5,cue:.25,rider:.15,crest:.07},
 controls:{development:[113,160],training:[401,496],validation:[601,632],reserved:[2003,2066]},tasks:['beat','bar','level','free','meter','contour','layers','harmony','form','salience','ride','resources','offline'],
 external:{WTC:{scored:38,contour:39},quartet:16,sonata:20,jazz:2,shortMeter:6,newRecordings:0},gates:{beatLoss:.005,downbeatLoss:.005,signatureLoss:0,rideFailures:0,latencyRatio:1.25,memoryRatio:1.20}}
save(dest,JSON.stringify(manifest,null,2)+'\n',{flag:'wx'})
