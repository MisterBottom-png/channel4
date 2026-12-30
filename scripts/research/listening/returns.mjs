/** Abstract descriptor controls. There is no waveform, melody or named
 * source. Ordered sparse feature vectors mix with unrelated backgrounds.
 * The detector receives test intervals here to isolate matching from
 * segmentation. A separate waveform trial estimates its own intervals. */
import {random} from './controls.mjs'
import {identifyReturns} from '../../../src/music/motif.ts'
import {seal,sha} from './inputs.mjs'
import {readFileSync as file} from 'node:fs'
import {seeds} from './bursts.mjs'
export function probe(seed,set,kind){
 const rng=random(seed*743+613)
 const control=set==='dev'
 const w=12,hop=5
 const fields=Array.from({length:18},()=>{
  const col=Float32Array.from({length:w},()=>rng()**6*.8)
  col[Math.floor(12*rng())]+=1
  return col
 })
 const a=35+Math.floor(30*rng())
 const shift=kind==='key'||kind==='all'?Math.floor(1+rng()*11):0
 const size=kind==='stretch'||kind==='all'?Math.round(a*(rng()<.5?(control?.855:.80):(control?1.13:1.21))):a
 const gap=31
 const n=a+size+gap
 const profile=new Float32Array(w*n),strength=new Float32Array(n)
 const cuts=6+Math.floor(rng()*3)
 function write(start,length,other){
  for(let i=0;i<length;i++){
   const p=i/length,u=other?p+Math.sin(p*8)*.008:p
   const late=kind==='ending'&&other&&p>.842
   const k=kind==='single'||kind==='drums'?0:Math.min(cuts-1,Math.floor(cuts*u))+(late||kind==='different'&&other?10:0)
   const change=kind==='reorder'&&other?cuts-k-1:k
   const level=kind==='quiet'&&other?.33:1
   const add=kind==='layer'||kind==='all'?(control?.36:.52):.08
   const noisy=kind==='drums'||kind==='same-band'
   const silent=(kind==='single'||noisy)&&i%6===0
   for(let j=0;j<w;j++){
    const v=noisy?(i%4===0?.34:.017)*rng():fields[change][j]
    const b=other?add*fields[12+(i>>3)%4][j]:.04*rng()
    profile[(start+i)*w+(j+(other?shift:0))%12]=silent?0:level*(v+b+.055*rng())/4
   }
   strength[start+i]=silent?0:noisy?.15:level*.84
  }
 }
 write(0,a,false);write(a+gap,size,true)
 const parts=[{start:0,end:a/hop,origin:'section'},{start:(a+gap)/hop,end:n/hop,origin:'section'}]
 return {input:{profile,hz:hop,strength,duration:n/hop},parts,shift}
}
const [set,out]=process.argv.slice(2)
const variants=['same','stretch','key','layer','quiet','ending','all','reorder','different','drums','same-band','single']
const rows=[]
for(const seed of seeds(set))for(const kind of variants){
 const {input,parts,shift}=probe(seed,set,kind)
 const [link]=identifyReturns(input,parts)
 rows.push({kind,seed,hash:sha(input.profile),expectedShift:shift,found:link??null})
}
seal(out,{rows,set,code:{input:sha(file('scripts/research/listening/returns.mjs')),solver:sha(file('src/music/motif.ts'))}})
