/** Measure the extra support for a proposed snare after fitting competing
 * recurring sounds. No labels or alternate mixtures enter this calculation.
 */
import type {Change, Signal} from '../../types.ts'
import {observations, support, decide} from '../../rival.ts'
import type {Finding} from '../../rival.ts'
import {fit, width, pre, pad} from '../../matched.ts'
import {match, patch, references, step} from './atoms.ts'

type Atom = NonNullable<ReturnType<typeof references>[number]>
type Samples = Float32Array | Float64Array
function dot(x:Samples, y:Samples, a=0, b=fit) {
    let v=0
    for(let i=a;i<b;i++)v+=x[i]*y[i]
    return v
}
function remove(x:Float64Array, y:Samples, ratio:number) {
    for(let i=0;i<width;i++)x[i]-=y[i]*ratio
}
function shifted(x:Samples, lag:number) {
    const z=new Float64Array(width)
    for(let i=Math.max(0,-lag);i<Math.min(width,width-lag);i++)z[i]=x[i+lag]
    return z
}

/** Search for a repeat of the donor's nuisance component among low-band
 * attacks that carry little drum evidence. All tests are recording-local. */
export function alternatives(s:Signal, ref:Atom) {
    const bank:{t:number;score:number}[]=[]
    for(let i=0;i<s.frames.length;i++){
        const t=s.frames[i]
        if(Math.min(Math.abs(t-ref.t),Math.abs(t-ref.u))<=50)continue
        let first=i,top=0
        while(first>0&&t-s.frames[first-1]<=14)first--
        for(let j=first;j<s.frames.length&&s.frames[j]-t<=14;j++){
            for(let k=0;k<3;k++)top=Math.max(top,s.scores[3*j+k])
        }
        if(top>=.20)continue
        // Bounded quiet-to-attack contrast. Exclude high-band noise.
        let prior=0,now=0,diff=0
        const a=t*step-pre
        for(let j=Math.max(a,2400);j<Math.min(s.left.length,a+fit);j++){
            const l=s.left[j],r=s.right[j]
            now+=l*l+r*r
            prior+=s.left[j-2400]**2+s.right[j-2400]**2
            diff+=(l-.975*s.left[j-1])**2+(r-.975*s.right[j-1])**2
        }
        if(now<=2*prior+1e-10||diff>.08*now)continue
        bank.push({t,score:(now-prior)/(Math.sqrt(now)+1e-12)})
    }
    const selected:number[]=[]
    for(const {t} of bank.sort((a,b)=>b.score-a.score||a.t-b.t)){
        if(selected.every(u=>Math.abs(t-u)>14))selected.push(t)
        if(selected.length===8)break
    }
    return selected.map(t=>{
        const y=patch(s,t)
        const q=match(ref.x,y)
        return {t,q,x:y.slice(q.at,q.at+width)}
    }).sort((a,b)=>b.q.held-a.q.held)
}

function compareNested(x:Samples, y:Samples, columns:Samples[], observedEnd:number) {
    // Orthogonalize on fit samples only. Apply each identical projection
    // on future samples for evaluation, without fitting any decay gain.
    const residual=Float64Array.from(y)
    const unique=Float64Array.from(x)
    const basis:Float64Array[]=[]
    for(const w of columns){
        const z=Float64Array.from(w)
        for(const v of basis)remove(z,v,dot(z,v))
        const size=Math.sqrt(dot(z,z))
        if(size<1e-9)continue
        for(let i=0;i<width;i++)z[i]/=size
        remove(unique,z,dot(unique,z))
        remove(residual,z,dot(residual,z))
        basis.push(z)
    }
    const retained=dot(unique,unique)/(dot(x,x)+1e-14)
    const gain=Math.max(0,dot(residual,unique)/(dot(unique,unique)+1e-14))
    const after=residual.slice()
    remove(after,unique,gain)
    function reduction(a:number,b:number) {
        const before=dot(residual,residual,a,b)
        return (before-dot(after,after,a,b))/(before+1e-14)
    }
    const held=reduction(fit,width)
    const extra=dot(residual,residual,fit,width)*held/(dot(y,y,fit,width)+1e-14)
    const from=Math.min(width,Math.max(fit,observedEnd))
    return {gain,retained,fit:reduction(0,fit),early:reduction(fit,fit+720),
            late:reduction(fit+720,width),held,extra,strict:reduction(from,width),
            strictSamples:width-from}
}

