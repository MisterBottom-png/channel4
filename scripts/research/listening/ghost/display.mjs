/** Local offline comparison. Read the anonymous aggregates and the
 * explicit class curves only. No raw test sounds or feature streams. */
import {readFileSync as file,writeFileSync as put} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {strict as assert} from 'node:assert'
import {join} from 'node:path'
import {held} from './nomination.mjs'
import {indicators} from './book.mjs'
import {sha} from '../inputs.mjs'
const [folder,dest]=process.argv.slice(2)
const {lock,spec}=held()
const get=k=>JSON.parse(gunzipSync(file(join(folder,'ghost-'+k+'.json.gz'))))
const b=get('comparison'),a=get('ablations')
assert.equal(b.headline.lock,lock)
assert.equal(a.lock,lock)
const pick=(table,ids)=>Object.fromEntries(ids.map(k=>[k,table[k]]))
const names={'stress-dev':'Quiet notes','density-check':'Dense mixtures','wire-dev':'Soft vs scaled strikes','select':'Development kit'}
const sections={},strict={}
for(const [id,panel] of Object.entries({...b.validation,...b.heldOut})){
    sections[id]={};strict[id]={}
    for(const [name,v] of Object.entries(panel.details)){
       function sub(t){
          const m=t['mode/triple']
          return m?{truth:m.reference,hits:m.tp}:null
       }
       sections[id][name]={...panel.summary[name],triple:sub(v.by)}
       strict[id][name]={...indicators(v.strictGroups.all),classes:v.strict.body.per,
                         macro:v.strict.body.macro,triple:sub(v.strictGroups)}
    }
}
const curves={}
for(const [id,m] of Object.entries(a.cost.methods)){
    const k=id==='nominee'?'next':id
    curves[k]={levels:m.levels,hits:m.ghost,panels:pick(m.curves,Object.keys(names))}
}
const sets={}
for(const id of ['hidden','stress-fresh','strings-fresh','wire-blind']){
   const panel=b.heldOut[id]
   sets[id]=Object.fromEntries(Object.entries(panel.details).map(([k,v])=>[k,{by:v.by,confusion:v.confusion,wire:v.wire}]))
}
const test=b.preflight
const prices=(()=>{try{return get('performance').overview}catch(e){if(e.code!=='ENOENT')throw e}})()
const record={model:{sha:spec.payload,bytes:spec.bytes,binary:spec.binary},names,sections,strict,test,prices,curves,sets,
   stages:a.ladder.audit.summary,veto:b.veto.rows.map(t=>[t.mode,t.i,t.calls,t.seconds])}
const data=JSON.stringify(record).replaceAll('<','\\u003c')
assert(!/\/workspace|\/tmp\/|\bfile:|data:audio|\.wav|\.mp3|\.ogg/.test(data))
const disk=k=>file(new URL(k,import.meta.url),'utf8')
const result=disk('brief.html').replace('/* STYLE */',()=>disk('brief.css')).replace('/* PRIVATE_LOCAL_SUMMARIES */',()=>data)
    .replace('/* SCRIPT */',()=>disk('brief.js'))
assert(!result.includes('http:')&&!result.includes('https:'))
put(dest,result,{flag:'wx'})
console.log(Buffer.byteLength(result),sha(result))
