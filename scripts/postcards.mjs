/** node scripts/postcards.mjs output-directory [times] [track-indices] */
import { chromium } from 'playwright'
import {build} from 'vite'
import { existsSync, mkdirSync,writeFileSync as save } from 'node:fs'
import { extname,join } from 'node:path'
const [dir,steps='',tracks='012345']=process.argv.slice(2)
if(!dir)throw Error('Provide an output directory')
mkdirSync(dir,{recursive:true})
const types={'.mp3':'audio/mpeg','.glb':'model/gltf-binary','.js':'text/javascript','.wasm':'application/wasm'}
const built=await build({logLevel:'error',build:{write:false,rollupOptions:{input:'scripts/postcards.ts'}}})
const files=built.output
const entry=files.find(f=>f.type==='chunk'&&f.isEntry)
const origin='http://127.0.0.1:8438/'
const executablePath=process.env.CHROMIUM_PATH||(existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined)
const browser=await chromium.launch({executablePath,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage']})
try{
  const p=await browser.newPage({viewport:{width:520,height:302}})
  await p.context().route('**/*',async r=>{
    const url=r.request().url()
    if(!url.startsWith(origin))return r.abort()
    const path=url.slice(origin.length)
    if(!path)return r.fulfill({contentType:'text/html',body:'<!doctype html><body><script type=module src="'+entry.fileName+'"></script>'})
    const part=files.find(f=>f.fileName===path)
    if(!part)return r.abort()
    return r.fulfill({body:part.code??Buffer.from(part.source),contentType:types[extname(path)]??'application/octet-stream'})
  })
  p.on('console',m=>{if(m.type()==='error')console.error(m.text().slice(-800))})
  p.on('pageerror',m=>{console.error(m.message.slice(0,320))})
  await p.goto(origin,{timeout:150000})
  await p.evaluate(()=>window.start())
  const picks=[15.87,11.84,11.84,55.94,15.87,7.36]
  const records=[]
  for(const ch of tracks){
    const i=Number(ch)
    for(const time of steps?steps.split(',').map(Number):[picks[i]]){
      const {picture,...meta}=await p.evaluate(([i,time])=>window.render(i,time),[i,time])
      const name='scene-'+i+(steps?'-'+time:'')+'.webp'
      save(join(dir,name),Buffer.from(picture.split(',')[1],'base64'))
      console.log(name,meta)
      records.push({...meta,time})
    }
  }
  save(join(dir,'worlds.json'),JSON.stringify(records,null,2)+'\n')
}finally{await browser.close()}
