/** Blinded alignment ablation on generated waveform observations. */
import {observations} from './ride-input.mjs'
import {portion} from '../../../src/music/changes.ts'
import {smooth} from '../../../src/math.ts'
import {structure} from '../../../src/music/structure.ts'
import {changes} from '../../../src/music/changes.ts'
import {narrativeSteps} from '../../../src/music/narrative.ts'
import {run} from '../../../src/music/pass.ts'
import {seal,sha} from './inputs.mjs'
import {readFileSync as file} from 'node:fs'
const [root,dest,...trials]=process.argv.slice(2)
function alternative(l,f,variant){
  const hz=l.chords.hz,size=l.chords.profile.length/12,strength=new Float32Array(size).fill(1)
  const profile=l.chords.profile.slice()
  for(let i=0;i<size;i++){
    const t=i/hz
    const voice=portion(l.leadActivity.sustain,t-.1,t+.1,l.hz)
    const bass=portion(l.bassActivity.sustain,t-.1,t+.1,l.hz)
    strength[i]*=smooth(.025,.26,Math.max(voice,bass*.82))
    if(variant&1){
      for(let j=12*i;j<12*i+12;j++){
        let base=0,n=0
        for(let k=j-15*12;k<=j+15*12;k+=12)if(k>=0&&k<profile.length){
          base+=l.chords.profile[k]
          n++
        }
        profile[j]=Math.max(0,profile[j]-.84*base/n)
      }
    }
    if(variant&2)for(let k=Math.max(0,i*5-2);k<Math.min(l.lead.pitch.length,i*5+3);k++){
      if(!l.lead.pitch[k])continue
      const cell=Math.round(l.lead.pitch[k]-l.chords.tuningCents/100)%12
      profile[12*i+cell]+=.046*l.lead.presence[k]
    }
    if(variant&4)for(let k=Math.max(0,i*5-2);k<Math.min(l.lead.pitch.length,i*5+3);k++){
      for(let j=0;j<12;j++)profile[12*i+j]+=.064*f.chroma[k*12+j]
    }
  }
  return profile
}
const rows=[]
for(const a of observations(root)){
 const {expressive:f,c,p,m,timing,listening:l,id,set}=a
 const d=changes(f,p,m,timing,l.layers,l.rests)
 const body=structure(f,c,p,m,false,timing,{changes:d,rests:l.rests})
 for(const variant of trials){
   const {links,sections}=run(narrativeSteps(f,d,l.layers,body.sections,body.phrases,undefined,alternative(l.layers,f,Number(variant))))
   rows.push({variant,id,set,links,sections})
   console.log(id,variant,links.filter(x=>x.support>=.58).map(l=>[l.start,l.prior,l.shift,l.support].map(x=>Number(x.toFixed(2))).join(':')).join(' '))
 }
}
seal(dest,{rows,code:sha(file('src/music/narrative.ts'))})
