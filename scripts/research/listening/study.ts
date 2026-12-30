/** Included only in the private A/B build. The release has no experiment,
 * survey, participant token, analytics or copy of the old analysis. */
import {makeTrack as former} from '@control/sound.ts'
import {makeTrack,type Clip,type Sound,type Track} from '@subject/sound.ts'
import {showDialog,byId,button,hideDialog} from '@subject/interface.ts'
import type {RideReview} from '@subject/ride-log.ts'
import {assignments,sequence,density,match,gain,observeTrial,questions,type Attempt,type Label} from './study-metrics.ts'
import './study.css'

type Run=(track:Track)=>void
const range=(t:number)=>t<60?Math.round(t)+'s':Math.floor(t/60)+'m '+Math.floor(t%60)+'s'
const number=(n:number)=>n.toLocaleString('en-US')
function panel(title:string,html:string,actions:[string,string,()=>void][]){
 const buttons=actions.map(([key,label],i)=>'<button type="button" class="'+(i||/^\d+$/.test(key)?'secondary':'primary')+
   '" id="pair-'+key+'">'+label+'</button>').join('')
 showDialog('study',title,'<div class="study">'+html+'</div><div class="action-row">'+buttons+'</div>',false)
 for(const [key,,fn] of actions)button('pair-'+key).onclick=fn
 button('pair-'+actions[0][0]).focus({preventScroll:true})
}
const instructions='<p>Hold to dive. Let go near the bottom of the wave. Use Shift or the lightning button to boost.</p>'
function save(data:unknown){
 const url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}))
 const a=document.createElement('a')
 a.href=url
 a.download='sundrift-local-comparison.json'
 a.click()
 setTimeout(()=>URL.revokeObjectURL(url),2000)
}
const choices=['A','B','Tie','Unsure']
export class Study{
 private order=assignments(.5)
 private pair?:{candidate:Track;control:Track}
 private rows:Attempt[]=[]
 private practice=2
 private cutoff=0
 private practices=0
 private pauses=0
 private restarts=0
 private muted=false
 private round=false
 private device?:{rider:number;reduced:boolean;volume:number;effects:number;sync:number}
 private start?:Run
 private quit?:()=>void
 private prefs:Record<string,string>={}
 private get letter():Label{return this.practice?this.practice===2?'B':'A':sequence[this.rows.length]}
 get end(){return this.practice?Math.min(12,this.cutoff):this.cutoff}
 get busy(){return !!this.pair}
 reset(){
   this.pair=undefined
   this.rows=[]
   this.prefs={}
   this.practice=2
   this.practices=0
   this.round=false
   this.start=this.quit=undefined
   this.device=undefined
 }
 async prepare(clip:Clip,signal:AbortSignal,progress:(t:string,q:number)=>void){
   this.reset()
   const bit=crypto.getRandomValues(new Uint8Array(1))[0]
   this.order=assignments(bit/256)
   const status='Preparing both rides…'
   progress(status,.17)
   const control=await former(clip,signal)
   signal.throwIfAborted()
   progress(status,.54)
   const candidate=await makeTrack(clip,signal,(_:string,q=0)=>progress(status,.54+.44*q))
   signal.throwIfAborted()
   if(control.audio!==candidate.audio||Math.abs(control.chart.duration-candidate.chart.duration)>.003||
       !control.chart.plan?.checked||!candidate.chart.plan?.checked||
       control.chart.tracking.neural!==candidate.chart.tracking.neural)
     throw Error('Incompatible comparison')
   this.pair={control,candidate}
   this.cutoff=Math.min(60,candidate.chart.duration)
   return this.pair[this.order.A]
 }
 welcome(go:Run,quit:()=>void,sound:Sound,rider:number,reduced:boolean){
   if(!this.pair)return
   this.start=go
   this.quit=quit
   this.device={rider,reduced,volume:sound.levels.music,effects:sound.levels.effects,sync:sound.syncMs}
   const duration=this.pair.candidate.chart.duration
   const menu=()=>{
     const [a,b]=this.offers()
     const options=Array.from(new Set([30,60,duration].filter(t=>t<=duration)))
     const timeline=options.map(t=>'<button type="button" class="window" data-span="'+t+'" aria-pressed="'+(t===this.cutoff)+'">'+
       (t===duration?'Full song':range(t))+'</button>').join('')
     panel('Listen for the difference',
       '<p>Try both courses, then play each twice. A and B are assigned at random. Find out which is which at the end.</p>'+
       (options.length>1?'<div class="range" role="group" aria-label="Length of each ride">'+timeline+'</div>':
         '<p class="study-label">Full song · '+range(duration)+' per ride</p>')+
       '<p class="fine">Both start at the beginning. '+(match(a,b)?'Similar numbers of actions.':
         'The action counts differ. You can try a different length or song.')+
       ' Scores stay out of your records. Answers stay on this device.</p>'+instructions,[
       ['practice','Practice',()=>this.ready()],['skip','Skip practice',()=>{this.practice=0;this.ready()}],['quit','Back',quit]])
     byId('content').querySelectorAll<HTMLButtonElement>('.window').forEach(b=>b.onclick=()=>{
       this.cutoff=Number(b.dataset.span)
       menu()
       byId('content').querySelector<HTMLButtonElement>('.window[aria-pressed=true]')?.focus()
     })
   }
   menu()
 }
 private offers(){
   return (['A','B'] as const).map(key=>density(this.pair![this.order[key]].chart,this.cutoff))
 }
 private ready(){
   const letter=this.letter
   const subtitle=this.practice?'Practice · '+(3-this.practice)+' of 2':'Ride '+(1+this.rows.length)+' of 4'
   panel('Course '+letter,'<p class="study-label">'+subtitle+' &nbsp;·&nbsp; '+range(this.end)+'</p>'+
     (this.practice?instructions:'<p>Listen for changes, quieter parts and returning patterns. Try for a better score each time.</p>'),[
      ['start','Ride '+letter,()=>{
         this.restarts=this.pauses=0
         this.muted=false
         this.round=true
         hideDialog()
         this.start!(this.pair![this.order[letter]])
      }],['exit','End test',()=>this.exit()]])
 }
 restart(){if(this.round)this.restarts++}
 pause(){if(this.round)this.pauses++}
 mute(value:boolean){if(this.round&&value)this.muted=true}
 endRide(review:RideReview){
   if(!this.pair||!this.round)return
   this.round=false
   if(this.practice){
     this.practices++
     this.practice--
     this.ready()
     return
   }
   const attempt={...observeTrial(review,this.cutoff),letter:this.letter,muted:this.muted,
     restarts:this.restarts,pauses:this.pauses,unfair:null as number|null}
   this.rows.push(attempt)
   const last=this.rows.length===4
   panel('Course '+attempt.letter+' complete',
    '<p class="study-label">'+number(attempt.score)+' points</p><p>How many penalties felt unfair? Leave blank if you’re unsure.</p>'+
    '<input aria-label="Penalties that felt unfair" id="pair-doubt" type="number" step="1" min="0" max="9999" inputmode="numeric" placeholder="Unsure">',[
      ['next',last?'Compare':'Continue',()=>{
         const field=byId<HTMLInputElement>('pair-doubt')
         if(!field.reportValidity())return
         attempt.unfair=field.value===''?null:Number(field.value)
         if(last)this.question(0)
         else this.ready()
      }],['exit','End test',()=>this.exit()]])
 }
 private question(i:number){
   const [key,title]=questions[i]
   panel('Compare your rides','<p class="study-label">'+(i+1)+' of '+questions.length+'</p><p>'+title+'</p>'+
     '<p class="fine">Choose Unsure if the song had no such moment.</p>',choices.map((item,k)=>
       [String(k),item.length===1?'Course '+item:item,()=>{
         this.prefs[key]=item
         if(i+1<questions.length)this.question(i+1)
         else this.summary()
       }]))
   // No preselected answer. Enter from the preceding panel never votes.
   byId('dialog').focus({preventScroll:true})
 }
 private summary(){
   const [a,b]=this.offers()
   const A=gain(this.rows,'A'),B=gain(this.rows,'B')
   const text=(key:Label,q:typeof A)=>{
     const identity=this.order[key]==='control'?'3.3':'New version'
     const timing=q.before===null||q.after===null?'Too few releases to compare.':
       'Typical release error '+q.before+' → '+q.after+' ms.'
     return '<section><h3>'+key+' · '+identity+'</h3><p>'+number(q.first)+' → '+number(q.replay)+' points</p>'+
        '<p class="fine">'+timing+' Missed gold crests '+q.missedMarks.join(' → ')+'.</p></section>'
   }
   const data={version:1,blinded:true,assignment:this.order,range:[0,this.cutoff],practice:this.practices,order:sequence,
      profile:this.pair!.candidate.chart.tracking.neural?'hybrid':'acoustic',
      matched:match(a,b),opportunities:{A:a,B:b},setup:this.device,trials:this.rows,feedback:this.prefs,gain:{A,B}}
   panel('Your replay',text('A',A)+text('B',B)+
     '<p class="fine">Compare each score to its own first attempt. '+(!data.matched?'Action counts differed. ':'')+
     'Saving is optional. The report includes answers, scores and timing errors. It contains no recording or file name.</p>',[
       ['save','Save results',()=>save(data)],['done','Done',()=>this.exit()]])
 }
 exit(){
   const quit=this.quit
   this.reset()
   quit?.()
 }
}
