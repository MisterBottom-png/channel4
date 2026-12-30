/** Attach a bounded signed correction to the complete, unchanged SDH5
 * byte stream. No second spectral pass, no label timing or pairing at
 * runtime. Only a few selected columns are retained per candidate. */
import {checksum} from '../../../../src/music/integrity.ts'
import {classify,type OnsetInput} from '../../../../src/music/transients.ts'
import {collectInput} from '../../../../src/music/tiles.ts'
import {stage,run} from '../../../../src/music/pass.ts'
import {fields} from '../quiet/fields.ts'
import type {Compact} from '../quiet/response.ts'
import {patches} from '../ghost/patch.ts'
import {attach} from '../ghost/duet.ts'
import {bands,D,local} from './bands.ts'
import {covered} from './preserve.ts'
import {colour,COLOUR} from './colour.ts'
import {lowPitch,type BottomReader} from './low-pitch.ts'

export const prefix=6358
const spanColumns=D+64
export function envelope(x:Float32Array,f:Float32Array){
 for(let i=0;i<54;i++)f[D+i]=2*x[307+i]-1
 for(let i=0;i<5;i++){
    f[D+54+2*i]=2*x[137+34*i+30]-1
    f[D+55+2*i]=2*x[137+34*i+24]-1
 }
}
const ensure=(q:boolean)=>{if(!q)throw Error('Invalid drum correction')}
/** 0..1 uses either other drum. Integer tags extend the selector
 * without changing the saved length or the meaning of older exports.
 * Only the original uncorrected posterior is used, so the three
 * calibration decisions are independent of their evaluation order. */
