/** A second set of unpitched, generated timing tests. A fixed filterbank of
 * short colored-noise attacks, no audio samples, music or game code. */
import { mkdirSync,writeFileSync as save } from 'node:fs'
import { join } from 'node:path'
import { createHash } from 'node:crypto'
import { strict as assert } from 'node:assert'
const [folder,labelPath]=process.argv.slice(2)
mkdirSync(folder,{recursive:true})
const rate=48000
const digest=b=>createHash('sha256').update(b).digest('hex')
const programs=[
  {name:'short',size:2,bpm:92,signature:'2/4',pickup:1,echo:1},
  {name:'triple',size:3,bpm:140,signature:'3/4',pickup:0,echo:1},
  {name:'shuffle',size:4,bpm:108,signature:'4/4',pickup:2,echo:2},
  {name:'fast',size:4,bpm:153,signature:'4/4',pickup:1,echo:1},
  {name:'five',size:5,bpm:178,signature:'5/8',pickup:2,echo:3},
  {name:'seven',size:7,bpm:211,signature:'7/8',pickup:3,echo:4}
]
const classes=['together','sparse','bright','bass','strong','shifted']
const refs={}
for(const [a,program] of programs.entries())for(const [b,kind] of classes.entries()){
  const {name,size,bpm,signature,pickup,echo}=program
  const key=name+'-'+kind
  const randomState=[0x3E8152+32771*a+1907*b]
  const rand=()=>{
    randomState[0]=(Math.imul(randomState[0],1664525)+1013904223)>>>0
    return (randomState[0]+.5)/4294967296
  }
  const attacks=[],beats=[],bars=[]
  function sound(t,weight,tone){
    if(weight>0)attacks.push({pos:Math.round(t*rate),weight,tone})
  }
  let t=.310+rand()*.16
  const num=12
  for(let i=-pickup;i<num*size;i++){
    const phase=(size+i%size)%size
    const down=i>=0&&phase===0,offset=i>=0&&phase===echo
    const dt=(60/bpm)*(1+.036*Math.cos((i+pickup)*.16)+.01*(2*rand()-1))
    const local=1+rand()*.23
    beats.push(Math.round(t*rate)/rate)
    if(down)bars.push(beats.at(-1))
    // A longer, airy noise burst at the first event of alternate bars
    // provides a weak independent start cue across all six conditions.
    if(down&&(i/size)%2===0)sound(t,.31*local,3)
    const omit=kind==='sparse'&&[size*4,size*4+1,7*size+1,9*size-1].includes(i)
    if(!omit){
      let bass=.17,body=.20,bright=.11
      if(down){bass=.70;body=.49;bright=.32}
      if(offset){
        if(kind==='bright'){bright=1.5;body=1.1}
        if(kind==='bass'){bass=1.8}
        if(kind==='strong'){bass=1.85;body=1.44;bright=1.20}
        if(kind==='shifted'){bass=.59;body=.47;bright=.31}
      }
      sound(t,local*bass,0);sound(t+.006,body*local,1);sound(t+.012,bright*local,2)
      if(kind==='shifted'&&offset){
        sound(t-.29*dt,1.4,0);sound(t-.29*dt+.008,1.3,1)
      }
      sound(t+dt*(a%2?.5:.65),.15+.04*rand(),2)
    }
    t+=dt
  }
  const n=Math.ceil((t+.1)*rate),data=new Float32Array(n)
  // Deterministic noise through cascaded low-pass, band-pass or residual
  // high-frequency filters. Time constants and grain lengths vary by layer.
  for(const {pos,weight,tone} of attacks){
    const len=[.204,.089,.056,.29][tone]*rate
    const lo=1-Math.exp(-2*Math.PI*([155,1850,7400,4700][tone])/rate)
    const hi=1-Math.exp(-2*Math.PI*([38,220,3500,1000][tone])/rate)
    let v=0,u=0
    const time=[.043,.021,.012,.10][tone]
    for(let i=0;i<len&&i+pos<n;i++){
      const w=2*rand()-1
      v+=lo*(w-v)
      u+=hi*(v-u)
      const amp=(v-u)*[9.5,3.8,2.4,1.2][tone]
      data[pos+i]+=weight*amp*Math.min(1,i/76)*Math.exp(-i/(rate*time))
    }
  }
  const gain=30000/data.reduce((m,x)=>Math.max(m,Math.abs(x)),1e-6)
  const wav=Buffer.alloc(44+2*n)
  wav.write('RIFF',0);wav.writeUInt32LE(wav.length-8,4);wav.write('WAVEfmt ',8)
  wav.writeUInt32LE(16,16);wav.writeUInt16LE(1,20);wav.writeUInt16LE(1,22)
  wav.writeUInt32LE(rate,24);wav.writeUInt32LE(2*rate,28);wav.writeUInt16LE(2,32);wav.writeUInt16LE(16,34)
  wav.write('data',36);wav.writeUInt32LE(2*n,40)
  for(let i=0;i<n;i++)wav.writeInt16LE(Math.round(data[i]*gain),44+2*i)
  assert.equal(num,bars.length)
  refs[key]={kind,signature,beats,bars,length:n/rate,sha256:digest(wav)}
  save(join(folder,key+'.wav'),wav)
}
const encoded=JSON.stringify(refs)
save(labelPath,encoded)
console.log(Object.keys(refs).length,digest(encoded))
