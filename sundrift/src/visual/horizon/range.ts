import type { World } from '../world.ts'
import { lerp, randomStream, smooth } from '../../math.ts'
import { Form, material } from './form.ts'

/** Rock under the landmark, behind both of the ride's mountain ranges.
 * The two crests have independent profiles. Their end slopes reach below
 * the visible waterline from both the camera and the reflected camera. */
export function foundation(g:Form,w:World) {
  const rand=randomStream(w.seed^0x9ca50db3)
  const {coast}=w
  const rough=.62+.5*w.ridge.rough
  const narrow=coast==='arches'||coast==='glacier'
  const shoulder=coast==='garden'||coast==='reef'||coast==='city'
  const wind=(rand()-.5)*.49
  const mountain=(x:number,r:number,width:number)=>Math.exp(-(((x-r)/width)**2))
  for(const back of [true,false]){
    const steps=back?239:153
    const span=back?1530:918
    const seed=rand()*81
    const heights:number[]=[]
    const timeline=w.passages
    const duration=timeline[timeline.length-1].end
    let index=0
    for(let i=0;i<steps+1;i++){
      const x=span*(2*i/steps-1)
      const n=seed+x*.011
      const peak=.36*Math.sin(n)+.21*Math.sin(2.34*n)+.14*Math.sin(5.41*n)+.29*(rand()-.5)
      // The coast carries a compressed profile of the recording. Keep
      // the most legible part of the outline either side of the centre.
      const clock=duration*smooth(-.69,.69,x/span)
      while(index+1<timeline.length&&timeline[index+1].start<=clock)index++
      const a=timeline[index],b=timeline[Math.min(index+1,timeline.length-1)]
      const emphasis=lerp(a.level,b.level,smooth(a.start,a.end,clock))
      const relief=(back?54:24)*(.72+.58*emphasis)
      const edge=shoulder?.43:1
      const valley=narrow?smooth(104,327,Math.abs(x)):1
      const foot=coast==='arches'?41*mountain(Math.abs(x),386,115):
        coast==='reef'?36*mountain(x,38,172):coast==='garden'?25*mountain(x,0,164):0
      const y=foot+relief*(.75+rough*peak)*valley*lerp(edge,1,smooth(168,547,Math.abs(x)))
      heights.push((y+1)*(1-smooth(span*.68,span,Math.abs(x))))
    }
    const z=back?-249:86
    g.grid(material.RANGE,steps,8,(u,v)=>{
      const x=(u*2-1)*span
      const h=heights[Math.round(u*steps)]
      const q=seed+x*.0063
      const rise=1-Math.abs(2*v-1)**1.43
      const y=lerp(-94,h,rise)+4.2*Math.sin(q*5.34+v*3)+1.2*Math.cos(q*13-v)
      const fac=v-.5
      return [x+fac*(h*wind+27*Math.sin(q*2.7)),y,z+fac*238+30*Math.cos(q*1.6)+15*Math.sin(5.81*q)]
    },back?.22:.72)
  }
}
