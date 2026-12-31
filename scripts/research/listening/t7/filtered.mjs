/** Same song through a fixed equalizer: how many calls stay within 10 ms?
 * Development material only (neurofunk N13-N14 mixes and code-only program).
 * usage: filtered.mjs MODEL OUT.json WAV [WAV..] */
import {readFileSync as file,writeFileSync as save} from 'node:fs'
import {pair} from '../metrics.mjs'
import {load} from './detector.ts'
import {stereo48} from './wav.mjs'
import {program} from './bench-entry.ts'
const [model,out,...songs]=process.argv.slice(2),t7=load(new Uint8Array(file(model))),kinds=['impact','strike','tick']
// Standard shelving and peaking filters (audio EQ cookbook).
function shape(x,type,f,dB,q=.7){
 const A=10**(dB/40),w=2*Math.PI*f/48000,c=Math.cos(w),s=Math.sin(w)/(2*q),r=2*Math.sqrt(A)*s,g=type==='low'?1:-1
 const [b0,b1,b2,a0,a1,a2]=type==='peak'?[1+s*A,-2*c,1-s*A,1+s/A,-2*c,1-s/A]:
  [A*(A+1-g*(A-1)*c+r),g*2*A*(A-1-g*(A+1)*c),A*(A+1-g*(A-1)*c-r),A+1+g*(A-1)*c+r,-g*2*(A-1+g*(A+1)*c),A+1+g*(A-1)*c-r]
 const y=new Float32Array(x.length);let p=0,q1=0,u=0,v=0
 for(let i=0;i<x.length;i++){const z=(b0*x[i]+b1*p+b2*q1-a1*u-a2*v)/a0;q1=p;p=x[i];v=u;u=z;y[i]=z}
 return y
}
const looks={bright:x=>shape(shape(x,'low',150,-6),'high',5000,6),dark:x=>shape(shape(x,'low',150,6),'high',5000,-6),nasal:x=>shape(x,'peak',1200,8)}
const calls=(l,r)=>{const e=t7.detect(l,r);return kinds.map(k=>e.filter(q=>q.kind===k).map(q=>q.peak))},rows=[]
const inputs=[['program',program(60)],...songs.map(f=>{const [l,r]=stereo48(f);return [f.split('/').pop(),{l:l.subarray(0,48000*90),r:r.subarray(0,48000*90)}]})]
for(const [name,{l,r}] of inputs){const a=calls(l,r);for(const [look,fn] of Object.entries(looks)){
 // Scale down first so the boosted copy cannot clip.
 const b=calls(fn(l.map(v=>v*.4)),fn(r.map(v=>v*.4))),same=kinds.map((_,k)=>pair(a[k],b[k],.01).matches.length)
 rows.push({name,look,agreement:kinds.map((_,k)=>a[k].length+b[k].length?+(200*same[k]/(a[k].length+b[k].length)).toFixed(1):null),before:a.map(q=>q.length),after:b.map(q=>q.length)})}}
save(out,JSON.stringify(rows,null,1)+'\n');for(const q of rows)console.log(q.name,q.look,'agreement kick/snare/cymbal',q.agreement.join('/'),q.before.join('/'),'->',q.after.join('/'))
