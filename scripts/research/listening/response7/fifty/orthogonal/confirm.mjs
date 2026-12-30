/** Fixed development confirmation of the frozen conditional filter.
 * Select playback solely by pre-existing upperIterate activity. Never
 * reconstruct an unaffected background or pass its labels to inference.
 */
import {strict as assert} from 'node:assert'
import {join} from 'node:path'
import {readFileSync as file,writeFileSync as put} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {sha} from '../../../inputs.mjs'
import {pack} from '../../../percussion/forecast.mjs'
import {cachePath,openPacket,recover} from '../../cache.mjs'
import {design,sourceBank,scene} from '../../scenes.mjs'
import {observations,decide} from '../../rival.ts'
import {matches,movement,totals,targetDetails} from '../../matches.mjs'
import {fingerprint,revise} from '../../signal.mjs'
import {conditional,evidence,corroborated} from './conditional.ts'

const [lab,base,out]=process.argv.slice(2)
const start=process.cpuUsage()
const intervals=[25,50]
const phases=['T6','upperIterate','conditional']
const labels=['kick','snare','cymbal']
const groups=new Map()
const registered=new Map()
const files=['paired-run.mjs','paired.ts','rival.ts','matched.ts','signal.mjs',
             'matches.mjs','cache.mjs','scenes.mjs','study.mjs']
const refs=['atoms.ts','conditional.ts']
const digest=name=>sha(file(new URL(name,import.meta.url)))
const initial=refs.map(digest)

function csv(name,fields,rows) {
    const header=fields.split(' ')
    for(const row of rows)assert.equal(row.length,header.length)
    const s=[header,...rows].map(row=>row.join(',')).join('\n')+'\n'
    put(join(out,name+'.csv'),s,{flag:'wx'})
}
function add(dict,key,values){dict.set(key,totals(dict.get(key)??{},values))}
function cpu(t){const c=process.cpuUsage(t);return (c.user+c.system)/1000}
function memory(){return process.resourceUsage().maxRSS}
function rounded(q){return Math.round(q*1000)/1000}
function percentile(list,p){
    if(!list.length)return ''
    list=[...list].sort((a,b)=>a-b)
    const j=(list.length-1)*p,a=Math.floor(j)
    return rounded(list[a]+(j-a)*(list[Math.ceil(j)]-list[a]))
}

for(const from of [0,48,96,144]){
    const path=join(base,'pairedV-'+from+'-'+(from+48)+'.json.gz')
    const data=file(path)
    assert.equal(sha(data),file(path+'.sha256','utf8').trim())
    const prior=JSON.parse(gunzipSync(data))
    assert.equal(prior.fold,'validation')
    assert.equal(prior.fingerprint,fingerprint)
    assert.equal(prior.begin,from)
    assert.equal(prior.end,from+48)
    for(const name of files)assert.equal(prior.code[name],digest('../../'+name))
    const seen=new Set()
    for(const r of prior.rows){
        assert(r.d.fold==='validation'&&r.d.id>=from&&r.d.id<from+48&&intervals.includes(r.w))
        const clock=r.d.id+'/'+r.w
        assert(!seen.has(clock))
        seen.add(clock)
        for(const phase of phases.slice(0,2)){
            for(const k of [1,2])add(registered,[phase,r.w,k].join('/'),r.out[phase].lines[k])
            add(registered,[phase,r.w].join('/'),r.out[phase].trio)
        }
    }
    assert.equal(seen.size,96)
    for(const {id,mask,diff} of prior.changes){
        const edits=diff.upperIterate??[]
        if(!edits.length)continue
        assert(id>=from&&id<from+48&&Number.isInteger(mask)&&mask>=0&&mask<=7)
        assert(edits.every(x=>x.k===1||x.k===2))
        if(!groups.has(id))groups.set(id,new Map())
        assert(!groups.get(id).has(mask))
        groups.get(id).set(mask,edits)
    }
}
assert.equal(groups.size,82)

const coverage=new Map()
function track(status,k,d,mask,frame){
    const tag=labels[k]+'/'+status
    if(!coverage.has(tag))coverage.set(tag,{events:0,sites:new Set(),clips:new Set(),groups:new Set()})
    const t=coverage.get(tag)
    t.events++
    t.groups.add(d.id)
    t.clips.add(d.id+'/'+mask)
    t.sites.add(d.id+'/'+frame)
}
const movements=new Map(),errors=new Map(),triads=new Map()
const compare=[['T6','upperIterate'],['T6','conditional'],['upperIterate','conditional']]
function score(q,truth,mask,forecasts) {
    for(const ms of intervals){
        const lines=Object.fromEntries(phases.map(p=>[p,matches(truth,forecasts[p],ms/1000)]))
        for(const [a,b] of compare){
            for(const k of [1,2]){
                const old=lines[a][k],now=lines[b][k]
                const changes=movement(old,now,ms/1000)
                const key=[a,b,ms,k].join('/')
                const time=q.targets[k].time,present=!!(mask&(1<<k))
                const before=targetDetails(old,time,present,ms/1000)
                const after=targetDetails(now,time,present,ms/1000)
                const gained=+(present&&before.hit==null&&after.hit!=null)
                const lost=+(present&&before.hit!=null&&after.hit==null)
                const alarm=+(!present&&!before.false&&after.false)
                const cleared=+(!present&&before.false&&!after.false)
                add(movements,key,{...changes,targetGain:gained,targetLost:lost,targetNew:alarm,targetRemoved:cleared,
                   tripleGain:+(gained&&mask===7),tripleLost:+(lost&&mask===7)})
                if(!errors.has(key))errors.set(key,[])
                const e=errors.get(key)
                for(const [i,t] of now.hits)if(!old.hits.has(i))e.push((t-now.ref[i])*1000)
            }
        }
        if(mask===7)for(const p of phases){
            const times=lines[p].map((w,k)=>w.hits.get(w.ref.indexOf(q.targets[k].time)))
            const all=times.every(t=>t!=null)
            const same=all&&new Set(times.map(t=>Math.round(t*200))).size===1
            add(triads,p+'/'+ms,{complete:+all,same:+same})
        }
    }
}

