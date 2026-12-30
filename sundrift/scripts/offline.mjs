/** Add a user-initiated offline option to the public distribution only.
 * Run after scripts/standalone.mjs. Never use a private HTML input. */
import { readFileSync as file,writeFileSync as save,readdirSync as ls,statSync } from 'node:fs'
import { join,resolve } from 'node:path'
import { strict as assert } from 'node:assert'
import { createHash } from 'node:crypto'
const dir=resolve(process.argv[2]||'dist')
const read=path=>file(join(dir,path))
const src=path=>file('offline/'+path,'utf8')
const hash=(v,format='hex')=>createHash('sha256').update(v).digest(format)
let html=read('index.html').toString('utf8')
assert.ok(!html.includes('private-soundtrack')&&!html.includes('offline-copy'))
const assets=ls(join(dir,'assets')).sort()
assert.ok(assets.every(k=>/^[\w.-]+\.(?:js|css|mp3|webp|svg|glb|woff2|bin|wasm)$/.test(k)))
assert.equal(assets.filter(k=>k.endsWith('.mp3')).length,6)
function emit(name,suffix,data){
  const filename=name+'-'+hash(data).slice(0,12)+'.'+suffix
  save(join(dir,'assets',filename),data)
  assets.push(filename)
  return filename
}
const apple=emit('sundrift-180','png',file('offline/sundrift-180.png'))
const icons=[192,512].map(size=>({src:emit('sundrift-'+size,'png',file('offline/sundrift-'+size+'.png')),type:'image/png',sizes:size+'x'+size}))
const app=emit('sundrift','webmanifest',JSON.stringify({name:'Sundrift',short_name:'Sundrift',id:'../',
  start_url:'../',scope:'../',display:'standalone',background_color:'#070e29',theme_color:'#070e29',icons,
  description:'Ride a glowing ocean shaped by the music on your device.'}))
const total=assets.reduce((s,k)=>s+statSync(join(dir,'assets',k)).size,0)
const client=emit('offline','js',src('option.js')
  .replace('__SIZE__',String(Math.ceil((total+html.length+src('option.js').length)/1e6))))
const head='<link rel="manifest" href="./assets/'+app+'">\n  <link rel="apple-touch-icon" href="./assets/'+apple+'">\n'+
  '  <meta name="apple-mobile-web-app-capable" content="yes">\n  <style>'+src('option.css')+'</style>\n  <script defer src="./assets/'+client+'"></script>\n'
const target='<div id="content"></div>'
assert.ok(html.includes(target))
html=html.replace('</head>',head+'</head>').replace(target,target+'\n'+src('option.html'))
save(join(dir,'index.html'),html)
const files=['./',...assets.map(k=>'assets/'+k)]
const entries=files.map(k=>[k,'sha256-'+hash(read(k==='./'?'index.html':k),'base64')])
// A broken cache may contain no usable HTML, CSS, JS or fonts. Keep
// this small, self-contained recovery screen in the registered worker.
const repair=src('recover.html')
const script=repair.match(/<script>([\s\S]+?)<\/script>/)[1]
const worker=src('worker.js').replace('__INVENTORY__',JSON.stringify(entries))
  .replace('__REPAIR__',()=>JSON.stringify(repair))
  .replace('__REPAIR_SHA__',hash(script,'base64'))
save(join(dir,'sundrift-sw.js'),worker.replace('__VERSION__',hash(worker).slice(0,24)))
console.log('Offline pack ready · '+files.length+' public resources · '+Math.ceil(total/1e6)+' MB')

save(join(dir,'_headers'),file('_headers'))
