/** node scripts/postcards.mjs output-directory [times | --film] [track-indices] */
import { chromium } from 'playwright'
import {build} from 'vite'
import { existsSync, mkdirSync,writeFileSync as save } from 'node:fs'
import { extname,join } from 'node:path'
const [dir,steps='',subset]=process.argv.slice(2)
const film=steps==='--film'
const tracks=subset??(film?'0123456':'012345')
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
  const viewport=film?{width:832,height:468}:{width:520,height:302}
  const p=await browser.newPage({viewport,offline:true})
  const errors=[]
  p.setDefaultTimeout(180000)
  await p.context().route('**/*',async r=>{
    const url=r.request().url()
    if(!url.startsWith(origin))return r.abort()
    const path=url.slice(origin.length)
    if(!path)return r.fulfill({contentType:'text/html',body:'<!doctype html><body><input hidden type=file><script type=module src="'+entry.fileName+'"></script>'})
    const part=files.find(f=>f.fileName===path)
    if(!part)return r.abort()
    return r.fulfill({body:part.code??Buffer.from(part.source),contentType:types[extname(path)]??'application/octet-stream'})
  })
  p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(-800))})
  p.on('pageerror',m=>{errors.push(m.message.slice(0,320))})
  await p.goto(origin,{timeout:150000})
  await p.evaluate(film=>window.start(film),film)
  const picks=[6.32,11.84,6.32,6.32,6.32,7.36]
  const records=[]
  for(const ch of tracks){
    const i=Number(ch)
    if(!Number.isInteger(i)||i<0||i>(film?6:5))throw Error('Invalid song index')
    if(film){
      const fps=30,duration=4,from=[13.5,4.5,10,4.5,60.5,18,4.5][i]
      const pilot=[0,1,2,1,1,0,2][i]
      if(i===6)await p.locator('input').setInputFiles('tests/holdout/canopy.mp3')
      const folder=join(dir,String(i))
      mkdirSync(folder,{recursive:true})
      const {audio,...meta}=await p.evaluate(args=>window.take(...args),[i,pilot,from,duration])
      save(join(folder,'music.f32'),Buffer.from(audio,'base64'))
      console.log(i,meta.title,meta.world,meta.name)
      for(const dt of [1,.5,.3,.2,.1,2/fps,1/fps])await p.evaluate(t=>window.frame(t,true),from-dt)
      const frames=[]
      for(let f=0;f<duration*fps;f++){
        const {image,...reading}=await p.evaluate(t=>window.frame(t),from+f/fps)
        if(errors.length)throw Error(errors.join('\n'))
        save(join(folder,'frame'+String(f).padStart(4,'0')+'.jpg'),Buffer.from(image,'base64'))
        frames.push(reading)
        if(f%30===0)console.log(f,reading)
      }
      save(join(folder,'take.json'),JSON.stringify({...meta,...viewport,fps,frames},null,2)+'\n')
      continue
    }
    for(const time of steps?steps.split(',').map(Number):[picks[i]]){
      const {picture,...meta}=await p.evaluate(([i,time])=>window.render(i,time),[i,time])
      if(errors.length)throw Error(errors.join('\n'))
      const name='scene-'+i+(steps?'-'+time:'')+'.webp'
      save(join(dir,name),Buffer.from(picture.split(',')[1],'base64'))
      console.log(name,meta)
      records.push({...meta,time})
    }
  }
  if(!film)save(join(dir,'worlds.json'),JSON.stringify(records,null,2)+'\n')
}finally{await browser.close()}
