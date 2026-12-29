import type { Chart } from './analysis.ts'
import { clamp, lerp } from './math.ts'
import { average, percentile } from './music/curves.ts'

/** Centres and ranges belong to this performance. A quiet solo can build
 * tension too. A small absolute floor keeps room noise or a mastering
 * ripple on a sustained note from becoming a full-strength change. */
export function dynamics(c:Chart){
  const n=Math.ceil(c.duration*2)+1
  const body=new Float32Array(n),motion=new Float32Array(n)
  const colour=new Float32Array(n),pitch=new Float32Array(n)
  for(let i=0;i<n;i++){
    const t=i*.5
    const read=(a:Float32Array)=>average(a,t-.76,t+.76)
    const bass=read(c.bass),treble=read(c.sparkle)
    body[i]=.53*read(c.energy)+.27*bass+.2*read(c.mids)
    motion[i]=.51*read(c.onset)+.21*read(c.flux)+.18*treble+.1*read(c.tension)
    colour[i]=treble-bass
    pitch[i]=read(c.contour)
  }
  function relative(array:Float32Array,floor:number){
    const l=percentile(array,.1),h=percentile(array,.9)
    const center=.55*percentile(array,.5)+.225*(l+h)
    const range=Math.max(floor,h-l)
    return (t:number)=>{
      const x=clamp(2*t,0,n-1),i=Math.min(n-2,Math.floor(x))
      return clamp((lerp(array[i],array[i+1],x-i)-center)*1.76/range,-1,1)
    }
  }
  const weight=relative(body,.22),rush=relative(motion,.092)
  const voice=relative(colour,.24),line=relative(pitch,.45)
  return {weight,rush,voice,line}
}
export type Dynamics=ReturnType<typeof dynamics>
