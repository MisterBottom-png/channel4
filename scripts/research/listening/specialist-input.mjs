/** Blinded, nonmusical development controls for the external specialist.
 * Use the same mixed samples as the compact paths. Nothing goes online. */
import {writeFileSync as save,mkdirSync} from 'node:fs'
import {join} from 'node:path'
import {cases,scene} from './duets.mjs'
import {testTone,toneScenes} from './tone-controls.mjs'
import {ensembleCases,ensemble} from './ensemble-scenes.mjs'
import {run} from '../../../src/music/pass.ts'
import {positionedInput} from '../../../src/music/spatial.ts'
import {sha,unseal,seal} from './inputs.mjs'
const [root,dest]=process.argv.slice(2)
mkdirSync(dest,{recursive:true})
const files=[]
for(const src of ['fieldT1','field1','fieldE1']){
 const {name,split,rows}=unseal(join(root,src,'index.json'))
 if(split!=='dev')throw Error('Use development controls')
 const controls=name==='duo'?[...cases(split)]:name==='tones'?[113,129,145].flatMap(a=>toneScenes.map((type,i)=>({type,seed:a+i}))):[...ensembleCases(split)]
 for(const [j,{id,pcm,frames}] of rows.entries()){
   const spec=controls[j],index=files.length
   let x
   if(name==='duo')x=scene(spec).pcm
   if(name==='tones')x=testTone(spec.seed,spec.type).x
   if(name==='ensemble'){
     const {left,right}=ensemble(spec)
     x=run(positionedInput(left,right)).pcm
   }
   if(sha(x)!==pcm)throw Error('different input')
   save(join(dest,index+'.f32'),x,{flag:'wx',mode:0o600})
   files.push({index,id,pcm,src,frames})
 }
 console.log(name,rows.length)
}
seal(join(dest,'input.json'),{rate:12000,files})
