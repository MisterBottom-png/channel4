/** Unmetered, unpitched robustness controls. No model or benchmark labels. */
import { writeFileSync as save,mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { digest } from '../../benchmark-bundle.mjs'
const [folder,index]=process.argv.slice(2)
mkdirSync(folder,{recursive:true})
const rate=22050,count=rate*37
const files={}
for(const [id,type] of ['silent','broadband','rumble','swelling','rain','bursts','sparse','clusters'].entries()){
  let seed=30157+id
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  const pcm=new Float32Array(count)
  let a=0,b=0,swell=0,gain=0,coef=0,stop=0
  for(let i=0;i<count;i++){
    const white=2*rand()-1
    a+=.021*(white-a)
    b+=.3*(white-b)
    if(i===stop){
      stop+=Math.round((.37+3.1*rand())*rate)
      gain=.13+rand()*.77
      coef=.4+.2*rand()
    }
    swell+=(gain-swell)/(.2*rate)
    pcm[i]=type==='broadband'?.4*white:type==='rumble'?a*1.6:type==='swelling'?swell*(b+coef*a):type==='rain'?.045*(white-b)+.02*a:0
  }
  if(id>=4){
    let t=.1+rand()
    for(;t<36.4;t+=id===4?.003+rand()*.109:id===6?1+5*rand():.11+1.6*rand()){
      const amount=id===7?Math.floor(1+rand()*9):1
      for(let j=0;j<amount;j++){
        const left=Math.round((t+.076*j*rand())*rate),length=Math.round((.012+.155*rand())*rate)
        let signal=0
        const colour=rand()*.7+.05,level=(id===4?.09:.27)*(.42+.58*rand())
        for(let i=0;i<length&&left+i<count;i++){
          signal+=colour*(2*rand()-1-signal)
          pcm[left+i]+=signal*level*Math.min(1,i/37)*Math.exp(-5*i/length)
        }
      }
    }
  }
  const wav=Buffer.alloc(44+count*2)
  wav.write('RIFF',0);wav.writeUInt32LE(wav.length-8,4);wav.write('WAVEfmt ',8);wav.writeUInt32LE(16,16)
  wav.writeUInt16LE(1,20);wav.writeUInt16LE(1,22);wav.writeUInt32LE(rate,24);wav.writeUInt32LE(rate*2,28)
  wav.writeUInt16LE(2,32);wav.writeUInt16LE(16,34);wav.write('data',36);wav.writeUInt32LE(count*2,40)
  for(let i=0;i<count;i++)wav.writeInt16LE(Math.round(30000*Math.max(-1,Math.min(1,pcm[i]))),44+2*i)
  save(join(folder,type+'.wav'),wav)
  files[type]=digest(wav)
}
save(index,JSON.stringify(files,null,2)+'\n')
