/** Independent metrology signals. Timed, unpitched impulses and filtered
 * noise, never musical excerpts. No decoder or game imports. Write the
 * reference file outside the directory supplied to the browser. */
import { writeFileSync as save,mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { createHash } from 'node:crypto'
import { strict as assert } from 'node:assert'
const [folder,truth]=process.argv.slice(2)
assert.ok(folder&&truth)
mkdirSync(folder,{recursive:true})
const rate=44100
function segment(signature,groups,bars,start,end=start,option={}){
  return {signature,groups,bars,start,end,...option}
}
const fixtures=[
  ['rise','Tempo','Continuous acceleration',segment('4/4',[2,2],27,74,151)],
  ['fall','Tempo','Continuous deceleration',segment('3/4',[3],35,174,86)],
  ['steps','Tempo','Faster then slower in five',...[88,132,97].map(b=>segment('5/4',[3,2],10,b))],
  ['flex','Tempo','Variable timing and repeated rubato',segment('3/4',[3],32,102,118,{sway:.134,jitter:.016})],
  ['tempo','Tempo','Same pulse group, 3 to 2 tempo ratio',...[96,144,96].map(t=>segment('4/4',[2,2],10,t))],
  ['meter','Meter change','Three, five, three',...[3,5,3].map(n=>segment(n+'/4',n===3?[3]:[2,3],13,119))],
  ['short','Meter change','Seven, five, seven in eighths',...[7,5,7].map(n=>segment(n+'/8',n===7?[2,2,3]:[3,2],11,182))],
  ['both','Meter change','Meter and tempo move together',segment('4/4',[2,2],11,112,123),
    segment('3/4',[3],12,137,148),segment('4/4',[2,2],11,102,116)],
  ['asym','Odd','Five eighths with a 3 + 2 grouping',segment('5/8',[3,2],32,197)],
  ['switch','Odd','Seven eighths with rotating subgroups',...[0,1,2].map(n=>segment('7/8',[[2,2,3],[3,2,2],[2,3,2]][n],10,203))],
  ['eleven','Odd','Eleven eighths with a short last group',segment('11/8',[3,3,3,2],17,215)],
  ['pickup','Odd','Five quarters with pickup and missing attacks',segment('5/4',[2,3],21,131,131,{pickup:2,holes:true})],
  ['compound','Subdivision','Two pulses with triple subdivision',segment('6/8',[2],32,96,96,{triple:true})],
  ['nine','Subdivision','Three pulses with triple subdivision',segment('9/8',[3],25,91,91,{triple:true})],
  ['swing','Subdivision','Unequal offbeats',segment('4/4',[2,2],23,126,126,{swing:true,jitter:.012})],
  ['space','Texture','Several quiet gaps',segment('4/4',[2,2],28,124,124,{gaps:true})],
  ['counter','Texture','Independent three against two pattern',segment('4/4',[2,2],24,113,113,{cross:true})],
  ['drift','Texture','Wide dynamics and jitter at high speed',segment('3/4',[3],35,172,174,{jitter:.018,swells:true})]
]
const hash=d=>createHash('sha256').update(d).digest('hex')
const reference={}
for(const [index,[id,category,title,...parts]] of fixtures.entries()){
  let seed=0x5d0ba2+index*0x3e1a
  const rand=()=>{seed^=seed<<13;seed^=seed>>>17;seed^=seed<<5;return (seed>>>0)/4294967296}
  const attacks=[],bars=[],beats=[],segments=[],accents=[]
  let t=.227
  const pulse=(time,weight,type)=>attacks.push([time,weight,type])
  const quant=t=>Math.round(t*rate)/rate
  for(const s of parts){
    const count=s.groups.reduce((a,b)=>a+b),total=count*s.bars
    for(let i=0;i<(s.pickup||0);i++){
      beats.push(quant(t));pulse(t,.38,1);t+=60/s.start
    }
    const a=quant(t)
    for(let i=0;i<total;i++){
      const target=s.start+(s.end-s.start)*i/(total-1)
      const express=(s.sway||0)*Math.sin(2*Math.PI*i/(count*4))
      const dt=60/target*(1+express+(rand()*2-1)*(s.jitter||0))
      const pos=i%count
      const gap=s.gaps&&([22,23,24,42,43,44,45,46,74,75,76].includes(i))
      const muted=gap||s.holes&&i%13===9
      const stagger=s.groups.some((_,k)=>s.groups.slice(0,k+1).reduce((a,b)=>a+b)===pos)
      if(!pos)bars.push(quant(t))
      beats.push(quant(t))
      const level=(.92+.08*rand())*(s.swells?.18+.82*(.5+.5*Math.sin(i/8)):1)
      if(!muted){
        pulse(t,level*(pos===0?1:stagger?.64:.43),pos===0?0:1)
        if(pos===0)pulse(t+.00025,.27*level,2)
        if(s.triple)for(const d of [1/3,2/3])pulse(t+d*dt,level*.27,2)
        else if(dt>.35)pulse(t+dt*(s.swing?2/3:.5),level*.13,2)
        if(s.cross&&i%2===0)for(let k=0;k<3;k++)pulse(t+dt*k*2/3,level*.4,2)
      }
      accents.push(!muted)
      t+=dt
    }
    segments.push({start:a,end:quant(t),meter:s.signature,groups:s.groups,beats:count,from:s.start,to:s.end})
  }
  const n=Math.round(t*rate),samples=new Float32Array(n)
  for(const [at,w,kind] of attacks){
    const first=Math.round(at*rate),factor=[.055,.27,.87][kind]
    let low=0,slow=0
    for(let i=0;i<rate*.13&&i+first<n;i++){
      const noise=2*rand()-1
      low+=factor*(noise-low)
      slow+=.063*(low-slow)
      const y=kind===2?noise-slow:low
      samples[first+i]+=Math.exp(-i/(rate*(kind===0?.025:.014)))*w*y*(kind===0?3.5:kind===1?1.7:1)
    }
  }
  const peak=samples.reduce((m,v)=>Math.max(m,Math.abs(v)),1)
  const out=Buffer.alloc(44+2*n)
  out.write('RIFF',0);out.writeUInt32LE(out.length-8,4);out.write('WAVEfmt ',8)
  out.writeUInt32LE(16,16);out.writeUInt16LE(1,20);out.writeUInt16LE(1,22)
  out.writeUInt32LE(rate,24);out.writeUInt32LE(rate*2,28);out.writeUInt16LE(2,32);out.writeUInt16LE(16,34)
  out.write('data',36);out.writeUInt32LE(n*2,40)
  for(let i=0;i<n;i++)out.writeInt16LE(Math.round(29600*samples[i]/peak),44+i*2)
  save(join(folder,id+'.wav'),out)
  reference[id]={title,category,segments,beats,bars,accents,duration:n/rate,audio:hash(out)}
}
const encoded=JSON.stringify(reference)
save(truth,encoded)
console.log(Object.keys(reference).length,hash(encoded))
