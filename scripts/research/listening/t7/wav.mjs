/** Minimal PCM reader. Integer and float WAV, mono or stereo, resampled
 * to the detector's 48 kHz with a fixed windowed sinc when required. */
import {readFileSync as file} from 'node:fs'
export function wav(path){
 const b=file(path),v=new DataView(b.buffer,b.byteOffset,b.length)
 let p=12,fmt=null
 while(p+8<=b.length){
  const id=b.toString('latin1',p,p+4),n=v.getUint32(p+4,true)
  if(id==='fmt '){
   let tag=v.getUint16(p+8,true)
   if(tag===0xfffe)tag=v.getUint16(p+32,true)
   fmt={tag,ch:v.getUint16(p+10,true),rate:v.getUint32(p+12,true),bits:v.getUint16(p+22,true)}
  }
  if(id==='data'){
   const size=fmt.bits/8,at=p+8,frames=Math.floor(Math.min(n,b.length-at)/size/fmt.ch)
   const out=Array.from({length:fmt.ch},()=>new Float32Array(frames))
   for(let i=0;i<frames;i++)for(let c=0;c<fmt.ch;c++){
    const q=at+(i*fmt.ch+c)*size
    out[c][i]=fmt.tag===3?(size===8?v.getFloat64(q,true):v.getFloat32(q,true)):size===2?v.getInt16(q,true)/32768:size===3?((v.getUint8(q)|v.getUint8(q+1)<<8|v.getInt8(q+2)<<16)/8388608):v.getInt32(q,true)/2147483648
   }
   return {rate:fmt.rate,channels:out}
  }
  p+=8+n+(n&1)
 }
 throw Error('No samples in '+path)
}
export function resample(x,from,to=48000){
 if(from===to)return x
 const g=(a,b)=>b?g(b,a%b):a,d=g(from,to),up=to/d,down=from/d
 const cut=Math.min(1,up/down)*.97,half=Math.ceil(24/cut),taps=[]
 for(let k=0;k<up;k++){
  const h=new Float64Array(2*half),f=k/up
  let s=0
  for(let j=0;j<2*half;j++){
   const t=j-half+1-f,w=Math.abs(t)<half?.5+.5*Math.cos(Math.PI*t/half):0
   h[j]=(t===0?cut:Math.sin(Math.PI*cut*t)/(Math.PI*t))*w;s+=h[j]
  }
  taps.push(h.map(a=>a/s))
 }
 const n=Math.floor(x.length*to/from),y=new Float32Array(n)
 for(let i=0;i<n;i++){
  const q=i*down,at=Math.floor(q/up),h=taps[q%up]
  let s=0
  for(let j=0;j<2*half;j++)s+=(x[at+j-half+1]||0)*h[j]
  y[i]=s
 }
 return y
}
export function stereo48(path){
 const {rate,channels}=wav(path)
 const l=resample(channels[0],rate),r=channels.length>1?resample(channels[1],rate):l
 return [l,r]
}
