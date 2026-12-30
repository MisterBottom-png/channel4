import {testTone} from './tone-controls.mjs'
import {unseal,sha} from './inputs.mjs'
const {rows,split,code}=unseal(process.argv[2])
const tracks=[]
for(const {seed,kind,amp,digest,tuning,maps} of rows){
 const {x,label,detune}=testTone(seed,kind,amp)
 if(digest!==sha(x))throw Error('control mismatch')
 const signals={}
 for(const [name,{lead,rival,bass}] of Object.entries(maps)){
  let n=0,v=0,center=0,up=0,down=0,match=0,pairs=0,two=0,octaves=0,wrong=0,jumps=0,held=0,quiet=0,falseVoiced=0,err=0,lows=0,bassMatch=0
  let previous=0
  const special=amp!==null
  const lower=special?100:12,upper=special?1100:lead.p.length-12
  for(let i=lower;i<upper;i+=special?1:4){
    const t=i/100,b=special?69+12*Math.log2((300+20*t)/440):label[Math.round(i*.25)].lead
    const a=lead.p[i],c=rival?.p[i]??0
    const other=special?(amp?69+12*Math.log2(180/440):0):label[Math.round(i*.25)].rival
    if(!b){quiet++;falseVoiced+=+(lead.v[i]>.5);continue}
    const distance=Math.abs(a-b)
    const close=distance<=.5
    match+=+close;up+=+(lead.d[i]>.02);down+=+(lead.d[i]<-.02)
    v+=+(lead.v[i]>.5);n++
    if(a){err+=100*distance;held++}
    octaves+=+(Math.abs(distance-12)<=.5)
    const side=other&&Math.abs(a-other)<distance?2:close?1:0
    if(other){
       center+=+(Math.abs(a-other)<=.5)
       if(Math.abs(b-other)>1){
         two++;pairs+=+((close&&Math.abs(c-other)<=.5)||(Math.abs(a-other)<=.5&&Math.abs(c-b)<=.5))
         if(other<b&&other<55){lows++;bassMatch+=+(!!bass&&Math.abs(bass.p[i]-other)<=.5)}
         if(side&&previous&&previous!==side)jumps++
         if(side)previous=side
         wrong+=+(side===2)
       }
    }
  }
  signals[name]={n,match,center,up,down,voiced:v,octaves,wrong,pairs,two,jumps,quiet,falseVoiced,err,held,lows,bassMatch}
 }
 tracks.push({seed,kind,amp,digest,tuning,detune,signals})
}
const groups={}
for(const kind of new Set(tracks.map(r=>r.kind))) {
 const q=tracks.filter(t=>t.kind===kind)
 const row=groups[kind]={}
 for(const name of Object.keys(q[0].signals)){
   const sum=k=>q.reduce((n,r)=>n+r.signals[name][k],0)
   const f=(a,b)=>sum(b)?sum(a)/sum(b):null
   row[name]={f0:f('match','n'),pitches:f('pairs','two'),switches:sum('jumps'),falseOn:f('falseVoiced','quiet'),octaves:f('octaves','n'),bass:f('bassMatch','lows'),meanAbsoluteCents:f('err','held')}
 }
}
console.log(JSON.stringify({code,split,groups,tracks},null,2))
