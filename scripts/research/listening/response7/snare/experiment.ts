/** Fit a repeated mask in the original sample domain. A kick template
 * includes its sympathetic snare buzz. Score only the remaining contact.
 * The reference bank is rebuilt from the current recording on every call.
 */
import type {Change, Signal} from '../types.ts'

type Rescore = (left:Float32Array,right?:Float32Array)=>Signal
type Atom = {i:number,k:number,wave:Float32Array,positions:number[],d:number}
type Fit = {atom:Atom,lag:number,gain:number,quality:number,edge:number}
const hop=240, origin=2592, length=8064, margin=1728
const tiny=1e-14
const cap=(x:number)=>Math.max(0,Math.min(1,x))

function patch(s:Signal,i:number,pad=0) {
    const dst=new Float32Array(length+2*pad)
    const start=s.frames[i]*hop-origin-pad
    const a=Math.max(0,-start),b=Math.min(dst.length,s.left.length-start)
    for(let j=a;j<b;j++)dst[j]=(s.left[start+j]+s.right[start+j])*.5
    return dst
}

function positions(s:Signal,i:number,gap:number) {
    let a=i,b=i
    while(a>0&&s.frames[i]-s.frames[a-1]<=gap)a--
    while(b+1<s.frames.length&&s.frames[b+1]-s.frames[i]<=gap)b++
    return [a,b]
}

function local(s:Signal,i:number,k:number,gap:number) {
    const [a,b]=positions(s,i,gap)
    let high=0
    for(let j=a;j<=b;j++)high=Math.max(high,s.scores[3*j+k])
    return high
}

function dictionary(s:Signal,k:number) {
    const choices:{i:number,weight:number}[]=[]
    for(let i=0;i<s.frames.length;i++){
        if(!s.accepted[3*i+k]||s.scores[3*i+k]<.64)continue
        const other=Math.max(local(s,i,(k+1)%3,4),local(s,i,(k+2)%3,4))
        if(other>.48)continue
        choices.push({i,weight:s.scores[3*i+k]-.88*other})
    }
    return choices.sort((a,b)=>b.weight-a.weight).slice(0,6).map(({i})=>{
        const wave=patch(s,i,margin),d=k===0?12:5
        // Salient edges at distinct times vote for a lag in original
        // 48 kHz samples. The full waveform must confirm the vote.
        const positions:number[]=[]
        for(let a=margin+origin-288;a<margin+origin+1920;a+=96){
            let peak=0,best=a
            for(let t=a;t<a+96;t++){
                const e=Math.abs(wave[t]-wave[t-d])
                if(e>peak){best=t;peak=e}
            }
            if(peak>1e-8)positions.push(best)
        }
        return {i,k,wave,positions,d}
    })
}

function align(target:Float32Array,atom:Atom,offset:number,radius:number,buffer:Float64Array) {
    const {wave,positions,d}=atom
    const n=2*radius+1
    buffer.fill(0,0,n)
    for(const j of positions){
        const v=wave[j]-wave[j-d],at=j-margin+offset-radius
        for(let t=0;t<n;t++)buffer[t]+=v*(target[at+t]-target[at+t-d])
    }
    let best=0
    for(let t=1;t<n;t++)if(buffer[t]>buffer[best])best=t
    return best+offset-radius
}

function fit(y:Float32Array,atom:Atom,lag:number):Fit {
    const x=atom.wave,d=atom.d
    let aa=tiny,bb=tiny,ab=0,cc=tiny,dd=tiny,cd=0
    for(let t=origin-216;t<origin+2064;t++){
        const u=t+margin,v=t+lag
        const a=x[u],b=y[v],c=a-x[u-d],e=b-y[v-d]
        aa+=a*a;bb+=b*b;ab+=a*b;cc+=c*c;dd+=e*e;cd+=c*e
    }
    const raw=ab/Math.sqrt(aa*bb),edge=cd/Math.sqrt(cc*dd)
    const cymbal=atom.k===2
    const quality=cymbal?.28*raw+.72*edge:.65*raw+.35*edge
    // Independent gain estimate from the bright attack for cymbals.
    // Kicks use the body for gain, while their edges confirm phase.
    const gain=cymbal?cd/cc:(ab+.25*cd)/(aa+.25*cc)
    return {atom,lag,gain,quality,edge}
}

function bestFit(y:Float32Array,bank:Atom[],delta:number,range:number,
                 s:Signal,i:number,buffer:Float64Array) {
    let best:Fit|undefined
    for(const atom of bank){
        if(Math.abs(s.frames[i]-s.frames[atom.i])<42)continue
        const lag=align(y,atom,delta,range,buffer)
        const q=fit(y,atom,lag)
        if(q.gain<=.015||q.gain>5||q.edge<.12)continue
        if(!best||q.quality>best.quality)best=q
    }
    return best
}

function subtract(y:Float32Array,q:Fit){
    const x=q.atom.wave
    for(let j=0;j<y.length;j++)y[j]-=q.gain*x[j+margin-q.lag]
}

function masks(s:Signal,i:number,kick:number,cym:number,banks:Atom[][],x:Float32Array,
               buffer:Float64Array,skip:boolean) {
    // A kick can hide the best cymbal match and vice versa. Condition
    // each fit on the other one in a single extra pass for joint hits.
    const y=x.slice()
    const both=kick>=0&&cym>=0
    const fits:(Fit|undefined)[]=[]
    for(let n=0;n<(both&&!skip?4:2);n++){
        const a=n%2,j=a===0?kick:cym
        if(j<0)continue
        const k=a===0?0:2,other=fits[1-a]
        y.set(x)
        if(!skip&&other)subtract(y,other)
        const q=bestFit(y,banks[k],(s.frames[j]-s.frames[i])*hop,624,s,i,buffer)
        fits[a]=q&&q.quality>=.43?q:undefined
    }
    y.set(x)
    if(!skip)for(const q of fits)if(q)subtract(y,q)
    return {y,fits:fits.filter((q):q is Fit=>!!q)}
}

