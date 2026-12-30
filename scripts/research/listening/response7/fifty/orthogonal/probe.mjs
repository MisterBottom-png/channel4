/** Evaluate the additional test only where the registered train-only
 * comparison generated a snare. Unchanged responses cancel exactly.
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
import {matches,movement,totals} from '../../matches.mjs'
import {fingerprint,revise} from '../../signal.mjs'
import {evidence,corroborated,conditional} from './conditional.ts'

const [lab,base,mode,dest]=process.argv.slice(2)
assert(['scene','edits'].includes(mode))
const groups=new Map()
for(const start of mode==='scene'?[24]:[0,24,48,72]){
    const path=join(base,'pairedT-'+start+'-'+(start+24)+'.json.gz')
    const data=file(path)
    assert.equal(sha(data),file(path+'.sha256','utf8').trim())
    const prior=JSON.parse(gunzipSync(data))
    assert.equal(prior.fold,'train')
    assert.equal(prior.fingerprint,fingerprint)
    assert.equal(prior.begin,start)
    assert.equal(prior.end,start+24)
    for(const name of ['paired.ts','rival.ts','matched.ts','cache.mjs','scenes.mjs'])
        assert.equal(prior.code[name],sha(file(new URL('../../'+name,import.meta.url))))
    for(const row of prior.changes){
        if(mode==='scene'&&row.id!==30)continue
        const edits=row.diff.upperIterate??[]
        if(!edits.some(x=>x.k===1))continue
        if(!groups.has(row.id))groups.set(row.id,new Map())
        groups.get(row.id).set(row.mask,edits)
    }
}
const stock=sourceBank(lab,'train')
const check=q=>q.held>=.035&&q.early>0&&q.late>0
const views={
    original:()=>true,
    drums:r=>check(r.known),
    held:r=>r.competitor==null||r.full.held>=.035,
    conditional:corroborated,
    tail:r=>r.competitor==null||r.full.strictSamples<192||r.full.strict>0,
    tightened:r=>r.original>=.6
}
const counts={all:{},diagnostic:{},others:{}}
const rows=[]
const cost=process.cpuUsage()
let seen=0,total=0,baseMicros=0,extraMicros=0,seconds=0
function cpuSince(start){
    const time=process.cpuUsage(start)
    return time.user+time.system
}
for(const [id,masks] of groups){
    assert(id>=0&&id<96)
    const d=design('train',id)
    const {b,files}=openPacket(cachePath(base,d))
    assert.deepEqual(b.d,d)
    const q=scene(stock,d)
    for(const mask of masks.keys()){
        const {x,truth}=q.render(mask)
        const stored=files[mask]
        assert(stored.mask===mask&&sha(x)===stored.digest)
        const a=recover(x,stored)
        seconds+=a.duration
        let start=process.cpuUsage()
        const findings=observations(a.signal).iterative
        const edits=decide(a.signal,findings,'near').filter(x=>x.k!==0)
        baseMicros+=cpuSince(start)
        assert.deepEqual(edits,masks.get(mask))
        start=process.cpuUsage()
        const {checks}=evidence(a.signal,findings,edits)
        extraMicros+=cpuSince(start)
        seen++
        total+=checks.length
        const keyed=new Map(checks.map(r=>[r.t,r]))
        const original=pack(a.hits)
        const positive=truth.filter(x=>x[0]===1).map(x=>x[1])
        for(const row of checks){
            const distance=Math.min(...positive.map(t=>Math.abs(t-row.t/200)))
            rows.push({id,mask,distance,...row})
        }
        for(const [name,keep] of Object.entries(views)){
            const take=edits.filter(x=>x.k!==1||keep(keyed.get(a.signal.frames[x.i])))
            if(name==='conditional'&&id===30&&mask===0)
                assert.deepEqual(take,conditional(a.signal,edits,findings))
            const changed=pack(revise(a,take))
            for(const hit of original)assert(changed.some(z=>z[0]===hit[0]&&z[1]===hit[1]))
            for(const ms of [25,50]){
                const a=matches(truth,original,ms/1000)[1]
                const b=matches(truth,changed,ms/1000)[1]
                const m=movement(a,b,ms/1000)
                const i=a.ref.indexOf(q.targets[1].time)
                const central=+(i>=0&&b.hits.has(i)&&!a.hits.has(i))
                const triad=+(central&&mask===7)
                const key=name+'-'+ms
                for(const view of [counts.all,id===30?counts.diagnostic:counts.others])
                    view[key]=totals(view[key]??{},m,{central,triad})
            }
        }
    }
    console.log('group',id,'recordings',seen,'snare edits',total)
}
assert.equal(seen,mode==='scene'?8:151)
assert.equal(total,mode==='scene'?32:260)
const cpu=process.cpuUsage(cost)
const meta={mode,groups:groups.size,seen,total,seconds,baseMs:baseMicros/1000,
            extraMs:extraMicros/1000,cpuMs:(cpu.user+cpu.system)/1000,
            rssKiB:process.resourceUsage().maxRSS}
console.log(meta)
for(const [name,v] of Object.entries(counts.all))
    console.log(name,v.gain,v.lost,v.introduced,v.removed,v.moved,v.central,v.triad)
put(dest,JSON.stringify({meta,counts,rows})+'\n',{flag:'wx'})
