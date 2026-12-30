/** Usage: node scripts/research/listening/observations.mjs <corpus-dir>
 * <private scratch dir> [--old]. Treat output as private, never distribute. */
import {serialize} from 'node:v8'
import {mkdirSync,writeFileSync as save,readdirSync as ls,existsSync} from 'node:fs'
import {join,basename,extname} from 'node:path'
import {chromium} from 'playwright'
import {bundle} from '../../benchmark-bundle.mjs'
const [corpus,out,mode]=process.argv.slice(2)
mkdirSync(out,{mode:0o700,recursive:true})
const assets=['beat.wasm','small0-a.bin','small0-b.bin','filter.bin'].map(f=>join('engine',f))
const code=await bundle(false,false,'scripts/research/listening/observations.ts')
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||(existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined)})
try{
 const page=await browser.newPage()
 await page.context().setOffline(true)
 await page.setContent('<input type=file multiple>')
 await page.addScriptTag({type:'module',content:code})
 await page.waitForFunction(()=>typeof window.collect==='function')
 let i=0
 for(const file of ls(corpus).filter(s=>/\.(?:mp3|wav|flac|ogg|m4a)$/i.test(s)).sort()){
  const name=basename(file,extname(file)),dest=join(out,name+'.bin')
  if(existsSync(dest))throw Error('Use an empty output directory')
  await page.setInputFiles('input',[join(corpus,file),...assets])
  const data=await page.evaluate(m=>window.collect(m),mode!=='--old')
  const unpack=JSON.parse(data,(_,x)=>x?.f32!==undefined?new Float32Array(new Uint8Array(Buffer.from(x.f32,'base64')).buffer):x)
  save(dest,serialize({name,...unpack}),{flag:'wx',mode:0o600})
  console.log(++i,unpack.f.duration,unpack.p.bpm)
 }
}finally{await browser.close()}
