import {strikePath} from '../../../src/music/strike-path.ts'
import {control,suite} from './controls.mjs'
import {features} from '../../../src/music/features.ts'
import {mono12k} from '../../../src/music/input.ts'
import {readFileSync as file} from 'node:fs'
import {deserialize} from 'node:v8'
import {unseal,seal} from './inputs.mjs'
import {join} from 'node:path'
const [dev,out,cache]=process.argv.slice(2)
const rows={}
function analyze(id,f,p){
 const point=strikePath(f,p)
 if(!point)return
 const {notes,periods,...entry}=point
 rows[id]=entry
 if(!cache||point.clear){
  const q=v=>v==null?'-':v.toFixed(2)
  console.log(id,point.clear?'!':'-',point.replacement?'*':'-',notes.length,q(point.precision),q(point.recall),q(point.periodRatio),point.edits,q(point.continuity),q(point.supported),q(point.confidence),q(point.baseline),point.cycle?.n||'-',q(point.cycle?.support))
 }
}
if(!cache){
 const original=unseal(dev).rows
 for(const [seed,kind] of suite('dev')){
  const {x}=control(seed,kind)
  const grid=original.find(row=>row.kind===kind)
  const f=features(mono12k(x),12000)
  analyze(kind,f,{beats:Float32Array.from([...grid.beats,f.duration])})
 }
}else{
 for(const id of Object.keys(unseal(dev).rows)){
   const {f,p}=deserialize(file(join(cache,id+'.bin')))
   analyze(id,f,p)
 }
}
seal(out,{rows})
