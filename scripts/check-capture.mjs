/** Replay a scripted video capture against the current game. This verifies
 * the scoring and motion in inputs.json, separately from image encoding.
 * See README.md for the source of the interleaved stereo PCM files. */
import { readFileSync as file,writeFileSync as save } from 'node:fs'
import { join } from 'node:path'
import { strict as assert } from 'node:assert'
import { digest } from './benchmark-bundle.mjs'
import { mono12k } from '../src/music/input.ts'
import { prepare } from '../src/prepare.ts'
import { Ride } from '../src/physics.ts'
import { observe } from '../src/ride-log.ts'
import { rhythm } from '../src/analysis.ts'
const [pcmDir,dir,out]=process.argv.slice(2)
const read=p=>JSON.parse(file(p))
const meta=read(join(dir,'timing.json'))
const recorded=read(join(dir,'inputs.json'))
const {fps,duration,from,trackIndex}=meta
assert.equal(fps,30,'This check uses the 30 fps capture profile.')
assert.equal(duration*fps,recorded.telemetry.length)
function privateChart(path){
  assert.equal(trackIndex,0)
  const raw=file(path,'utf8')
  const tag='<script type="application/json" id="private-soundtrack">'
  const pos=raw.indexOf(tag)
  assert.ok(pos>=0,'A personal build is required')
  const body=raw.slice(pos+tag.length)
  const {name,track,chart}=JSON.parse(body.slice(0,body.indexOf('</script>')))
  assert.ok(chart.plan.checked.misses===0)
  for(const key of Object.keys(chart)){
    if(Array.isArray(chart[key])&&typeof chart[key][0]==='number')chart[key]=Float32Array.from(chart[key])
  }
  for(const key of ['supportedBeats','supportedBars'])chart.tracking[key]=Float32Array.from(chart.tracking[key])
  return {song:name,sha256:digest(Buffer.from(track,'base64')),chart}
}
function standardChart(){
  const names=['afterglow','paper-skies','iron-tide','void-signal','neon-current','wild-horizon']
  const song=names[trackIndex]
  assert.ok(song)
  const library=read('engine/library.json')
  const data=file('engine/library.bin')
  assert.equal(digest(data),library.hash)
  const cache=new Float32Array(data.buffer,data.byteOffset,data.length/4)
  const {index,length,sha256}=library.entries.find(e=>e.name===song+'.mp3')
  assert.equal(digest(file('assets/'+song+'.mp3')),sha256)
  const inFile=file(join(pcmDir,song+'.f32'))
  const a=new Float32Array(inFile.buffer,inFile.byteOffset,inFile.length/4)
  const left=new Float32Array(a.length/2),right=left.slice()
  for(let i=0;i<left.length;i++){left[i]=a[2*i];right[i]=a[2*i+1]}
  const chart=prepare(mono12k(left,right),12000,{beat:cache.slice(index,index+length),bar:cache.slice(index+length,index+2*length)})
  return {chart,sha256,song}
}
const {song,sha256,chart}=process.env.PERSONAL?privateChart(process.env.PERSONAL):standardChart()
const ride=new Ride(chart)
const detail=observe(ride)
const log={song,sha256,fps,from,duration,rider:['Sol','Nyx','Kai'][meta.character],
  capturedFrames:recorded.telemetry.length,verifiedFrames:0,correctScore:0,correctGround:0,correctControl:0,
  maxDx:0,maxDy:0,maxHeightError:0,events:[]}
let diving=false,nextBeat=2
for(let i=0;i<2*(from+duration)*fps-1;i++){
  const t=i/60
  ride.advance(t,diving)
  diving=ride.grounded?ride.course.at(ride.x).slope<0:ride.vy<0
  const beat=rhythm(chart,t)
  if(beat.nearest===nextBeat&&beat.distance<=.012){
    detail.boost(t,ride.boost(t))
    nextBeat+=Math.max(4,2*ride.chargeBeats)
  }
  for(const event of ride.events.splice(0)){
    if(event.at>=from)log.events.push({time:event.at-from,kind:event.type})
  }
  if(t<from||i%2)continue
  const ref=recorded.telemetry[log.verifiedFrames++]
  assert.equal(ref.t,t)
  log.correctScore+=+(ref.score===ride.score)
  log.correctGround+=+(ref.grounded===ride.grounded)
  log.correctControl+=+(ref.hold===diving)
  log.maxDx=Math.max(log.maxDx,Math.abs(ref.x-ride.x))
  log.maxDy=Math.max(log.maxDy,Math.abs(ref.y-ride.y))
  log.maxHeightError=Math.max(log.maxHeightError,Math.abs(ref.air-ride.height))
}
const trace=detail.complete()
log.contacts=trace.contacts.filter(c=>c.time>=from&&c.time<from+duration)
log.passes=trace.passes.filter(p=>p.time>=from&&p.time<from+duration)
log.boosts=trace.boosts.filter(b=>b.time>=from&&b.time<from+duration)
log.match=log.correctControl===log.capturedFrames&&log.correctScore===log.capturedFrames&&log.correctGround===log.capturedFrames&&
  Math.max(log.maxDx,log.maxDy,log.maxHeightError)<.00001
console.log(song,log.match,log.verifiedFrames,log.correctScore,log.maxDx,log.maxDy)
if(out)save(out,JSON.stringify(log,null,2)+'\n')
assert.ok(log.match)
