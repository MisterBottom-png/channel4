const {chromium}=require('playwright')
const {readFileSync:file,writeFileSync:save,mkdirSync:md,existsSync:has}=require('node:fs')
const {resolve,join}=require('node:path')
const {strict:assert}=require('node:assert')
const [out,label,...args]=process.argv.slice(2)
if(!label||!/^[a-z0-9-]+$/.test(label))throw Error('Use run.cjs DIRECTORY LABEL [--pair] [--hero] [SONG...]')
const songs=['afterglow','iron-tide','neon-current','paper-skies','void-signal','wild-horizon']
const chosen=args.filter(k=>!k.startsWith('--'))
const root=resolve(out,label)
const opts=a=>args.includes('--'+a)
md(root,{recursive:true})
const url='http://127.0.0.1:8438/'
function exportImage(path,x){if(!x)throw Error('Missing screenshot');save(path,Buffer.from(x,'base64'))}
function poster(row,path){
 for(const prop of ['jpeg','low','high'])if(row[prop]){
  exportImage(path+(prop==='jpeg'?'':'-'+prop)+'.jpg',row[prop]);delete row[prop]
 }
 return row
}
async function run(){
 const {build}=await import('vite')
 const res=await build({configFile:false,logLevel:'error',build:{lib:{entry:join(__dirname,'probe.ts'),name:'SundriftWorldCheck',formats:['iife']},write:false,minify:false}})
 const code=(Array.isArray(res)?res[0]:res).output.find(v=>v.isEntry).code
 const b=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||(has('/usr/bin/chromium')?'/usr/bin/chromium':undefined),args:[
 '--disable-dev-shm-usage','--enable-precise-memory-info','--js-flags=--expose-gc','--disable-gpu-vsync','--disable-frame-rate-limit','--disable-background-timer-throttling',
 '--use-angle=swiftshader','--enable-unsafe-swiftshader'],timeout:140000})
 try{
  const c=await b.newContext({viewport:{width:960,height:540},offline:true})
  const p=await c.newPage(),errors=[]
  p.setDefaultTimeout(175000)
  p.on('console',m=>{if(m.type()==='error'){errors.push(m.text());console.log('WebGL',m.text().slice(-570))}})
  p.on('pageerror',e=>{errors.push(e.message);console.log('error',e.stack.slice(0,480))})
  const chart=id=>{
    if(!/^[a-z0-9-]+$/.test(id))throw Error('Invalid chart key')
    return resolve(out,'charts',id+'-chart.json')
  }
  await p.route('**/*',r=>{
    let u=r.request().url()
    if(u===url)return r.fulfill({contentType:'text/html',body:'<!doctype html><meta charset="utf-8"><script defer src="/probe.js"></script><body></body>'})
    if(u===url+'probe.js')return r.fulfill({contentType:'application/javascript',body:code})
    if(u.startsWith(url+'chart/'))return r.fulfill({contentType:'application/json',path:chart(u.slice((url+'chart/').length))})
    errors.push(u.slice(0,180));return r.abort()
  })
  await p.goto(url)
  const info=await p.evaluate(()=>probe.boot())
  console.log('Engine',info)
  const size=(w,h)=>p.evaluate(([w,h])=>probe.resize(w,h),[w,h])
  const snap=(time,options={})=>p.evaluate(([t,o])=>probe.sample(t,o),[time,options])
  const open=id=>p.evaluate(async k=>{
    const d=await (await fetch('/chart/'+k)).json()
    window.gc?.()
    return probe.start(d)
  },id)
  const count=()=>p.evaluate(()=>{window.gc?.();return probe.count()})
  const time=Date.now()
  const data={label,info,songs:{}}
  for(const id of chosen.length?chosen:songs){
   const path=root+'/'+id
   if(opts('resume')&&has(path+'.json')){data.songs[id]=JSON.parse(file(path+'.json'));continue}
   await size(576,324)
   const start=await open(id)
   console.log(id,start.name,start.kind,'gen ms',start.init.toFixed(1),start.landmarks)
   const a=data.songs[id]={...start,desktop:[],phone:[],levels:[],screens:[]}
   const warm=await snap(.4)
   a.cold=warm.elapsed
   console.log('warm',warm.elapsed.toFixed(0),'ms',warm.calls,warm.triangles)
   if(errors.length)throw Error(errors[0].slice(-460))
   {
    // One warm pass and two comparable sequences without screenshot encoding in the timer.
    for(const [name,w,h] of [['desktop',576,324],['phone',306,544]]){
     await size(w,h)
     const frames=await p.evaluate(n=>{
      const r=probe.sample(14)
      const list=[]
      for(let j=0;j<n;j++)list.push(probe.sample(14+(j+1)*.063,{dt:.063}))
      return list
     },7)
     a[name]=frames
     a[name+'Memory']=await count()
     console.log(name,frames.map(f=>Math.round(f.elapsed)).join(' '),'ms',Math.round(a[name+'Memory'].geometryMB*10)/10+' MB')
     if(name==='phone'){
       const phone=poster(await snap(20,{save:true}),path+'-phone')
       a.phoneImage=phone
     }
    }
    {
     for(const t of [20,45,70]){
      await size(576,324)
      const z=poster(await snap(t,{compare:true,pair:opts('pair')&&t===45,save:!opts('hero')}),path+'-'+t)
      a.levels.push(z)
      if(opts('hero')){
        await size(1152,648)
        a.screens.push(poster(await snap(t,{save:true,dt:0}),path+'-'+t))
      }
      console.log(t,...Object.values(z.regions).map(v=>v.count+':'+Number(v.meanDelta).toFixed(2)))
     }
    }
   }
   assert.deepEqual(errors,[])
   save(path+'.json',JSON.stringify(a))
   save(root+'/scenes.json',JSON.stringify(data,null,2))
   console.log('finished',id,((Date.now()-time)/1000).toFixed(1))
  }
 }finally{await b.close()}
}
run().catch(e=>{console.error(e.stack.slice(0,700));process.exitCode=1})
