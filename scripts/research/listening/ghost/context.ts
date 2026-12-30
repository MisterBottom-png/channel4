/** Learned and analytic operating adjustments. All state, including
 * model scores, has a recording boundary. The 200 Hz onset clock and
 * the independent family dead times live in the original classifier. */
import type {OnsetInput} from '../../../../src/music/transients.ts'
import {sigmoid,type Detector} from './binary.ts'

const limit=(z:number)=>Math.max(0,Math.min(1,z))
function revise(list:OnsetInput[],score:Float64Array,aux:Detector['aux'],rules:Detector['rules']){
 const y=Float64Array.from(score,sigmoid)
 const signals=new Float32Array(59),neighbors=new Float32Array(17)
 let left=0,right=0
 for(let i=0;i<list.length;i++){
    const {frame,values:x}=list[i]
    const t=i*3,range=aux?208:148
    while(frame-list[left].frame>range)left++
    while(right<list.length&&list[right].frame-frame<=range)right++
    let h=0.
    if(aux)neighbors.fill(0)
    for(let j=left;j<right;j++){
       if(j===i)continue
       const g=list[j],d=Math.abs(frame-g.frame)
       if(d>8&&d<=148){
          const q=Math.min(1,(d-8)/5,(149-d)/60)
          for(let k=0;k<3;k++)h=Math.max(h,y[3*j+k]*q)
       }
       if(!aux)continue
       const same=Math.max(0,1-d/11)
       const w=limit((d-9)/10)*Math.exp(-d/114)
       const lag=j<i?3:6
       for(let k=0;k<3;k++){
           neighbors[k]=Math.max(neighbors[k],y[3*j+k]*same)
           neighbors[lag+k]=Math.max(neighbors[lag+k],y[3*j+k]*w)
       }
       for(let k=0;k<6;k++)neighbors[k+9]=Math.max(neighbors[k+9],g.values[6*k]*w)
       const ix=j<i?15:16
       neighbors[ix]=Math.max(neighbors[ix],g.values[40]*w)
    }
    const mass=x[40],rise=Math.max(x[0],x[6],x[12],x[18],x[24],x[30])
    let pre=0,after=0
    for(let k=0;k<5;k++){pre+=x[307+k];after+=x[325+k]}
    const bed=limit((.895-pre/5)*2.2),ring=limit((after/5-.22)*2.8)
    const below=limit((.6-mass)*4)*limit((.62-rise)*3)
    const weight=limit((mass-.39)*4)
    const lift=below*(1-limit(Math.max(y[t],y[t+2])*3))
    const local=lift*limit(1.3*h)
    if(aux){
       for(let k=0;k<3;k++){
          signals[k]=Math.max(-1,Math.min(1,score[t+k]/8))
          signals[k+3]=y[t+k]
          const rival=Math.max(y[t+(k+1)%3],y[t+(k+2)%3])
          signals[k+6]=rival*Math.max(.04,1-y[t+k])
          signals[k+56]=Math.max(0,y[t+k]-rival)
       }
       signals.set(neighbors.subarray(0,9),9)
       signals[18]=h
       signals[19]=mass/(.05+mass+Math.max(neighbors[15],neighbors[16]))
       signals[20]=mass;signals[21]=rise;signals[22]=bed;signals[23]=ring
       signals[24]=weight;signals[25]=below;signals[26]=lift;signals[27]=local
       let sum=0
       for(let k=0;k<6;k++){
          const a=x[6*k]
          sum=Math.fround(sum+a)
          signals[28+k]=a
          signals[34+k]=a/Math.fround(Math.fround(.036+a)+neighbors[9+k])
          if(k<4)signals[40+k]=x[36+k]
          if(k<5)signals[45+k]=x[10+k*6]
          signals[50+k]=x[1+k*6]
       }
       signals[44]=Math.sqrt(Math.fround(sum/6))
       const adjust=aux.net(signals)
       for(let k=0;k<3;k++)score[t+k]=aux.skip*score[t+k]+adjust[k]
    }else if(rules){
       for(let k=0;k<3;k++){
          const [a,b,c,d,e,f,g]=rules[k]
          const v=Math.max(y[t+(k+1)%3],y[t+(k+2)%3])
          score[t+k]-=a*bed+b*ring+c*v
          if(rules[0]===rules[1]){
             if(k===1)score[t+k]+=d*local-e*weight+f*lift-g*ring*(1-weight)
          }else{
             const side=limit(2*(v-y[t+k]+.18))
             score[t+k]+=d*local-e*ring*(1-weight)-f*weight-g*side
          }
       }
    }
 }
}
export function adjust(list:OnsetInput[],score:Float64Array,{aux,rules}:Detector){
 if(aux)revise(list,score,aux,null)
 if(rules)revise(list,score,null,rules)
}