// Decay, amplitude, and freshness are measured independently of the
// residual classifier. Search for a fresh edge over a ±16 ms interval.
function envelope(y:Float32Array){
    const e=new Float64Array(84),v=new Float64Array(84),high=new Float64Array(84)
    for(let j=12;j<y.length;j++){
        const b=Math.floor(j/96),x=y[j]
        e[b]+=x*x;v[b]+=(x-y[j-7])**2;high[b]+=(x-y[j-1])**2
    }
    function sum(x:Float64Array,a:number,n:number){
        let total=tiny
        for(let j=a;j<a+n;j++)total+=x[j]
        return total/n
    }
    let top=0,at=27
    for(let j=18;j<=35;j++){
        const fresh=sum(v,j,5)-sum(v,j-7,6)
        if(fresh>top){top=fresh;at=j}
    }
    const attack=sum(v,at,8),body=sum(v,at+8,12),after=sum(v,at+20,17)
    return {lag:at*96-origin,level:Math.sqrt(sum(e,at,16)),attack:Math.sqrt(attack),
        rise:attack/sum(v,at-13,11),tail:after/attack,sustain:body/attack,
        color:sum(high,at,16)/sum(v,at,16),bright:sum(v,at,16)/sum(e,at,16)}
}

function residualScore(rescore:Rescore,y:Float32Array,lag:number){
    // Fade only the margins of the temporary residual. The central 80 ms
    // remains unscaled. Padding provides the short transform's context.
    const pad=5760
    const clip=new Float32Array(y.length+2*pad)
    for(let j=0;j<y.length;j++)clip[pad+j]=y[j]*Math.min(1,j/1152,(y.length-j)/1792)
    const signal=rescore(clip)
    let snare=0
    for(let j=0;j<signal.frames.length;j++){
        if(Math.abs(signal.frames[j]*hop-(pad+origin+lag))>960)continue
        snare=Math.max(snare,signal.scores[3*j+1])
    }
    return snare
}

export type Observation = {
    i:number;at:number;mask:number;prior:number;lag:number;quality:number;edge:number;
    rise:number;tail:number;sustain:number;color:number;bright:number;fraction:number;
    level:number;attack:number;repeat:number;test:number
}
export function observe(s:Signal,rescore?:Rescore,skipSubtraction=false):Observation[]{
    const banks=[0,1,2].map(k=>dictionary(s,k))
    const rows:Observation[]=[]
    if(banks[1].length<2)return rows
    const buffer=new Float64Array(margin*2+1)
    for(let i=0;i<s.frames.length;i++){
        if(!s.accepted[3*i]&&!s.accepted[3*i+2])continue
        if(local(s,i,1,12)>=s.cuts[1]-.011)continue
        const [l,h]=positions(s,i,4)
        let kick=-1,cym=-1
        for(let j=l;j<=h;j++){
            if(s.accepted[3*j])kick=j
            if(s.accepted[3*j+2])cym=j
        }
        if(kick>=0&&kick!==i)continue
        const x=patch(s,i)
        const {y,fits}=masks(s,i,kick,cym,banks,x,buffer,skipSubtraction)
        if(!fits.length)continue
        const base=envelope(x),feature=envelope(y)
        const fraction=feature.level/(base.level+tiny)
        const qual=Math.min(...fits.map(q=>q.quality))
        const edge=Math.min(...fits.map(q=>q.edge))
        const match=bestFit(y,banks[1],0,1440,s,i,buffer)
        const repeat=match?.quality??0
        const where=match&&repeat>.64?match.lag:feature.lag
        const [start,end]=positions(s,i,5)
        let at=i,merit=-Infinity
        for(let j=start;j<=end;j++){
            const d=Math.abs((s.frames[j]-s.frames[i])*hop-where)
            const score=s.scores[j*3+1]-.3*d/hop
            if(score>merit){at=j;merit=score}
        }
        const prior=s.scores[at*3+1]
        const canCheck=fraction>.028&&feature.rise>1.4&&repeat>=.34&&repeat<.64&&prior>.045
        const test=rescore&&canCheck?residualScore(rescore,y,feature.lag):0
        rows.push({i,at,mask:(kick>=0?1:0)+(cym>=0?2:0),prior,quality:qual,edge,
            ...feature,fraction,repeat,test})
    }
    return rows
}

export function decide(s:Signal,rows:Observation[],mode='full'):Change[]{
    const out:Change[]=[]
    const chosen:number[]=[]
    for(const r of rows){
        if(r.quality<.53||r.edge<.16||r.fraction<.028)continue
        const repeated=r.repeat>=.64
        const fresh=r.rise>1.30&&r.sustain>.040&&r.tail<1.50&&r.sustain<1.44
        const valid=mode==='no-decay'||fresh
        const test=mode!=='no-rescore'&&r.test>.81
        if(!valid||(!repeated&&!test))continue
        if(local(s,r.at,1,10)>=s.cuts[1]-.011)continue
        const frame=s.frames[r.at]
        if(chosen.some(t=>Math.abs(t-frame)<14))continue
        chosen.push(frame)
        out.push({i:r.at,k:1,score:cap(s.cuts[1]+.025+.15*(repeated?r.repeat:r.test)),
            reason:repeated?'repeated snare in residual':'snare attack after waveform subtraction'})
    }
    return out
}

export function propose(signal:Signal,rescore?:Rescore):Change[]{
    return decide(signal,observe(signal,rescore))
}
