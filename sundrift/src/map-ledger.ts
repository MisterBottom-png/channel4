/** Extra tables share the playable chart and selected board trace. The
 * viewer only holds a page of DOM rows, including on very long imports. */
import type { Chart } from './analysis.ts'
import type { Lens } from './map-lanes.ts'
import type { RideDecision } from './decisions.ts'
import { asTime } from './math.ts'

const fmt=(v:number)=>Math.round(v*100)+'%'
const at=(t?:number|null)=>t==null?'—':asTime(t)+'.'+String(Math.floor(1000*t+.0001)%1000).padStart(3,'0')
const ms=(t:number|null)=>t==null?'—':(t>=.0005?'+':'')+Math.round(t*1000)+' ms'
const why:Record<RideDecision['reason'],string>={
  marked:'Marked launch',anchor:'Musical anchor',route:'Best route',shared:'Same crest',
  'higher priority':'Stronger event',spacing:'Too close',finish:'Finish margin',
  contrast:'Expression only',support:'Weak support',continuity:'Ride continuity',
  preflight:'Safety check',smoothing:'Smoothed out'
}
type Row=readonly [number,...(string|number)[]]
export interface Ledger {heading:string[];about:string;rows:Row[]}
export const ledgers={
  splits:'Releases',moves:'Wave choices',parts:'Parts',refrains:'Returns',context:'Sections'
}
export function ledger(c:Chart,key:string):Ledger|undefined{
  const {layers,story:s}=c.listening
  const rider=c.plan!.reference!
  if(key==='moves'){
    const visits=new Map(rider.passes.map(p=>[p.expected,p.time]))
    const events=new Map(s.events.map(e=>[e.id,e]))
    return {
      heading:['Heard','Event','Evidence','Strength','Timing trust','Decision','Reason','Proposed','Crest','Board','Board − event','Competing crest'],
      about:'The first time is the observation. A planned crest can serve several cues. Board timing is measured in the selected ride. A crossing says nothing about your release accuracy.',
      rows:(c.plan?.decisions??[]).map(d=>{
        const e=events.get(d.event)!
        const pass=d.planned==null?undefined:visits.get(d.planned)
        return [d.intended,e.type,e.basis+' · '+e.source,fmt(e.salience),fmt(e.timing),d.action,
          why[d.reason]+(d.adjusted?' · adjusted':''),at(d.proposed),at(d.planned),at(pass),
          pass==null?'—':ms(pass-d.intended),at(d.conflict)]
      })
    }
  }
  if(key==='splits')return {
    heading:['Input','Valley','Input − valley','Judge offset','Beat offset','Charge','Landing','Result','Timing points'],
    about:'Negative is early. Compare the end of your hold with the moving valley. The judge samples on a 120 Hz step and uses distance and relative speed. Landing quality is separate. A dash means no related beat or crossing.',
    rows:(rider.releases??[]).map(r=>[r.input,at(r.valley),ms(r.offset),ms(r.scoreOffset),ms(r.beatOffset),
      fmt(r.charge),at(r.landing),r.result,r.timingPoints])
  }
  if(key==='refrains')return {
    heading:['Return','Earlier','Until','Support','Similarity','Time scale','Basis'],
    about:'Each arch links two similar passages. A return can be shorter, stronger or orchestrated differently. Similarity alone cannot identify a chorus.',
    rows:s.links.map(r=>[r.start,at(r.prior),at(r.end),fmt(r.support),fmt(r.similarity),r.stretch.toFixed(2)+'×',r.evidence])
  }
  if(key==='context')return {
    heading:['Start','End','Role','Evidence','Basis','Family','Earlier','Contrast'],
    about:'Section names are estimates. A family groups similar passages. A repeated harmonic cycle can keep the same solo and does not have to create a section or a wave.',
    rows:s.sections.map((a,i)=>[a.start,at(a.end),a.role,fmt(a.roleEvidence),a.basis,a.family+1,at(a.prior),fmt(c.sections[i].novelty)])
  }
  if(key==='parts')return {
    heading:['Start','End','Carrying part','Support','Alternative','Lead','Other activity'],
    about:'The estimates describe the whole mix. A part can be active without carrying a phrase. Uncertain handovers stay unknown. Vocal evidence is experimental and never identifies a person.',
    rows:(s.performance?.phrases??[]).map(p=>{
      const heard=layers.parts.lanes.filter(lane=>{
        if(lane.instrument===p.leader||lane.instrument==='vocals')return false
        const n=Math.min(lane.confidence.length,Math.floor(p.end*layers.hz))
        let ticks=0
        for(let i=Math.max(0,Math.ceil(p.start*layers.hz));i<n;i++)
          if(lane.confidence[i]>=lane.threshold&&++ticks>=4)return true
        return false
      })
      return [p.start,at(p.end),p.leader,fmt(p.support),p.alternative,p.solo?'Prominent':'—',heard.map(x=>x.instrument).join(', ')||'—']
    })
  }
}
export function examples(c:Chart){
  const cases:{label:string;time:number;lens:Lens;description:string}[]=[]
  const {story:s,rests}=c.listening
  const longest=rests.slice().sort((a,b)=>(b.end-b.start)-(a.end-a.start)).find(r=>r.start>.8&&r.end<c.duration-.65)
  const link=s.links.slice().sort((a,b)=>b.support-a.support).find(x=>x.support>=.60)
  const shift=s.performance?.handovers.find(x=>x.supported)
  const items=c.plan?.decisions??[]
  const lift=items.find(d=>d.action==='launch'&&d.planned!=null)
  const mark=lift??items.find(d=>d.action==='crest'&&d.passed!=null&&d.intended>1)
  const less=items.filter(d=>d.action==='declined'&&d.reason!=='finish'&&d.intended>1).sort((a,b)=>b.rank-a.rank)[0]
  if(longest)cases.push({label:'Rest',time:longest.start,lens:'Lines',description:'The guide can continue across a quiet interval. It does not award a rhythm grade in Flow.'})
  if(link)cases.push({label:'Return',time:link.start,lens:'Form',description:'Compare the earlier passage at '+at(link.prior)+' with this return.'})
  else if(shift)cases.push({label:'Handover',time:shift.time,lens:'Parts',description:'Estimated change of focus from '+shift.from+' to '+shift.to+'.'})
  if(mark)cases.push({label:lift?'Liftoff':'Crest',time:mark.intended,lens:'Choices',description:why[mark.reason]+'. Crest at '+at(mark.planned)+', reference board at '+at(mark.passed)+'.'})
  if(less)cases.push({label:'Skipped',time:less.intended,lens:'Choices',description:'The detector heard an event. The course left it out. '+why[less.reason]+'.'})
  return cases
}
