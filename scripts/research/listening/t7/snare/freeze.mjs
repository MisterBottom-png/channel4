/** Record the files of the SNARE.md test. The first is the primary.
 * usage: freeze.mjs OUT name=file[:strict] ... */
import {readFileSync as file,writeFileSync as save,existsSync} from 'node:fs'
import {join,dirname,resolve,relative} from 'node:path'
import {fileURLToPath as local} from 'node:url'
import {checksum} from '../../../../../src/music/integrity.ts'
import {open} from '../net.ts'
const here=dirname(local(import.meta.url)),[out,...list]=process.argv.slice(2);if(existsSync(out))throw Error('Already frozen')
const hash=f=>checksum(new Uint8Array(file(f))),models={}
for(const q of list){const [name,rest]=q.split('='),[f,kind]=rest.split(':'),p=resolve(f),b=new Uint8Array(file(p)),m=open(b);models[name]={file:relative(here,p),bytes:b.length,sha256:checksum(b),strict:kind==='strict',cuts:m.cuts}}
const code=Object.fromEntries(['run.mjs','score.mjs','refs.py','../SNARE.md','../strict/detector.ts','../train/songs.py','../train/notes.py','../detector.ts','../net.ts','../lens.ts','../../metrics.mjs','../../triple/candidate.json','../../percussion/generated.mjs','../../../../../src/music/transients.ts','../../../../../src/music/tiles.ts'].map(f=>[f,hash(join(here,f))]))
save(out,JSON.stringify({primary:list[0].split('=')[0],models,code},null,1)+'\n');console.log(models)
