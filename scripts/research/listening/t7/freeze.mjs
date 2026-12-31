/** Record the exact files that may enter the blind run. First is primary.
 * usage: freeze.mjs name=file.t7 [name=file.t7 ...] */
import {readFileSync as file,writeFileSync as save,existsSync} from 'node:fs'
import {checksum} from '../../../../src/music/integrity.ts'
import {load} from './detector.ts'
const at=new URL('frozen.json',import.meta.url),here=f=>new URL(f,import.meta.url)
if(existsSync(at))throw Error('Already frozen')
const code=['lens.ts','net.ts','detector.ts','PROTOCOL.md','blind.mjs','score.mjs','../metrics.mjs','../triple/candidate.json','../percussion/generated.mjs','../../../../src/music/transients.ts','../../../../src/music/tiles.ts']
const models=Object.fromEntries(process.argv.slice(2).map((a,i)=>{const [name,f]=a.split('='),b=new Uint8Array(file(here(f))),m=i?load(b,12000):load(b);return [name,{file:f,bytes:b.length,sha256:checksum(b),weights:m.weights,cuts:m.cuts,gap:m.gap}]}))
save(at,JSON.stringify({primary:Object.keys(models)[0],models,code:Object.fromEntries(code.map(f=>[f,checksum(new Uint8Array(file(here(f))))]))},null,1)+'\n')
console.log(file(at,'utf8'))