const stock=sourceBank(lab,'validation')
let n=0,seconds=0,rawMs=0,filterMs=0,auditMs=0,examined=0,snareN=0,snareSec=0
for(const [id,masks] of groups){
    const d=design('validation',id)
    const packed=openPacket(cachePath(base,d))
    assert.deepEqual(packed.b.d,d)
    const q=scene(stock,d)
    for(const [mask,original] of masks){
        const {x,truth}=q.render(mask)
        const stored=packed.files[mask]
        assert.equal(stored.mask,mask)
        assert.equal(sha(x),stored.digest)
        const a=recover(x,stored),s=a.signal
        seconds+=a.duration
        n++
        let begin=process.cpuUsage()
        const findings=observations(s).iterative
        const edits=decide(s,findings,'near').filter(x=>x.k!==0)
        rawMs+=cpu(begin)
        assert.deepEqual(edits,original)
        begin=process.cpuUsage()
        const kept=conditional(s,edits,findings)
        filterMs+=cpu(begin)
        assert(kept.every(x=>edits.includes(x)))
        assert.deepEqual(kept.filter(x=>x.k===2),edits.filter(x=>x.k===2))
        begin=process.cpuUsage()
        const {checks}=evidence(s,findings,edits)
        auditMs+=cpu(begin)
        const byFrame=new Map(checks.map(v=>[v.t,v]))
        if(checks.length){snareN++;snareSec+=a.duration}
        for(const item of edits){
            const k=item.k,frame=s.frames[item.i]
            track('proposed',k,d,mask,frame)
            if(k===1){
                const row=byFrame.get(frame)
                assert(row&&corroborated(row)===kept.includes(item))
                if(row.competitor!==null)track('alternative',k,d,mask,frame)
            }
            track(kept.includes(item)?'retained':'vetoed',k,d,mask,frame)
        }
        const preds={T6:pack(a.hits),upperIterate:pack(revise(a,edits)),
                     conditional:pack(revise(a,kept))}
        for(const p of phases.slice(1)){
            const stamps=new Set(preds[p].map(e=>e.join('/')))
            assert(preds.T6.every(e=>stamps.has(e.join('/'))))
        }
        score(q,truth,mask,preds)
    }
    examined++
    if(examined%8===0)console.log('Backgrounds',examined,'renders',n,'RSS KiB',memory())
}
assert.equal(n,586)
assert.equal(snareN,329)
assert.deepEqual(refs.map(digest),initial)
const timing=[n,rounded(seconds),snareN,rounded(snareSec),rounded(rawMs),rounded(filterMs),
              rounded(auditMs),rounded(cpu(start)),memory()]
const pop=[]
for(const k of [1,2])for(const field of ['proposed','alternative','retained','vetoed']){
    if(k===2&&field==='alternative')continue
    const a=coverage.get(labels[k]+'/'+field)
    pop.push([labels[k],field,a?.events??0,a?.clips.size??0,a?.sites.size??0,a?.groups.size??0])
}
const scores=[],timings=[]
for(const ms of intervals){
    for(const [a,b] of compare){
        const A=triads.get(a+'/'+ms),B=triads.get(b+'/'+ms)
        const base=registered.get('T6/'+ms),raw=registered.get('upperIterate/'+ms)
        if(a==='T6'&&b==='upperIterate')for(const v of ['same','complete'])
            assert.equal(B[v]-A[v],raw[v]-base[v])
        timings.push([ms,a,b,B.complete-A.complete,B.same-A.same])
        for(const k of [1,2]){
            const key=[a,b,ms,k].join('/')
            const delta=movements.get(key)
            const ref=registered.get('T6/'+ms+'/'+k)
            const full=registered.get('upperIterate/'+ms+'/'+k)
            if(b==='upperIterate')for(const tag of ['gain','lost','moved','introduced','removed','targetGain',
                'targetLost','targetNew','targetRemoved'])assert.equal(delta[tag],full[tag])
            const old=a==='T6'?ref:full
            const hits=old.hits+delta.gain-delta.lost
            const extras=old.fp+delta.introduced-delta.removed
            assert.equal(ref.ref,full.ref)
            const signed=errors.get(key),absolute=signed.map(Math.abs)
            assert.equal(signed.length,delta.gain)
            scores.push([ms,a,b,labels[k],old.ref,old.hits,hits,old.fp,extras,
               ...['gain','lost','moved','introduced','removed','targetGain','targetLost','targetNew','targetRemoved',
                   'tripleGain','tripleLost'].map(k=>delta[k]),
               percentile(signed,.5),percentile(absolute,.5),percentile(absolute,.95)])
        }
    }
}
console.log('Coverage',pop)
console.log('Events',scores)
console.log('Triple changes',timings)
console.log('Cost',timing)
csv('confirmation','ms before after instrument references beforeMatched afterMatched beforeFalse afterFalse '+
    'gain lost moved introduced removed centralGain centralLost centralIntroduced centralRemoved tripleGain tripleLost '+
    'signedMedianMs absMedianMs absP95Ms',scores)
csv('confirmation-sites','instrument status proposals renders sites backgrounds',pop)
csv('confirmation-triples','ms before after completeDelta exactTickDelta',timings)
csv('confirmation-time','renders seconds snareRenders snareSeconds originalCpuMs filterCpuMs auditCpuMs totalCpuMs peakKiB',[timing])