export function supported(prior:Float64Array,at:number,k:number,f:Float32Array,gate:number){
 const a=(k+1)%3,b=(k+2)%3
 const direct=gate<0
 const pa=direct?prior[at+a]:Math.max(prior[at+a],.5+.5*f[6+a])
 const pb=direct?prior[at+b]:Math.max(prior[at+b],.5+.5*f[6+b])
 const hi=Math.max(pa,pb),lo=Math.min(pa,pb),z=Math.abs(gate)
 if(z<=1)return hi>=z
 const variant=Math.floor(z),cut=z-variant
 switch(variant){
    case 1:return lo>=cut
    case 2:return Math.sqrt(hi*lo)>=cut
    case 3:return hi*(1-(.5+.5*f[6+k]))>=cut
    case 4:return lo*(1-(.5+.5*f[6+k]))>=cut
    case 5:return 1-hi>=cut
    case 6:return 1-lo>=cut
    default:throw Error('Unsupported context')
 }
}
export function load(spec:Compact){
 const {data,digest}=spec
 ensure(typeof data==='string'&&data.length<=9912&&data.length%4===0)
 const body=atob(data),raw=Uint8Array.from(body,c=>c.charCodeAt(0))
 ensure(raw.length>prefix+20&&checksum(raw)===digest&&btoa(body)===data)
 ensure(body.slice(0,4)==='SDH5'&&raw[5]===11&&body.slice(prefix,prefix+2)==='T6')
 const base=attach({data:btoa(body.slice(0,prefix)),digest:checksum(raw.subarray(0,prefix))})
 const view=new DataView(raw.buffer)
 let pos=prefix+2
 const code=raw[pos++],hasLow=!!(code&1)
 const pitchBank=!!(code&16),colourBank=!!(code&32)
 const timing=code>>6
 ensure(timing<=2&&(!pitchBank||hasLow))
 const lowByte=raw[pos++],ks=lowByte&127,ts=raw[pos++]
 const upperOnly=!!(lowByte&128)
 ensure(!upperOnly||timing>0&&hasLow)
 ensure(ks<=100&&ts<=100)
 const lowCount=raw[pos++],lowUnits=raw[pos++]
 ensure(hasLow?(lowCount>0&&lowCount<=64&&lowUnits>0&&lowUnits<=64):lowCount===0&&lowUnits===0)
 const policies=[0,1,2].map(k=>{
    const a=Array.from({length:6},()=>view.getInt8(pos++)/16)
    const [high,up,low,down,gate,rate]=a
    const both=!!(code&(2<<k))
    ensure(up>=0&&down>=0&&(Math.abs(gate)<=1||Math.abs(gate)<7&&!Number.isInteger(gate))&&rate>=0&&rate<=1.5)
    ensure(!up||!down||low<=high)
    ensure(hasLow||k>0||(!up&&!down))
    return {high,up,low,down,gate,rate,both,skip:Math.fround((k===0?ks:ts)/100)}
 })
 function floats(n:number){
    return Float64Array.from({length:n},()=>{
       const a=view.getFloat32(pos,true);pos+=4
       ensure(Number.isFinite(a)&&Math.abs(a)<1e4)
       return a
    })
 }
 function matrix(m:number,n:number){
    const from=pos
    pos+=m*n
    const scale=floats(n),bias=floats(n)
    ensure(scale.every(s=>s>0))
    const weights=Float64Array.from({length:m*n},(_,i)=>view.getInt8(from+i)*scale[i%n])
    return {weights,bias}
 }
 function head(m:number,n:number,q:number){
    const columns=Array.from(raw.subarray(pos,pos+m))
    ensure(new Set(columns).size===m&&columns.every(j=>j<spanColumns))
    pos+=m
    const a=matrix(m,n),b=matrix(n,q)
    const y=new Float64Array(n)
    return {columns,score(f:Float32Array,at:number,ctx:Float32Array,out:Float64Array,dest:number){
       y.set(a.bias)
       for(let j=0;j<m;j++){
          const v=columns[j]<19?ctx[columns[j]]:f[at+j]
          for(let u=0;u<n;u++)y[u]+=v*a.weights[j*n+u]
       }
       out.set(b.bias,dest)
       for(let u=0;u<n;u++){
          const h=Math.tanh(y[u])
          for(let j=0;j<q;j++)out[dest+j]+=h*b.weights[u*q+j]
       }
    }}
 }
 const upper=head(24,24,2)
 const bottom=hasLow?head(lowCount,lowUnits,1):null
 ensure(pos===raw.length)
 const keep=upper.columns.concat(bottom?.columns??[])
 const span=keep.length,extra=bottom?.columns.some(i=>i>=D)??false
 const tinted=upper.columns.some(i=>i>=D)
 ensure(colourBank||!tinted)
 const bytes=raw.length
 function* inferSteps(inputs:OnsetInput[],duration:number,
    read:()=>{write:(frame:number,out:Float32Array)=>void},observe?:(p:number[])=>void,bottomView?:BottomReader){
    if(extra&&pitchBank&&!bottomView)throw Error('Missing low motion measurements')
    const side=bands(),f=new Float32Array(spanColumns),x=new Float32Array(span*inputs.length)
    const light=colour(),hue=new Float32Array(COLOUR)
    const broad=read(),prior=new Float64Array(3*inputs.length)
    let j=0,n=0
    const values=()=>({write(frame:number,v:Float32Array){
       broad.write(frame,v)
       ensure(inputs[j].frame===frame)
       side(v,inputs[j].values,f)
       if(extra){
          if(pitchBank)bottomView!(frame,f,D)
          else envelope(inputs[j].values,f)
       }
       if(tinted)light(v,hue)
       // Extended positions are local to the head. A bass feature and
       // a high-frequency motion feature can share an index byte.
       for(let k=0;k<span;k++){
          const idx=keep[k]
          if(idx>=19)x[j*span+k]=(k<24&&idx>=D)?hue[idx-D]:f[idx]
       }
       j++
    }})
    yield* stage(base.inferSteps(inputs,duration,values,p=>{prior.set(p,n);n+=3}),0,.90)
    ensure(n===prior.length&&j===inputs.length)
    const context=local(inputs,prior)
    const protect=timing?covered(inputs,prior,base.cuts,timing,upperOnly):null
    const vote=new Float64Array(3)
    const scored=new Float64Array(prior.length)
    for(let i=0;i<inputs.length;i++){
       if(!(i&63))yield .90+.09*i/inputs.length
       context(i,f)
       upper.score(x,i*span,f,vote,1)
       bottom?.score(x,i*span+24,f,vote,0)
       for(let k=0;k<3;k++){
          const op=policies[k]
          const t=3*i+k,p=prior[t]
          scored[t]=p
          if(!op.up&&!op.down)continue
          const l=Math.max(-14,Math.min(14,Math.log((p+1e-8)/(1-p+1e-8))))
          const z=vote[k]+op.skip*l-op.rate*l
          const pass=supported(prior,3*i,k,f,op.gate)
          let shift=0
          if(op.up&&z>op.high&&pass&&!protect?.[t])shift=Math.min(5.5,op.up*(z-op.high))
          else if(op.down&&z<op.low&&(!op.both||pass))shift=Math.max(-5.5,op.down*(z-op.low))
          if(shift)scored[t]=1/(1+Math.exp(-(l+shift)))
       }
    }
    const p=[0,0,0]
    let at=0
    return classify(inputs,duration,()=>{
       for(let k=0;k<3;k++)p[k]=scored[at++]
       observe?.(p)
       return p
    },base.cuts)
 }
 function infer(...args:Parameters<typeof inferSteps>){return run(inferSteps(...args))}
 function detect(left:Float32Array,right=left,observe?:(p:number[])=>void){
    const {pcm,air}=collectInput(left,right)
    const list=fields(pcm,12000,air)
    return infer(list,pcm.length/12000,()=>patches(left,right),observe,extra&&pitchBank?lowPitch(pcm):undefined)
 }
 return {bytes,timing,upperOnly,cuts:base.cuts,inferSteps,infer,detect,pitchBank:pitchBank&&extra,colourBank:tinted}
}
