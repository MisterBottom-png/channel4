import {test} from 'node:test'
import {strict as assert} from 'node:assert'
import {manifest,groups} from '../scripts/research/listening/fresh-manifest.mjs'

const m=(n:number)=>({id:'T000'+n,source:'expert',path:n+'.ogg',audio:String(n).repeat(64),labels:'d'.repeat(64),
  artists:['group'+n],works:['work'+n],recordings:['transfer'+n]})
const base={version:1,cohort:'new',origin:'retained-48k',localResearchRights:true,labelRights:true,trainingHistoryReviewed:true,
  excluded:{artists:['known'],works:['duplicate'],recordings:['transfer8'],audio:['7'.repeat(64)]}}
test('a listening corpus must clear both rights checks and known groups before playback',()=>{
  const doc={...base,rows:[m(1),m(2)]}
  assert.equal(manifest(doc),doc)
  for(const key of ['localResearchRights','labelRights','trainingHistoryReviewed'])assert.throws(()=>manifest({...doc,[key]:false}))
  for(const v of [{artists:['collaborator','known']},{works:['duplicate']},m(8),m(7),{source:'unknown'},{id:'test / file'},{id:m(2).id},{audio:m(2).audio}]){
    assert.throws(()=>manifest({...base,rows:[{...m(1),...v},m(2)]}))
  }
})
test('paired uncertainty keeps shared credits, works and recording families in one group',()=>{
  const r=[m(1),m(2),{...m(3),artists:['group2','group3'],works:['work1']},
    {...m(4),recordings:['transfer3']},m(5)]
  const g=groups(manifest({...base,rows:r}).rows)
  assert.equal(new Set(g.slice(0,4)).size,1)
  assert.notEqual(g[4],g[3])
})
