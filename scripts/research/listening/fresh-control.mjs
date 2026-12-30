/** A tiny nonmusical control for testing the adapter, never a new song. */
import {mkdirSync,writeFileSync as save} from 'node:fs'
import {join} from 'node:path'
import {sha} from './inputs.mjs'
const [folder]=process.argv.slice(2)
mkdirSync(folder,{mode:0o700})
const n=15*48000,a=Buffer.alloc(44+2*n)
const labels={version:1,duration:15,beats:[],downbeats:[],sections:[5,10],lead:[[1,0],[12,0]],
  activity:{vocals:[]},drums:{kick:[],snare:[],cymbals:[]},meters:[[0,15,5,4]]}
a.write('RIFF');a.writeUInt32LE(a.length-8,4);a.write('WAVEfmt ',8)
a.writeUInt32LE(16,16);a.writeUInt16LE(1,20);a.writeUInt16LE(1,22)
a.writeUInt32LE(48000,24);a.writeUInt32LE(96000,28);a.writeUInt16LE(2,32);a.writeUInt16LE(16,34)
a.write('data',36);a.writeUInt32LE(n*2,40)
for(let i=0;i<30;i++){
 const j=i*24000,k=i%5?1:0,band=Math.floor(i/10)
 const kind=['kick','snare','cymbals'][band]
 labels.beats.push(j/48000);labels.drums[kind].push(j/48000)
 if(!k)labels.downbeats.push(j/48000)
 for(let t=0;t<3100;t++)a.writeInt16LE(Math.round((k?8200:23000)*Math.exp(-t/525)*Math.sin(t*[.016,.071,.94][band])),44+2*(j+t))
}
const text=JSON.stringify(labels)+'\n'
const plan={version:1,cohort:'numerical',localResearchRights:true,labelRights:true,trainingHistoryReviewed:true,origin:'retained-48k',
  excluded:{artists:[],works:[],recordings:[],audio:[]},rows:[{id:'T0001',path:'input.wav',audio:sha(a),labels:sha(text),
   artists:['signals'],works:['pulses'],recordings:['export1'],source:'control'}]}
for(const [name,b]of [['T0001.json',text],['input.wav',a],['manifest.json',JSON.stringify(plan)+'\n']])save(join(folder,name),b,{flag:'wx',mode:0o600})
