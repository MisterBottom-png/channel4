/** Node/Chromium parity and speed of the whole-song file on a code-only program.
 * usage: [CHROMIUM_PATH=...] browser.mjs OUT.json */
import {readFileSync as file,writeFileSync as save} from 'node:fs'
import {fileURLToPath as local} from 'node:url'
import {build} from 'vite'
import {chromium} from 'playwright'
import {program,trial} from '../strict/browser-entry.ts'
const frozen=JSON.parse(file(new URL('frozen.json',import.meta.url),'utf8')),bytes=new Uint8Array(file(new URL(frozen.models.whole.file,import.meta.url))),seconds=180
const {l,r}=program(seconds),node=[0,1,2].map(()=>trial(bytes,l,r)),built=await build({configFile:false,logLevel:'error',build:{lib:{entry:local(new URL('../strict/browser-entry.ts',import.meta.url)),name:'Trial',formats:['iife']},write:false,target:'es2022'}})
const code=(Array.isArray(built)?built:[built]).flatMap(b=>b.output).find(o=>o.type==='chunk').code,browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined}),version=browser.version(),requests=[]
let web
try{const page=await browser.newPage();page.on('request',q=>{if(/^https?:/.test(q.url()))requests.push(q.url())});await page.setContent('<p>T7 whole songs');await page.addScriptTag({content:code})
 web=await page.evaluate(({model,seconds})=>{const {l,r}=Trial.program(seconds),m=new Uint8Array(model);return [0,1,2].map(()=>Trial.trial(m,l,r))},{model:[...bytes],seconds})
}finally{await browser.close()}
const all=[...node,...web],best=a=>Math.round(Math.min(...a.map(q=>q.ms))),out={bytes:bytes.length,seconds,node:process.version,chromium:version,events:all[0].events,sameDecisions:all.every(q=>q.decisions===all[0].decisions),sameLogits:all.every(q=>q.logits===all[0].logits),worstDisplayDifference:Math.max(...all.map(q=>q.display.reduce((m,v,i)=>Math.max(m,Math.abs(v-all[0].display[i])),0))),requests:requests.length,fastestMs:{node:best(node),chromium:best(web)}}
save(process.argv[2],JSON.stringify(out,null,1)+'\n');console.log(out);process.exit(out.events&&out.sameDecisions&&out.sameLogits?0:1)
