import { clamp, lerp, randomStream, smooth } from '../../math.ts'
import type { World, Coast } from '../world.ts'

/** Angles are in radians. A zero moon radius leaves a world without
 * the secondary gas giant. Its primary light still illuminates the sea. */
export const settings={
  arches: {id:0,name:'Meridian',sky:'Coral sunset',bearing:.041,sun:.116,alt:.058,radius:.065,moon:.042,orbit:.49,high:.161,cloud:.51,night:.12,foothill:.60},
  garden: {id:1,name:'The Everflower',sky:'Rose dawn',bearing:.175,sun:.337,alt:.077,radius:.056,moon:.031,orbit:.441,high:.127,cloud:.86,night:.01,foothill:.45},
  caldera:{id:2,name:'The Crucible',sky:'Solar eclipse',bearing:.169,sun:.326,alt:.091,radius:.072,moon:0,orbit:0,high:0,cloud:.76,night:.37,foothill:.49},
  glacier:{id:3,name:'The Blue Vault',sky:'Polar night',bearing:.076,sun:-.024,alt:.024,radius:.031,moon:0,orbit:0,high:0,cloud:.19,night:.92,foothill:.54},
  city:   {id:4,name:'The Zenith',sky:'Electric twilight',bearing:.225,sun:.28,alt:.067,radius:.049,moon:.126,orbit:-.268,high:.077,cloud:.27,night:.85,foothill:.29},
  sails:  {id:5,name:'The Wind Harp',sky:'Twin suns',bearing:.207,sun:.321,alt:.074,radius:.061,moon:0,orbit:0,high:0,cloud:.64,night:.025,foothill:.49},
  reef:   {id:6,name:'Pearl Cathedral',sky:'Moonlit lagoon',bearing:.129,sun:.321,alt:.094,radius:.062,moon:0,orbit:0,high:0,cloud:.34,night:.95,foothill:.46},
} satisfies Record<Coast,{id:number,name:string,sky:string,bearing:number,sun:number,alt:number,radius:number,moon:number,orbit:number,high:number,cloud:number,night:number,foothill:number}>

interface Outlook {
  side:number
  distance:number
  turn:number
  light:number
  tone:number
}
function plan(w:World){
  const featured=settings[w.coast]
  const rng=randomStream(w.seed^0xb2c4971)
  const {signature:s}=w
  const side=w.orbit.side
  const breadth=.936+.137*rng()+.095*(s.balance-.5)
  const scale=.965+.076*rng()+.056*(s.heat-.5)
  const heading=.038*(rng()-.5)
  const patterns=new Map<number,Outlook>()
  const repeated=new Set(w.passages.filter(p=>p.visit>0).map(p=>p.motif))
  // Very short fragments leave less time for a turn. Apply this bound
  // to every visit to the motif, so a short reprise still lines up.
  const extent=new Map<number,number>()
  for(const [i,p] of w.passages.entries()){
    const seconds=Math.min(p.end-p.start,i?p.start-w.passages[i-1].start:Infinity)
    const limit=clamp(seconds/4)
    extent.set(p.motif,Math.min(limit,extent.get(p.motif)??1))
  }
  const stops:{time:number,view:Outlook}[]=[]
  // A repeated musical section looks back at the same face of the
  // landmark. The intervening scenery is continuous, including on seeks.
  for(const p of w.passages){
    const motif=p.motif
    const room=extent.get(motif)??1
    let view=patterns.get(motif)
    if(!view){
      const arrival=p.launch||repeated.has(motif)
      const depth=clamp(.19+.58*p.level+.21*p.bright+.22*Number(arrival))
      view={
        side:room*(.148*(rng()-.5)+.083*(p.bright-.5)),
        distance:lerp(1.09,1.254-.251*depth,room),
        turn:room*(.46*(rng()-.5)+.16*p.tint),
        light:clamp(.16+.51*p.bright+.19*p.level+.15*Number(arrival)),
        tone:clamp(.45+1.47*p.tint+.27*(p.level-.5)),
      }
      patterns.set(motif,view)
    }
    stops.push({time:p.start,view})
    // Travel around the headland over the phrase. Long sections receive
    // extra bends at a low angular velocity, independent of frame rate.
    const length=p.end-p.start
    const n=Math.max(1,Math.round(length/(11.7-2.85*s.rhythm)))
    for(let i=1;i<n;i++){
      const sign=(i+motif)%2?1:-1
      stops.push({time:p.start+length*i/n,view:{
        side:sign*(.101+.059*rng()),
        distance:1.172+.148*rng()-.096*p.level,
        turn:sign*(.127+.177*rng()),
        light:clamp(view.light*(.53+.36*rng())+.145*p.level),
        tone:clamp(view.tone+.51*(rng()-.5)),
      }})
    }
  }
  const last=w.passages[w.passages.length-1]
  const end=stops[stops.length-1].view
  const sail=clamp((last.end-last.start)/5)
  stops.push({time:last.end,view:{...end,side:end.side-.072*sail,turn:end.turn-.21*sail,distance:end.distance+.068*sail}})
  return {featured,side,breadth,scale,heading,stops}
}
export type Journey=ReturnType<typeof plan>
const cache=new WeakMap<World,Journey>()
export function journey(w:World){
  let j=cache.get(w)
  if(!j){j=plan(w);cache.set(w,j)}
  return j
}

/** Short screens need more room above the horizon for the song clock.
 * Apply one vertical adjustment to land, moons and primary lights. */
export function headroom(aspect:number,screenHeight:number){
  const narrow=1-smooth(1,1.18,aspect)
  return lerp(.816+.184*smooth(283,493,screenHeight),.608+.392*smooth(525,872,screenHeight),narrow)
}

export function approach(j:Journey,t:number,reduced=false){
  const stops=j.stops
  let i=0,k=stops.length-1
  while(i+1<k){
    const h=(i+k)>>1
    if(stops[h].time<=t)i=h
    else k=h
  }
  const f=smooth(stops[i].time,stops[k].time,t)
  const a=stops[i].view,b=stops[k].view
  const amount=reduced?.19:1
  return {
    side:lerp(a.side,b.side,f)*amount,
    turn:lerp(a.turn,b.turn,f)*amount,
    distance:lerp(1.099,lerp(a.distance,b.distance,f),amount),
    light:lerp(a.light,b.light,f),
    tone:lerp(a.tone,b.tone,f)
  }
}
