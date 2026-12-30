/** A separate research-only offline HTML. Transform at build time to
 * reuse the production menu, controls, audio path, renderer, HUD and Ride.
 * Never import this or the old checkout in an ordinary game build. */
import {build} from 'vite'
import {standalone} from '../../standalone.mjs'
import {strict as assert} from 'node:assert'
import {readFileSync as file,mkdtempSync,writeFileSync as save,rmSync,existsSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join,resolve} from 'node:path'
import {fileURLToPath} from 'node:url'
import {sha} from './inputs.mjs'
const [control,dest]=process.argv.slice(2)
assert.ok(control&&dest&&!existsSync(dest),'Pass 3.3 checkout and a new filename')
const legacy=resolve(control,'src')
const current=resolve('src')
assert.notEqual(legacy,current)
assert.equal(JSON.parse(file(join(control,'package.json'))).version,'3.3.0')
for(const part of ['beat.wasm','filter.bin','small0-a.bin','small0-b.bin','library.bin'])
  assert.equal(sha(file(join(control,'engine',part))),sha(file(join('engine',part))))
const entry=fileURLToPath(new URL('./study.ts',import.meta.url))
const outDir=mkdtempSync(join(tmpdir(),'sundrift-local-study-'))
const attach={
 name:'blind-study',enforce:'pre',
 transformIndexHtml(html){return html.replace('<span>Start ride</span>','<span>Ride test</span>')
   .replace('Sundrift — Ride the rhythm','Sundrift · Private ride comparison')},
 transform(data,id){
   if(id===resolve('src/interface.ts')){
     // Even browser-local historical records cannot reveal an assignment.
     return data.replace('localStorage.getItem(', 'session.get(').replace('localStorage.setItem(', 'session.set(')+
       '\nconst session=new Map<string,string>()\n'
   }
   if(id!==resolve('src/main.ts'))return
   let code='import {Study} from "@test"\nconst study=new Study()\n'+data
   function edit(search,t){
     const x=code.replace(search,t)
     if(x===code)throw Error('Study binding unavailable for '+String(search).slice(0,40))
     code=x
   }
   edit("'Loading rider…':'Ride'", "'Loading rider…':'Compare'")
   edit("if(launch.disabled||setup.hidden", "if(action==='map')return\n  if(launch.disabled||setup.hidden")
   edit(/const next='chart' in source\?source:await makeTrack[\s\S]*?\},skip\.signal\)/,
     `if('chart' in source)throw Error('Expected the original clip')
      const next=await study.prepare(source,signal,(label,f)=>{if(!signal.aborted)paintLoading(label,f)})`)
   edit('selected=clip=next\n      if(next.local)local=next','selected=next')
   edit("if(next.notice)notifyUser(next.notice)","if(sound.muted)mute(false)")
   edit("deviceChoice(()=>void run('start',false),()=>void run('start',true),startHome)",
    "startHome();notifyUser('Enable audio before comparing the rides.')")
   edit("if(action==='map')songMap(selected,sound,()=>mute(false))\n  else await run('start')",
    "study.welcome(next=>{selected=next;void run('start')},startHome,sound,studio.selected,reduced)")
   edit("function startHome() {","function startHome() {\n  selected=undefined\n  study.reset()")
   edit("function mute(flag:boolean) {","function mute(flag:boolean) {\n  study.mute(flag)")
   edit("else if(id==='restart')void run('start')","else if(id==='restart'){study.restart();void run('start')}")
   edit("const t=sound.pause()", "study.pause();const t=Math.min(study.end,sound.pause())")
   edit('ride?.advance(sound.time,isDiving())','ride?.advance(Math.min(sound.time,study.end),isDiving())')
   edit("const t=active?sound.time:ride.time","const t=active?Math.min(sound.time,study.end):ride.time")
   edit("const t=sound.time\n  ride.advance(t,isDiving())","const t=Math.min(sound.time,study.end)\n  ride.advance(t,isDiving())")
   edit("if(sound.finished)finish()","if(sound.finished||t>=study.end)finish()")
   edit('showResults=results(ride,selected,studio.selected,handleAction)','if(review)study.endRide(review)')
   edit("function cancel() {","function cancel() {\n  if(dialogOpen()&&byId('overlay').dataset.type==='study'){study.exit();return}")
   edit("if(e.code==='KeyQ'&&building&&lighter){e.preventDefault();lighter.abort();return}",
     "if(e.code==='KeyQ'&&building){e.preventDefault();return}")
   edit("if(byId('overlay').dataset.type==='music'&&", "if(byId('overlay').dataset.type==='study')return\n      if(byId('overlay').dataset.type==='music'&&")
   edit("if(mode==='home')upload(e.dataTransfer?.files[0])","if(mode==='home'&&!study.busy)upload(e.dataTransfer?.files[0])")
   edit("const current=ride!", "study.mute(sound.muted||quiet)\n    const current=ride!")
   return code
 }
}
try{
 await build({root:process.cwd(),plugins:[attach],resolve:{alias:[
    {find:'@control',replacement:legacy},{find:'@subject',replacement:current},{find:'@test',replacement:entry}
 ]},logLevel:'error',build:{outDir,emptyOutDir:false}})
 await standalone(outDir)
 const raw=file(join(outDir,'play.html'))
 assert.ok(raw.includes('Your replay')&&raw.includes('Course ')&&!raw.includes(Buffer.from(legacy)))
 save(dest,raw,{flag:'wx'})
 console.log('Private local study',raw.length,sha(raw))
}finally{rmSync(outDir,{force:true,recursive:true})}
