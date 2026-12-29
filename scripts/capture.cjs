/** Capture frames, telemetry and a stereo mix from the real game.
 * Run after building. Capture rate must divide 60. Use an empty output
 * directory for each clip. See README for the argument order. */
const {fixture,assert}=require('./isolated.cjs')
const fs=require('node:fs')
const personal=process.env.PERSONAL
const src='../src/'
const {Ride}=require(src+'physics.ts')
const {rhythm}=require(src+'analysis.ts')
const opt=process.argv.slice(2)
const [name,...args]=opt, [width=960,height=540,fps=30,from=0,duration=8,trackIndex=0,character=0,skip=1]=args.map(Number)
const dir=name
assert.ok(dir&&fps>0&&60%fps===0&&duration>0&&from>=0,'Specify an output folder and an fps that divides 60')
assert.ok(Number.isInteger(from*fps)&&Number.isInteger(duration*fps)&&Number.isInteger(skip)&&skip>0,'Choose exact frame boundaries')
if(personal)assert.equal(trackIndex,0)
fs.mkdirSync(dir,{recursive:true})
const elapsed=Date.now()
fixture(async(p)=>{
  if(trackIndex){
    await p.evaluate(()=>{window.chartAfterChange=null;document.querySelector('#library').click()})
    await p.evaluate(i=>document.querySelector('[data-song="'+i+'"]').click(),trackIndex)
    await p.waitForFunction(()=>document.querySelector('#start:enabled')&&window.chartAfterChange&&window.chart===window.chartAfterChange)
  }
  if(character)await p.evaluate(i=>document.querySelector('.rider[data-index="'+i+'"]').click(),character)
  let loaded
  if(personal){
    const text=fs.readFileSync(personal,'utf8')
    const tag='<script type="application/json" id="private-soundtrack">'
    assert.ok(text.includes(tag))
    const part=text.slice(text.indexOf(tag)+tag.length)
    const chart=JSON.parse(part.slice(0,part.indexOf('</script>'))).chart
    for(const key of Object.keys(chart)){
      if(Array.isArray(chart[key])&&typeof chart[key][0]==='number')chart[key]=Float32Array.from(chart[key])
    }
    loaded=chart
  }
  const data=loaded||await p.evaluate(()=>{
    let chart=window.chart
    if(!chart)throw Error('Missing chart')
    return Object.fromEntries(Object.entries(chart).map(([k,v])=>[k,v instanceof Float32Array?[...v]:v]))
  })
  console.log(data.duration,data.bpm,data.seed,data.sections.map(x=>+x.start.toFixed(2)))
  const ride=new Ride(data)
  assert.ok(from+duration<=data.duration,"Clip ends after the track")
  await p.evaluate(async ()=>{
    window.t=performance.now()+900;window.manual=true
    document.getElementById('start').click()
  })
  await p.waitForSelector('#hud:visible')
  await p.evaluate(()=>new Promise(r=>window.originalFrame(()=>window.originalFrame(r))))
  let nextBeat=2, diving=false
  const queue=[]
  const inputs=[],telemetry=[]
  let lastFrame=-1
  const frames=Math.round((duration+from)*fps)
  for(let f=0;f<frames;f++){
    const t=f/fps
    for(let i=lastFrame+1;i<=Math.floor(t*60+.00001);i++){
      const before=i/60
      ride.advance(before,diving)
      const want=ride.grounded ? ride.course.at(ride.x).slope<0 : ride.vy<0
      if(want!==diving) {
        queue.push([before,'Space',want]);inputs.push({at:before,hold:want}); diving=want
      }
      const beat=rhythm(data,before)
      if(beat.nearest===nextBeat&&beat.distance<=.012){
        queue.push([before,'ShiftLeft',true],[before,'ShiftLeft',false])
        ride.boost(before)
        nextBeat+=Math.max(4,2*ride.chargeBeats)
      }
      lastFrame=i
    }
    ride.advance(t,diving)
    if(t>=from)telemetry.push({t,x:ride.x,y:ride.y,grounded:ride.grounded,hold:diving,score:ride.score,air:ride.height})
    const preroll=from-t
    if(preroll>1.1&&f%Math.ceil(fps*(preroll>6?8:2.7)))continue
    if(preroll>.25&&preroll<=1.1&&f%4)continue
    if(skip>1&&(f-Math.round(from*fps))%skip)continue
    await p.evaluate(({t,events})=>{
      const setClock=s=>{window.clock=s+.018}
      for(const [at,code,down] of events){
        setClock(at)
        window.dispatchEvent(new KeyboardEvent(down?'keydown':'keyup',{code}))
      }
      setClock(t)
      window.t+=Math.min(30,1000/window.rate)
      const callbacks=window.q.splice(0)
      for(const callback of callbacks) callback(window.t)
      for(let i=window.anims.length-1;i>=0;i--){
        const [anim,at,duration]=window.anims[i]
        anim.currentTime=1000*(window.clock-at)
        if(anim.currentTime>=duration){
          anim.finish()
          window.anims.splice(i,1)
        }
      }
    },{t,events:queue.splice(0)})
    const output=f-Math.round(from*fps)
    if(output<0){
      if(f%8===0)await p.screenshot({clip:{x:0,y:0,width:4,height:4},timeout:480000})
      continue
    }
    if(output%skip)continue
    const target=dir+'/frame'+String(output).padStart(5,'0')+'.jpg'
    if(process.env.RESUME && fs.existsSync(target)){
      const saved=fs.readFileSync(target)
      if(saved.length>128&&saved[0]===255&&saved[1]===216&&saved.at(-2)===255&&saved.at(-1)===217){
        // Keep the frame history, camera, particles and UI identical to a
        // continuous take. Flush in small batches on CPU-only renderers.
        if(output%3===0)await p.screenshot({clip:{x:0,y:0,width:4,height:4},timeout:480000})
        const score=+(await p.locator('#score').textContent()).replace(/[^0-9]/g,'')
        assert.equal(score,ride.score)
        if(output%30===0)console.log('Resumed',output,'points',score,'seconds',Math.round((Date.now()-elapsed)/1000))
        continue
      }
    }
    await p.screenshot({path:target,type:'jpeg',quality:96,timeout:480000})
    const score=+(await p.locator('#score').textContent()).replace(/[^0-9]/g,'')
    if(f%Math.ceil(fps*.5)===0) console.log({t,f,wall:Math.round((Date.now()-elapsed)/1000),score,expected:ride.score,combo:ride.chain,y:ride.y.toFixed(1),air:ride.height.toFixed(1)})
    assert.equal(score,ride.score)
  }
  fs.writeFileSync(dir+'/inputs.json',JSON.stringify({inputs,telemetry}))
  console.log('verified',ride.score,ride.smoothLandings,ride.boosts)
  const length=await p.evaluate(async()=>{
    window.mixed=await window.offlineMix.startRendering()
    return window.mixed.length
  })
  const fd=fs.openSync(dir+'/sound.f32','w')
  const cnt=Math.round(duration*48000)
  const start=Math.round((from+.018)*48000)
  for(let i=0;i<cnt;i+=48000){
    const encoded=await p.evaluate(([at,size])=>{
      const left=window.mixed.getChannelData(0),right=window.mixed.getChannelData(1)
      const samples=new Float32Array(size*2)
      for(let j=0;j<size;j++){samples[2*j]=left[at+j];samples[2*j+1]=right[at+j]}
      const arr=new Uint8Array(samples.buffer)
      let s=''
      for(let j=0;j<arr.length;j+=16000)s+=String.fromCharCode(...arr.subarray(j,Math.min(j+16000,arr.length)))
      return btoa(s)
    },[start+i,Math.min(48000,cnt-i)])
    fs.writeSync(fd,Buffer.from(encoded,'base64'))
  }
  fs.closeSync(fd)
  console.log('sound',cnt,length)
  fs.writeFileSync(dir+'/timing.json',JSON.stringify({name,width,height,fps,from,duration,trackIndex,character,skip,verified:ride.score,landings:ride.smoothLandings,boosts:ride.boosts,frames:frames-Math.round(from*fps)},null,2))
},{personal,viewport:{width,height},touch:width<600,before:async p=>await p.addInitScript(({len,fps})=>{
  window.clock=0
  window.rate=fps
  window.AudioContext=class extends OfflineAudioContext {
    constructor(){super(2,Math.ceil(len*48000),48000);window.offlineMix=this}
    get currentTime(){return window.clock}
    get state(){return 'running'}
  }
  window.Worker=class extends Worker {constructor(...args){
    super(...args)
    this.addEventListener('message',e=>{if(e.data.beats)window.chart=window.chartAfterChange=e.data})
  }}
  window.originalFrame=requestAnimationFrame.bind(window)
  window.q=[]
  window.manual=false
  window.t=performance.now()
  window.requestAnimationFrame=cb=>window.manual?window.q.push(cb):window.originalFrame(cb)
  window.anims=[]
  const orig=Element.prototype.animate
  Element.prototype.animate=function (...args){
    const anim=orig.apply(this,args)
    if(window.manual){
      anim.pause();anim.currentTime=0
      window.anims.push([anim,window.clock,args[1].duration])
    }
    return anim
  }
},{len:duration+from+.3,fps})}).catch(e=>{console.error(e.message.slice(0,1600),e.stack?.slice(-500));process.exitCode=1})
