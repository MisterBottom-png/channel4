import {random} from './controls.mjs'
/** Calibration chirps with randomized origin, amplitude, duration and
 * speed. They are never used to generate or augment a player's audio. */
export const scenes=['overlap','fade','pedal','exchange','rest','near','unison','separate','simultaneous']
export function* cases(split='dev'){
 if(!['dev','reserve'].includes(split))throw Error('Missing split')
 const start=split==='dev'?113:2003,total=split==='dev'?16:32
 for(let seed=start;seed<start+total;seed++)for(const type of scenes)for(const sign of [-1,1])yield {seed,type,sign}
}
const note=f=>69+12*Math.log2(f/440)
export function scene({seed,type,sign}){
 const g=random(8752+seed*197)
 const rate=12000,duration=8+2.4*g(),mid=duration*(.43+.14*g())
 const center=322+160*g(),slope=14+17*g(),competing=12+17*g()
 const join=.7+.93*g(),amp=.20+.105*g(),rival=.14+.31*g()
 const pcm=new Float32Array(Math.round(rate*duration)),labels=[]
 const ramp=(x,w)=>Math.max(0,Math.min(x/w,1))
 let a=2*Math.PI*g(),b=2*Math.PI*g()
 for(let i=0;i<pcm.length;i++){
   const t=i/rate,d=t-mid
   const gap=type==='near'?-Math.abs(d)-.97:type==='separate'?d-6.3:d
   const f=center+sign*slope*gap
   const h=type==='pedal'?center:type==='unison'?f:center-sign*competing*gap
   const v=type==='rest'?ramp(Math.abs(d)-.63,.036):1
   const w=(type==='simultaneous'?1:ramp(t-join,.057))*(type==='fade'?ramp(duration-t-join,.07):1)
   const mix=type==='exchange'?ramp(d+.46,.92):.5
   const y=amp*v*(1.55-1.10*mix)*Math.sin(a)+rival*w*(.56+.88*mix)*Math.sin(b)
   pcm[i]=y+.0001*(g()-.5)
   a+=2*Math.PI*f/rate;b+=2*Math.PI*h/rate
   if(i%480===0)labels.push({t,x:v?note(f):0,y:w?note(h):0})
 }
 return {pcm,rate,labels,mid,join}
}
