/** Blinded, offline inference. Unknown scenes remain in the output.
 * No mask, metadata, source name, or reference label enters inference. */
import {readFileSync as file,writeFileSync as save} from 'node:fs'
import {join} from 'node:path'
import {pathToFileURL} from 'node:url'
import {run} from '../../../src/music/pass.ts'
import {readTimbre,timbreSteps,READOUT} from '../../../src/music/timbre.ts'
import {COLOR,GLOBAL,LOCAL} from '../../../src/music/color.ts'
import {clamp,smooth} from '../../../src/math.ts'
import {sha,seal,unseal} from './inputs.mjs'
import {pack} from './pack-timbre.mjs'

/** Reference DSP cue only. Sustained tone/motion are weak evidence of a
 * voice. This control is not suitable for asserting instrument labels. */
export function analytic(raw){
 const n=raw.length/COLOR,p=new Uint8Array(n*READOUT)
 for(let f=0;f<n;f++){
   const k=f*COLOR,z=f*READOUT
   const steady=raw[k+40]/127,attack=raw[k+41]/127,noise=raw[k+42]/127,tone=raw[k+43]/127
   const power=new Float32Array(8)
   for(let j=0;j<4;j++){
     const l=k+GLOBAL+j*LOCAL,b=z+24+j*9
     if(!raw[l+16])continue
     const pitch=raw[l+17]*37/127+62
     const level=raw[l+18]/127,conf=raw[l+19]/127
     const persistence=raw[l+23]/127,turns=raw[l+26]/127
     const variation=raw[l+25]/127,bright=(raw[l+4]+raw[l+5]+raw[l+6]+raw[l+7])/508
     const flow=raw[l+27]/127
     const modulation=smooth(.04,.31,variation)*(1-smooth(.62,.95,variation))*smooth(.05,.4,flow)
     const mid=smooth(39,53,pitch)*(1-smooth(78,88,pitch))
     const rich=clamp(bright*2.7),v=.19*level+.26*persistence+.35*modulation+.2*steady
     const noiseVoice=smooth(.025,.25,noise)
     const cues=[
       (1-smooth(44,56,pitch))*persistence,
       mid*(.4*rich+.35*attack+.25*flow),
       (.6*attack+.4*steady)*(1-.7*variation),
       steady*persistence*(1-bright)*(1-.5*variation),
       rich*(.4*persistence+.35*modulation+.25*turns),
       mid*(.9*v+.1*noiseVoice),mid*(.28*noiseVoice+.34*(1-persistence)+.38*variation),.5*(1-level+noise)
     ]
     for(let c=0;c<8;c++){
       const score=clamp(cues[c])
       p[b+c]=Math.round(255*score)
       power[c]=Math.max(power[c],score*(.36+.44*level+.2*tone))
     }
     p[b+8]=Math.round(255*conf)
   }
   for(let c=0;c<8;c++){
     p[z+c]=p[z+16+c]=Math.round(power[c]*255)
     p[z+8+c]=Math.round(power[c]*attack*255)
   }
 }
 return p
}
export function forecasts(engine){
 if(engine==='dsp')return {read:analytic,simd:false,checkpoint:'dsp'}
 const source=engine.endsWith('.packed.json')?JSON.parse(file(engine)):pack(engine)
 const m=readTimbre(source)
 return {read:x=>run(timbreSteps(x,m)),simd:m.simd,checkpoint:sha(file(engine)),weights:source.digest}
}
export function predict(directory,engine,dest){
 const path=join(directory,'input.json')
 const {data,count,features,frames}=unseal(path)
 const x=new Int8Array(file(join(directory,data.name+'.bin')))
 if(sha(x)!==data.sha||features!==COLOR||x.length!==count*features*frames)throw Error('Invalid inputs')
 const {read,...backend}=forecasts(engine)
 const out=new Uint8Array(count*frames*READOUT),ms=[]
 for(let i=0;i<count;i++){
   const one=x.subarray(i*frames*features,(i+1)*frames*features)
   const start=performance.now()
   const raw=read(one)
   ms.push(performance.now()-start)
   out.set(raw,i*frames*READOUT)
 }
 save(dest+'.bin',out,{flag:'wx',mode:0o600})
 const source=sha(file(new URL(import.meta.url)))
 seal(dest+'.json',{...backend,source,input:sha(file(path)),output:sha(out),frames,count,ms})
 console.log(dest.split('/').pop(),count,backend.simd,Math.round(ms.reduce((x,y)=>x+y)))
}
if(import.meta.url===pathToFileURL(process.argv[1]??'').href)predict(...process.argv.slice(2))
