/** Check all displayed frames and all 60 Hz decisions of the previous
 * release, using the exact frozen sources of the earlier browser game. */
import { strict as assert } from 'node:assert'
import { readFileSync as file,writeFileSync as save } from 'node:fs'
import { join } from 'node:path'
import { bundle,digest } from '../../benchmark-bundle.mjs'
const [pcmDir,dir,out]=process.argv.slice(2)
const code=await bundle(true,false,'scripts/research/camera/legacy.ts')
const {mono12k,rhythm,prepare,Ride}=await import('data:text/javascript;base64,'+Buffer.from(code).toString('base64'))
const read=name=>JSON.parse(file(join(dir,name+'.json')))
const {width,height,fps,frames,from,duration,trackIndex}=read('timing')
const {telemetry,inputs}=read('inputs')
assert.deepEqual([width,height,fps,frames,from,duration,trackIndex],[1280,720,30,270,10,9,0])
assert.equal(telemetry.length,frames)
const ref=JSON.parse(file('reports/previous.json')).data.tracks.afterglow
const sha256=digest(file('assets/afterglow.mp3'))
assert.equal(sha256,ref.audioSha256)
const raw=file(join(pcmDir,'afterglow.f32'))
const a=new Float32Array(raw.buffer,raw.byteOffset,raw.length/4)
const l=new Float32Array(a.length/2),r=l.slice()
for(let i=0;i<l.length;i++){l[i]=a[2*i];r[i]=a[2*i+1]}
const chart=prepare(mono12k(l,r),12000)
const ride=new Ride(chart)
const log={song:'afterglow',sha256,fps,from,duration,rider:'Sol',capturedFrames:frames,
  verifiedFrames:0,correctScore:0,correctControl:0,correctGround:0,maxDx:0,maxDy:0,maxHeightError:0}
const timeline=[]
let diving=false,nextBeat=2
for(let i=0;i<2*(from+duration)*fps-1;i++){
  const t=i/60
  ride.advance(t,diving)
  const target=ride.grounded?ride.course.at(ride.x).slope<0:ride.vy<0
  if(target!==diving)timeline.push({at:t,hold:target})
  diving=target
  const beat=rhythm(chart,t)
  if(beat.nearest===nextBeat&&beat.distance<=.012){
    ride.boost(t)
    nextBeat+=Math.max(4,2*ride.chargeBeats)
  }
  ride.events.length=0
  if(t<from||i%2)continue
  const expected=telemetry[log.verifiedFrames++]
  assert.equal(expected.t,t)
  log.correctScore+=+(expected.score===ride.score)
  log.correctControl+=+(expected.hold===diving)
  log.correctGround+=+(expected.grounded===ride.grounded)
  log.maxDx=Math.max(log.maxDx,Math.abs(expected.x-ride.x))
  log.maxDy=Math.max(log.maxDy,Math.abs(expected.y-ride.y))
  log.maxHeightError=Math.max(log.maxHeightError,Math.abs(expected.air-ride.height))
}
assert.deepEqual(timeline,inputs)
log.match=log.correctControl===frames&&log.correctScore===frames&&log.correctGround===frames&&Math.max(log.maxDx,log.maxDy,log.maxHeightError)<.00001
console.log(log)
assert.ok(log.match)
save(out,JSON.stringify(log,null,2)+'\n')
