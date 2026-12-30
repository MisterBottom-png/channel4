/** Co-calibrated dual network. Each model gets one signed 4-bit
 * coefficient per feature and hidden unit. INT8 readout. Candidate
 * measurements and the audio clock are shared. */
import {checksum} from '../../../../src/music/integrity.ts'
import {classify,type OnsetInput} from '../../../../src/music/transients.ts'
import {collectInput} from '../../../../src/music/tiles.ts'
import {run} from '../../../../src/music/pass.ts'
import type {Compact} from '../quiet/response.ts'
import {fields,FIELDS} from '../quiet/fields.ts'
import {ACOUSTIC,color} from './evidence.ts'
import {PATCH,patches} from './patch.ts'
import {sigmoid,type Detector} from './binary.ts'
import {enhance} from './horizon.ts'
import {adjust} from './context.ts'
import {unpackNibbles} from './prefix5.ts'
import {decoder as renewal} from './renewal.ts'
import {attach as solo} from './model.ts'

function check(v:boolean){if(!v)throw Error('Invalid paired classifier')}
function unpack(spec:Compact){
 const {data,digest}=spec
 check(data.length<=9912&&data.length%4===0)
 const source=atob(data),raw=Uint8Array.from(source,c=>c.charCodeAt(0))
 check(source.slice(0,4)==='SDH5'&&btoa(source)===data&&checksum(raw)===digest&&raw[4]===2&&(raw[5]>=4&&raw[5]<=11))
 const numbers=new DataView(raw.buffer)
 let pos=6
 function floats(n:number){
    check(pos+n*4<=raw.length)
    const v=new Float64Array(n)
    for(let i=0;i<n;++i){
        v[i]=numbers.getFloat32(pos,true);pos+=4
        check(Number.isFinite(v[i])&&Math.abs(v[i])<10000)
    }
    return v
 }
 function decoder(){
    const n=raw[pos++],columns:number[]=[]
    for(let j=0;j<Math.ceil(ACOUSTIC/8)*8;j++){
       if(raw[pos+(j>>3)]&(1<<(j&7))){check(j<ACOUSTIC);columns.push(j)}
    }
    pos+=Math.ceil(ACOUSTIC/8)
    const m=columns.length
    check(n>=1&&n<=96&&m>0)
    const levels=[.5,.8125,1.25,2],level=pos
    if(raw[5]>=5)pos+=Math.ceil(m/4)
    const compressed=raw[5]>=10?unpackNibbles(raw,pos,n*m):null
    const weights=compressed?.data??raw.subarray(pos)
    pos=compressed?.pos??pos+Math.ceil(n*m/2)
    const scales=floats(n),bias=floats(n)
    const out=pos
    pos+=n*3
    const scale=floats(3),offset=floats(3)
    check(scales.every(x=>x>0)&&scale.every(x=>x>0))
    const a=Float64Array.from({length:m*n},(_,i)=>{
        const u=(weights[i>>1]>>((i&1)*4))&15
        const row=Math.floor(i/n)
        const gain=raw[5]===4?1:levels[(raw[level+(row>>2)]>>(2*(row&3)))&3]
        return (u>=8?u-16:u)*scales[i%n]*gain
    })
    const b=Float64Array.from({length:n*3},(_,i)=>numbers.getInt8(out+i)*scale[i%3])
    const z=new Float64Array(n),y=new Float64Array(3)
    function compute(v:Float32Array){
        z.set(bias)
        for(let i=0;i<m;i++){
            const t=v[columns[i]]
            for(let j=0;j<n;j++)z[j]+=t*a[i*n+j]
        }
        y.set(offset)
        for(let j=0;j<n;j++){
            const t=z[j]=Math.tanh(z[j])
            y[0]+=t*b[j*3];y[1]+=t*b[j*3+1];y[2]+=t*b[j*3+2]
        }
        return y
    }
    return {compute,columns,hidden:z}
 }
 const a=decoder(),b=decoder(),blend=floats(3)
 const flag=raw[5],extra=flag>=6,span=flag===6||flag>=8?14:7
 const disagreement=new Float64Array(3)
 function coefficients(n:number){
    if(flag<8)return floats(n)
    check(pos+n<=raw.length)
    return Float64Array.from({length:n},()=>numbers.getInt8(pos++)/32)
 }
 const rules=[coefficients(span),coefficients(span),coefficients(span)]
 const expert=(()=>{
    if(flag<7)return
    const gain=coefficients(4),units=a.hidden.length+b.hidden.length
    check(gain.every(k=>Math.abs(k)<=5)&&pos+14+units<=raw.length)
    const w=Float64Array.from({length:units+14},()=>numbers.getInt8(pos++))
    const [step,shift]=floats(2)
    check(step>0&&step<=2)
    for(let i=0;i<w.length;i++)w[i]*=step
    function partial(){
       let z=shift
       for(let i=0;i<a.hidden.length;i++)z+=w[i]*a.hidden[i]
       for(let i=0;i<b.hidden.length;i++)z+=w[a.hidden.length+i]*b.hidden[i]
       return z
    }
    return {gain,head:w.subarray(units),partial}
 })()
 const pitched=(()=>{
    if(flag!==9)return
    const ix=[0,6,2,3]
    for(let i=1;i<=4;i++){
       for(let j=0;j<4;j++)ix.push(41+18*i+j)
       for(const j of [20,21,25,28,31,33])ix.push(137+34*i+j)
    }
    check(ix.length===44&&pos+ix.length<=raw.length)
    const w=Float64Array.from(ix,()=>numbers.getInt8(pos++))
    const [step,shift,deep,soft]=floats(4)
    check(step>0&&step<=2&&deep>=0&&deep<=1&&soft>=0&&soft<=1)
    for(let j=0;j<ix.length;j++)w[j]*=step
    return (v:ArrayLike<number>)=>{
       let y=shift
       for(let j=0;j<ix.length;j++)y+=v[ix[j]]*w[j]
       return deep*Math.max(0,Math.min(3.5,-.25-y))+soft*Math.max(0,Math.min(3.5,.95-y))
    }
 })()
 const added=flag===10?renewal(raw,pos):null
 if(added)pos=added.pos
 const scale=floats(6),cuts=Array.from(floats(3))
 check(pos===raw.length&&cuts.every(x=>x>0&&x<1)&&blend.every(x=>x>=0&&x<=1))
 check(rules.every(row=>row.every(x=>Math.abs(x)<=12))&&scale.every((v,i)=>i%2===0?v>0&&v<=12:Math.abs(v)<=18))
 const bytes=raw.length
 const columns=Array.from(new Set([...a.columns,...b.columns])).sort((x,y)=>x-y)
 const first=(x:Float32Array)=>{
    const l=a.compute(x),r=b.compute(x)
    if(extra)for(let k=0;k<3;k++)disagreement[k]=Math.abs(sigmoid(l[k])-sigmoid(r[k]))
    for(let k=0;k<3;k++)l[k]=blend[k]*l[k]+(1-blend[k])*r[k]
    return l
 }
 // Supply the same explicit postprocessing contract. No uncounted
 // composer, teacher, timbre identification or reference detector.
 const state:Detector={bytes,columns,rules,aux:null,atoms:null,kernel:null,scale,cuts,width:ACOUSTIC,
    first:x=>{if(!(x instanceof Float32Array))throw Error('Invalid input precision');return first(x)}}
 return {state,extra,rules,disagreement,expert,pitched,added}
}
export function attach(spec:Compact){
 if(typeof spec.data!=='string'||spec.data.length>9912)throw Error('Invalid model length')
 if(atob(spec.data.slice(0,8)).slice(0,4)!=='SDH5')return solo(spec)
 const {state,extra,rules,disagreement,expert,pitched,added}=unpack(spec)
 const {scale,cuts,width,bytes}=state
 function* inferSteps(inputs:OnsetInput[],duration:number,
    read:()=>{write:(frame:number,out:Float32Array)=>void},observe?:(p:number[])=>void){
    const writer=read(),extend=color()
    const signal=new Float32Array(width),raw=new Float32Array(PATCH)
    const y=new Float64Array(inputs.length*3)
    const rescue=expert?{gain:expert.gain,head:expert.head,value:new Float64Array(inputs.length)}:undefined
    const lift=added?.begin(inputs)
    const split=extra?new Float64Array(y.length):null
    for(let i=0;i<inputs.length;i++){
       if((i&31)===0)yield .94*i/inputs.length
       const v=inputs[i]
       check(v.values.length===FIELDS)
       signal.set(v.values)
       writer.write(v.frame,raw)
       extend(raw,signal)
       lift?.add(i,raw)
       y.set(state.first(signal),i*3)
       if(split)split.set(disagreement,i*3)
       if(rescue&&expert)rescue.value[i]=expert.partial()
    }
    const posterior=split?Float64Array.from(y,sigmoid):null
    if(posterior&&split)lift?.record(y,posterior,split)
    adjust(inputs,y,state)
    if(posterior&&split)enhance(inputs,y,posterior,split,rules,rescue)
    if(posterior)lift?.apply(y,posterior)
    if(pitched)for(let i=0;i<inputs.length;i++)y[3*i]-=pitched(inputs[i].values)
    yield .96
    let j=0
    const p=[0,0,0]
    return classify(inputs,duration,()=>{
        for(let k=0;k<3;k++){
            p[k]=sigmoid(y[j++]*scale[2*k]+scale[2*k+1])
            check(Number.isFinite(p[k]))
        }
        observe?.(p)
        return p
    },cuts)
 }
 function infer(...args:Parameters<typeof inferSteps>){return run(inferSteps(...args))}
 function detect(left:Float32Array,right=left,observe?:(p:number[])=>void){
    const {pcm,air}=collectInput(left,right)
    const inputs=fields(pcm,12000,air)
    return infer(inputs,pcm.length/12000,()=>patches(left,right),observe)
 }
 return {infer,inferSteps,detect,bytes,cuts,width}
}
