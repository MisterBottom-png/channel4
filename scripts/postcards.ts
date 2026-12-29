import { Studio } from '../src/visual/studio.ts'
import { RideWorld } from '../src/visual/ride-world.ts'
import { worldFor } from '../src/visual/world.ts'
import { journey } from '../src/visual/horizon/journey.ts'
import { songs } from '../src/catalog.ts'
import { decodeFile, decodeSong, type Track } from '../src/sound.ts'
import { Ride } from '../src/physics.ts'
import { rhythm } from '../src/analysis.ts'

// Render the tracks' actual scenery with the in-game camera and shaders.
// The library uses these small previews so it never downloads six songs
// just to paint the selection screen.
const canvas=document.createElement('canvas')
const studio=new Studio(canvas),world=new RideWorld(studio)
document.body.appendChild(canvas)
async function start(film=false){
  await studio.prepare([0,1,2].map(()=>document.createElement('canvas')))
  if(film)return
  studio.active.root.visible=false
  for(const item of [world.spray,world.trail,world.lights,world.liftoff])item.group.removeFromParent()
}
let rider:Ride,index=-1,track:Track,previous=-1
async function select(i:number,pilot=0){
  if(index===i)return
  const signal=new AbortController().signal
  track=songs[i]?await decodeSong(songs[i],i,signal):
    await decodeFile(document.querySelector('input')!.files![0],signal)
  studio.choose(pilot)
  rider=new Ride(track.chart)
  index=i
  previous=-1
}

function draw(time:number){
  if(rider.time>time+1e-7){rider=new Ride(track.chart);previous=-1}
  const holds=rider.chart.plan!.reference!.holds
  let k=0
  while(rider.time+1/120<=time+1e-8){
    while(holds[k]&&holds[k].end<=rider.time+1e-7)k++
    rider.advance(Math.min(time,rider.time+1/60),!!holds[k]&&holds[k].start<=rider.time+1e-7)
    if(time-rider.time>.72)rider.events.length=0
  }
  const dt=previous<0?.7:Math.max(.001,time-previous)
  world.draw(rider,rhythm(rider.chart,time),dt,false,rider.events.splice(0))
  previous=time
}

async function render(i:number,time:number) {
  await select(i)
  draw(time)
  const {name,coast}=worldFor(rider.chart)
  return {title:songs[i].title,name,coast,bpm:rider.chart.bpm,
    picture:canvas.toDataURL('image/webp',.88)}
}

// Clean gameplay takes use the verified control sequence. Preserve the
// decoded stereo excerpt at the same timestamps as the frame clock.
async function take(i:number,pilot:number,from:number,duration:number){
  await select(i,pilot)
  const {audio,chart,title}=track
  if(from<0||from+duration>audio.duration||chart.plan!.checked.misses)throw Error('Invalid take')
  const habitat=worldFor(chart)
  const start=Math.round(from*audio.sampleRate),n=Math.round(duration*audio.sampleRate)
  const pcm=new Float32Array(2*n)
  for(let ch=0;ch<2;ch++){
    const channel=audio.getChannelData(Math.min(ch,audio.numberOfChannels-1))
    for(let j=0;j<n;j++)pcm[2*j+ch]=channel[start+j]
  }
  let bytes=''
  const raw=new Uint8Array(pcm.buffer)
  for(let j=0;j<raw.length;j+=8192)bytes+=String.fromCharCode(...raw.subarray(j,j+8192))
  const {name,sky}=journey(habitat).featured
  return {name,sky,coast:habitat.coast,world:habitat.name,title,from,duration,pilot,
    rate:audio.sampleRate,audio:btoa(bytes)}
}
function frame(time:number,warmup=false){
  draw(time)
  if(warmup)return
  return {t:time,score:rider.score,grounded:rider.grounded,
    image:canvas.toDataURL('image/jpeg',.965).split(',')[1]}
}
Object.assign(window,{start,render,take,frame})
