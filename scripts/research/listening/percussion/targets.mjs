/** Attach targets in a second process. No inference code is allowed to
 * load labels. Held targets additionally require a locked prediction. */
import {readFileSync as file} from 'node:fs'
import {join} from 'node:path'
import {strict as assert} from 'node:assert'
import {unseal,seal,sha} from '../inputs.mjs'
import {signature,sample} from './generated.mjs'
import {instruments,design,mix} from './mixes.mjs'

const [root,permit,...sets]=process.argv.slice(2)
for(const set of sets){
  const filename=join(root,set+'.json')
  const data=unseal(filename),prior=sha(file(filename))
  const isLab=!!data.links.inventory
  if(!['train','validation'].includes(data.fold)){
     if(permit==='-')throw Error('Held references require a frozen forecast')
     const proof=unseal(permit)
     assert.equal(proof.inputs[set],prior)
     assert.equal(proof.lock,sha(file(new URL('./DECISION.json',import.meta.url))))
  }
  assert.equal(sha(file(join(root,set+'.f32'))),data.digest)
  const spec=isLab?design(set):signature(set)
  assert.equal(data.fold,isLab?spec.fold:spec.split)
  assert.deepEqual(data.rows.map(x=>x.seed),isLab?spec.seeds:spec.group)
  assert.deepEqual(data.source,spec.source)
  const kit=isLab?instruments(join(root,'stock'),data.fold):null
  if(kit)assert.equal(data.links.inventory,kit.digest)
  const labels=[]
  for(const [i,t] of data.rows.entries()){
    const {x,...rest}=isLab?mix(set,t.seed,kit.bank):sample(set,t.seed)
    assert.equal(sha(x),t.digest)
    assert.ok(rest.truth.every(([kind,a])=>kind>=0&&kind<=2&&a>=0&&a<t.duration))
    labels.push({seed:t.seed,...rest})
    if(i%180===179)console.log(set,i+1)
  }
  seal(join(root,set+'-truth.json'),{prior,fold:data.fold,labels,proof:permit==='-'?null:sha(file(permit)),script:sha(file(new URL(import.meta.url)))})
  console.log(set,data.rows.length,labels.reduce((n,x)=>n+x.truth.length,0),'reference events')
}
