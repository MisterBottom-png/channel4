/** Independent nonmusical oscillators. Each scene is a dimension of
 * the probe, not an instrument or a musical transcription target. */
import {random} from './controls.mjs'
export const toneScenes=['soloUp','soloDown','pedal','upperPedal','cross','contrary','vibrato','overtone','noFundamental','bursts','octaves','quiet','offTune','noise','unvoiced','rests']
export function testTone(seed,kind,appendix=null) {
 const rng=random(seed*387+11),rate=12000
 const duration=appendix===null?10:12,base=appendix===null?226+178*rng():300
 const delta=appendix===null?10+19*rng():20
 const first=kind==='soloDown'?base+delta*duration:base
 const speed=kind==='soloDown'?-delta:delta
 const note=f=>69+12*Math.log2(f/440)
 const x=new Float32Array(rate*duration),label=[]
 const main=kind==='quiet'?.07:.25
 let drone=rng()*87+93
 if(appendix!==null)drone=180
 if(kind==='upperPedal')drone=base+delta*duration+141
 if(kind==='cross'||kind==='contrary')drone=base+delta*duration*.56
 if(kind==='octaves')drone=base*.5
 const solo=['soloUp','soloDown','rests','vibrato','offTune','overtone','noFundamental','unvoiced'].includes(kind)
 const amp=appendix??(solo?0:.19+.32*rng())
 const detune=kind==='offTune'?(.23+.19*rng()):0
 let u=0,v=0
 for(let i=0;i<x.length;i++){
   const t=i/rate
   const c=kind==='offTune'?440*2**((Math.round(note(base))+detune-69)/12):first+t*speed
   const lead=kind==='vibrato'?c*(1+.012*Math.sin(2*Math.PI*5.7*t)):c
   const bass=kind==='contrary'?drone+delta*(duration/2-t):drone
   const rest=kind==='unvoiced'||kind==='rests'&&((t>2&&t<3.6)||(t>6.3&&t<8.6))
   if(i%480===0)label.push({t,lead:rest?0:note(lead),rival:amp?note(bass):0})
   const noise=kind==='noise'||kind==='unvoiced'?.30*rng()-.15:kind==='bursts'?.37*Math.exp(-(t%.31)*55)*(rng()-.5):0
   const tone=kind==='overtone'?.39*Math.sin(u)+Math.sin(u*2)+.55*Math.sin(u*3)+.19*Math.sin(u*4):
      kind==='noFundamental'?Math.sin(2*u)+.62*Math.sin(3*u)+.42*Math.sin(5*u):Math.sin(u)
   x[i]=(rest?0:main*tone)+amp*Math.sin(v)+noise
   u+=2*Math.PI*(lead+speed/(2*rate))/rate;v+=2*Math.PI*bass/rate
 }
 return {x,label,rate,detune}
}
