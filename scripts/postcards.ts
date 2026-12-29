import { Studio } from '../src/visual/studio.ts'
import { RideWorld } from '../src/visual/ride-world.ts'
import { worldFor } from '../src/visual/world.ts'
import { songs } from '../src/catalog.ts'
import { decodeSong } from '../src/sound.ts'
import { Ride } from '../src/physics.ts'
import { rhythm } from '../src/analysis.ts'

// Render the tracks' actual scenery with the in-game camera and shaders.
// The library uses these small previews so it never downloads six songs
// just to paint the selection screen.
const canvas=document.createElement('canvas')
const studio=new Studio(canvas),world=new RideWorld(studio)
document.body.appendChild(canvas)
async function start(){
  await studio.prepare([0,1,2].map(()=>document.createElement('canvas')))
  studio.active.root.visible=false
  for(const item of [world.spray,world.trail,world.lights,world.liftoff])item.group.removeFromParent()
}
let rider:Ride,index=-1
async function render(i:number,time:number) {
  if(index!==i){
    const t=await decodeSong(songs[i],i,new AbortController().signal)
    rider=new Ride(t.chart)
    index=i
  }
  const r=rider
  if(r.time>time)rider=new Ride(r.chart)
  const holds=rider.chart.plan!.reference!.holds
  let k=0
  while(rider.time+1/120<=time+1e-8){
    while(holds[k]&&holds[k].end<=rider.time+1e-7)k++
    rider.advance(Math.min(time,rider.time+1/60),!!holds[k]&&holds[k].start<=rider.time+1e-7)
    rider.events.length=0
  }
  world.draw(rider,rhythm(rider.chart,time),.7,false)
  const {name,coast}=worldFor(rider.chart)
  return {title:songs[i].title,name,coast,bpm:rider.chart.bpm,
    picture:canvas.toDataURL('image/webp',.88)}
}
Object.assign(window,{start,render})
