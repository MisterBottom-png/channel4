/** Training illustration only. Actor tags are for attribution after
 * selecting the actual local reference pair and the detector changes. */
import {packet} from '../../cache.mjs'
import {sourceBank,design} from '../../scenes.mjs'
import {paired} from '../../paired.ts'
import {sites} from '../../rival.ts'
import {pad} from '../../matched.ts'
import {match,patch,references} from './atoms.ts'

const [lab,base]=process.argv.slice(2)
const stock=sourceBank(lab,'train')
const {value:q}=packet(base,stock,design('train',30)).next()
const s=q.a.signal
const edits=paired(s)
const refs=references(s)
const code=t=>q.actors.filter(a=>Math.abs(a.time-t/200)<.077)
    .map(a=>[a.kind,Math.round((a.time-t/200)*48000),Math.round(100*a.level)])
const nearby=t=>Array.from(s.frames).flatMap((f,i)=>Math.abs(f-t)>5?[]:
    [[f,...s.scores.slice(i*3,i*3+3).map(p=>Math.round(p*100))]])
const stats=r=>[r.at-pad,...[r.corr,r.gain,r.early,r.late,r.held].map(x=>Math.round(x*1000))]
console.log('all candidates',sites(s).banks)
for(const [k,list] of sites(s).banks.entries()){
    if(refs[k])console.log('chosen',k,refs[k].t,refs[k].u,stats(refs[k].q))
    for(const t of list)console.log('donor',k,t,JSON.stringify(code(t)),JSON.stringify(nearby(t)))
}
for(const {k,i} of edits){
    const t=s.frames[i]
    console.log('edit',k,t,JSON.stringify(code(t)),JSON.stringify(nearby(t)))
    if(k!==1)continue
    for(const r of refs)if(r)console.log(' ref',r.k,stats(match(r.x,patch(s,t))))
}
console.log('other bass',q.actors.filter(x=>x.kind===5).map(x=>Math.round(200*x.time)))