function evaluate(s:Signal, row:Finding, ref:Atom, refs:ReturnType<typeof references>,
                  bank:ReturnType<typeof alternatives>) {
    const y=patch(s,row.t)
    const onset=row.lag+ref.shift+pad
    const target=y.slice(onset,onset+width)
    const columns:Samples[]=[]
    for(const r of refs)if(r && (row.mask & (1<<r.k)) && r.k!==1 &&
        Math.min(Math.abs(row.t-r.t),Math.abs(row.t-r.u))>50){
        const a=match(r.x,y)
        if(a.corr>.26 && a.contrast>4 && a.gain>.01)columns.push(shifted(r.x,onset-a.at))
    }
    // The full lag search reads up to this point in the target;
    // strict reports only the later samples if any remain.
    const end=fit+2*pad-onset
    const direct=compareNested(ref.x,target,[],end)
    const known=compareNested(ref.x,target,columns,end)
    const competitor=bank.find(r=>Math.abs(r.t-row.t)>50 && r.q.corr>.3 && r.q.held>.04 &&
                             r.q.contrast>5 && r.q.gain>0)
    if(competitor)columns.push(competitor.x)
    const full=competitor?compareNested(ref.x,target,columns,end):known
    return {t:s.frames[row.nearest], candidate:row.t, ratio:row.ratio, original:row.held,
            competitor:competitor?.t??null, direct,known,full}
}

export function evidence(s:Signal, rows:Finding[]=observations(s).iterative,
                         edits:Change[]=decide(s,rows,'near').filter(x=>x.k!==0)) {
    const checks:ReturnType<typeof evaluate>[]=[]
    if(edits.every(x=>x.k!==1))return {edits,checks}
    const refs=references(s)
    const ref=refs[1]
    if(!ref)throw Error('Missing local snare reference')
    const bank=alternatives(s,ref)
    for(const edit of edits)if(edit.k===1){
        const q=rows.filter(v=>v.k===1&&v.nearest===edit.i&&v.mask&&support(v,'near'))
            .sort((a,b)=>b.held-a.held||a.i-b.i)[0]
        if(!q||Math.abs(edit.score-Math.min(.99,s.cuts[1]+.025+.12*q.corr))>1e-10)
            throw Error('Unmatched original snare edit')
        checks.push(evaluate(s,q,ref,refs,bank))
    }
    return {edits,checks,bank:bank.map(({t,q})=>({t,corr:q.corr,held:q.held,contrast:q.contrast}))}
}

type Check = ReturnType<typeof evaluate>
export const corroborated=(r:Check)=>r.competitor==null||
    (r.full.held>=.035&&r.full.early>0&&r.full.late>0)

/** Reuse the original proposed locations and scores unchanged. Pass
 * the original findings as well as the edits to skip a second scan. */
export function conditional(s:Signal, edits:Change[], rows?:Finding[]) {
    if(!edits.some(x=>x.k===1))return edits
    const {checks}=evidence(s,rows,edits)
    const rejected=new Set(checks.filter(c=>!corroborated(c)).map(c=>c.t))
    return edits.filter(x=>x.k!==1||!rejected.has(s.frames[x.i]))
}

/** Stand-alone equivalent of conditional(s, paired(s)), with one scan. */
export function propose(s:Signal) {
    const rows=observations(s).iterative
    const edits=decide(s,rows,'near').filter(x=>x.k!==0)
    return conditional(s,edits,rows)
}
