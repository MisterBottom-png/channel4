/** Shared by Node and Chromium so that both execute the same source. */
import {checksum} from '../../../../src/music/integrity.ts'
import {load as loadT6} from '../triple/correction.ts'
import {load as loadT7} from './detector.ts'
/** Code-only stereo program, no recording. Deterministic integer noise. */
export function program(seconds:number){
 const n=seconds*48000,l=new Float32Array(n),r=new Float32Array(n);let s=77
 const noise=()=>{s=Math.imul(s,1664525)+1013904223>>>0;return s/2**31-1}
 const beat=Math.round(48000*60/174)
 for(let i=0;i<n;i++){
  const t=i%beat,b=Math.floor(i/beat),q=i%(beat>>1),x=noise()
  const kick=b%4===0||b%8===5?.8*Math.exp(-t/4000)*Math.sin(t*(.0065+.03*Math.exp(-t/600))):0
  const snare=b%4===2?.55*Math.exp(-t/3500)*(x+.5*Math.sin(t*.026)):0,hat=.16*Math.exp(-q/700)*x*(q%2?1:-1)
  const bass=.22*Math.sin(i*.0072+2*Math.sin(i*.0036))*(.6+.4*Math.sin(i*.00021)),pad=.05*Math.sin(i*.043)+.05*Math.sin(i*.0576)
  l[i]=kick+snare+hat*.8+bass+pad;r[i]=kick+snare+hat*1.1+bass-pad*.6
 }
 return {l,r}
}
const text=new TextEncoder()
export function trial(arm:'t6'|'t7',model:any,l:Float32Array,r:Float32Array){
 const start=performance.now(),d=arm==='t6'?loadT6(model):loadT7(model),ev=d.detect(l,r),ms=performance.now()-start
 // Decisions are kinds and times. Strength, decay and spread are display values.
 return {ms,events:ev.length,decisions:checksum(text.encode(JSON.stringify(ev.map(e=>[e.kind,e.peak])))),display:ev.flatMap(e=>[e.start,e.end,e.strength,e.evidence,e.spread])}
}
export function logits(model:Uint8Array,l:Float32Array,r:Float32Array){const a=loadT7(model).hear(l,r);return checksum(new Uint8Array(a.buffer,a.byteOffset,a.byteLength))}
