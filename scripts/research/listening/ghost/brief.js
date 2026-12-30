'use strict'
const el=s=>document.getElementById(s)
const data=JSON.parse(el('data').textContent)
const pct=x=>x==null?'—':(100*x).toFixed(2)+'%'
const sum=a=>a.reduce((s,n)=>s+n,0)
const signed=x=>x>0?'+'+x:String(x)
const fixed=(x,n=2)=>Number.isFinite(x)?x.toFixed(n):'—'
const engines={reference:'Frozen reference',preview:'Earlier preview',next:'Candidate',old:'Original game'}
const color={old:'#a9b5ca',reference:'#c09cff',preview:'#ffc17e',next:'#7af3ee'}
const panelNames={...data.names,calibrate:'Calibration trials','noise-validation':'Pitched negatives','first-validation':'Original development','broad-validation':'Harder development','strings-dev':'Strings, development','contrast-dev':'Contrast pairs',hidden:'Historical blind kits',diagnostic:'540-case diagnostic','first-reserve':'Original reserve','broad-reserve':'Harder reserve','noise-reserve':'Pitched reserve','stress-fresh':'Fresh blind kits','strings-fresh':'Fresh strings','wire-blind':'Sympathetic resonance','stress-replica':'Repeat, quiet notes','density-replica':'Repeat, dense'}
const code={net:'P',quartet:'Q',schubert:'PS'}
const ordered=['reference','preview','next','old']
function add(s,text,style=''){
 const e=document.createElement(s)
 e.textContent=text
 if(style)e.className=style
 return e
}
function table(id,headers,rows,highlight=null){
 const host=el(id)
 host.replaceChildren()
 const tr=host.createTHead().insertRow()
 for(const name of headers){
    const t=add('th',name)
    t.scope='col'
    tr.append(t)
 }
 const tbody=host.createTBody()
 for(const row of rows){
    const a=tbody.insertRow()
    if(row[0]===highlight)a.className='featured'
    for(const v of row){
       const cell=a.insertCell()
       cell.textContent=Array.isArray(v)?v[0]:v
       if(Array.isArray(v))cell.className=v[1]
    }
 }
}
function select(id,options){
 for(const [k,v] of Object.entries(options))el(id).add(new Option(v,k))
}
function on(ids,fn){
 for(const id of ids)el(id).addEventListener('change',fn)
 fn()
}
const quiet=data.sections['stress-dev']
const summary=quiet.next
el('lead').textContent='The 8,568-byte detector found '+summary.found+' of '+summary.weak+' quiet snares, up from '+quiet.reference.found+'. False calls fell in both halves of this test. Snare recall fell on the historical blind kits.'
el('decision').textContent=data.test.passed?'Passed the numerical safeguards':'Working detector retained · Candidate rejected'
const marks=el('marks')
marks.setAttribute('aria-label',summary.found+' matched quiet snares and '+(summary.weak-summary.found)+' missed quiet snares')
const head=add('div','','dotrow')
head.append(add('span','Quiet notes found'),add('b',pct(summary.weakRecall)))
const beads=add('div','','dots')
for(let i=0;i<summary.weak;i++)beads.append(add('i','',i<summary.found?'on':''))
marks.append(head,beads,add('p','One dot per labelled quiet note, grouped by outcome.','note'))
select('panel',Object.fromEntries(Object.keys(panelNames).filter(k=>data.sections[k]).map(k=>[k,panelNames[k]])))
on(['panel','metric','timing'],()=>{
 const k=el('panel').value,ix=el('metric').value
 const a=(el('timing').value==='strict'?data.strict:data.sections)[k]
 const rows=[]
 for(const m of ordered){
    const t=a[m]
    if(!t)continue
    const u=ix==='all'?t:t.classes[Number(ix)]
    const n=ix==='all'?t.empty:t.emptyByClass[ix]
    const b=ix==='all'?t.active:t.activeByClass[ix]
    const per=sec=>sec>1e-5
    rows.push([engines[m],u.hits+' / '+u.reference,pct(u.precision),pct(u.recall),pct(u.f1),
       per(t.negativeSeconds)?n:'—',per(t.seconds-t.negativeSeconds)?b:'—',
       per(t.negativeSeconds)?fixed(n*60/t.negativeSeconds):'—',
       per(t.seconds-t.negativeSeconds)?fixed(b*60/(t.seconds-t.negativeSeconds)):'—'])
 }
 table('scores',['Detector','Hits','Precision','Recall','F1','FP drumless','FP with drums','Drumless/min','With drums/min'],rows,engines.next)
 const t=a.next
 const showRates=([hits,ref])=>ref?hits+' / '+ref+' ('+pct(hits/ref)+')':'—'
 const triple=k==='hidden'||k==='select'||k==='calibrate'
 const detail=[]
 for(const m of ordered){
   const b=a[m]
   if(!b)continue
   const c=b.simultaneous,u=b.triple
   const hits=[0,1,2].map(j=>showRates(triple&&u?[u.hits[j],u.truth[j]]:[c.found[j],c.all[j]]))
   detail.push([engines[m],...hits,pct(b.macro)])
 }
 el('simultaneous').parentElement.hidden=!t.reference
 table('simultaneous',['Detector','Kick recall','Snare recall','Cymbal recall','Mean class F1'],detail,engines.next)
 el('overlap').textContent=!t.reference?'':(triple&&t.triple?'Recall for three-way trials only.':'Recall for contacts with a different drum class within 50 ms.')+' Mean class F1 covers the whole panel.'
 const what=t.trials+' trials · '+t.negative+' without drums · '+fixed(t.seconds/60,1)+' minutes.'
 el('caption').textContent=what+' FP means false calls. Each per-minute rate uses only the corresponding type of trial.'
 const show=t=>t.found+' / '+t.weak+' ('+pct(t.weakRecall)+')'
 el('roll').textContent=t.weak?'Weak snare subset  ·  '+show(a.reference)+' → '+show(t):''
})
select('curvepanel',data.names)
on(['curvepanel','instrument'],()=>{
 const k=el('curvepanel').value,j=Number(el('instrument').value)
 const outer=el('plot')
 const legend=el('legend')
 legend.replaceChildren()
 const X=n=>50+420*n,Y=n=>300-280*n
 let svg='<svg viewBox="0 0 492 348" role="img" aria-label="Precision by recall on development data">'
 svg+='<rect x="50" y="20" width="420" height="280" rx="4" fill="#141e36"/>'
 for(let i=0;i<=100;i+=20){
   const x=X(i/100),y=Y(i/100)
   svg+='<path stroke="#35405c" fill="none" d="M'+x+' 20V300 M50 '+y+'H470"/>'
   svg+='<g font-size="12" fill="#b3c2de"><text x="42" y="'+(y+4)+'" text-anchor="end">'+i+'</text><text x="'+x+'" y="318" text-anchor="middle">'+i+'</text></g>'
 }
 svg+='<g fill="#e7edfc" font-size="13"><text x="260" y="343" text-anchor="middle">Recall (%)</text><text x="-160" y="12" transform="rotate(-90)" text-anchor="middle">Precision (%)</text></g>'
 let points=''
 for(const m of ['old','reference','preview','next']){
    const v=data.curves[m]
    const source=v.panels[k][j]
    const map=([y,n,t])=>n&&y?[X(t/y),Y(t/n)]:null
    const line=source.slice(0,-1).map(map).filter(Boolean)
    const stroke=color[m]
    if(line.length)svg+='<path stroke="'+stroke+'" fill="none" stroke-width="'+(m==='next'?3:1.75)+'" d="'+line.map(([x,y],i)=>(i?'L':'M')+x.toFixed(2)+' '+y.toFixed(2)).join(' ')+'"/>'
    const focus=map(source.at(-1))
    if(focus)points+='<circle cx="'+focus[0]+'" cy="'+focus[1]+'" r="5" fill="'+stroke+'" stroke="#10162a" stroke-width="1.5"/>'
    const [y,n,t]=source.at(-1)
    const card=add('div','','entry')
    card.style.setProperty('--grade',stroke)
    card.append(add('b',''),add('strong',engines[m]),add('small',pct(n?t/n:null)+' precise · '+pct(y?t/y:null)+' found'))
    legend.append(card)
 }
 outer.innerHTML=svg+points+'</svg>'
})
table('loss',['Backbone weights','Matched','No candidate','Score < 0.1','Below cutoff¹','Suppressed'],
 [['f32','32-bit'],['i8','8-bit'],['int4','4-bit candidate']].map(([k,name])=>{
    const v=data.stages[k]
    return [name,v.match,v.none,v.low,v.below,v.suppressed]
 }),'4-bit candidate')
el('loss').parentElement.after(add('p','¹ Includes only scores from 0.1 up to the cutoff.','note'))
const wires=data.sets['wire-blind']
table('wire',['Blind interventions','Real soft','Scaled loud','Missing-strike FP','Clean real soft','Clean scaled'],['reference','next','old'].map(k=>{
   const t=wires[k].wire[0].all
   return [engines[k],t.soft+' / '+t.direct,t.scaled,t.wrong,t.softClean,t.scaledClean]
}),engines.next)
on(['group','comparison','worse'],()=>{
 const g=el('group').value,k=el('comparison').value,w=el('worse').checked
 const all=data.veto.filter(([mode])=>g==='all'||mode===g)
 const rows=all.map(([m,i,v,sec])=>{
    const d=sum(v.next)-sum(v[k])
    return [code[m]+String(i+1).padStart(2,'0'),fixed(sec/60),v[k].join(' / '),v.next.join(' / '),sum(v[k]),sum(v.next),[signed(d),d>0?'bad':d<0?'good':'']]
 })
 const bad=rows.filter(t=>t[6][1]==='bad')
 const visible=w?bad:rows
 el('count').textContent=sum(rows.map(t=>t[4]))+' → '+sum(rows.map(t=>t[5]))+' false calls. '+bad.length+' of '+all.length+' recordings got worse. Showing '+visible.length+'.'
 table('recordings',['ID','Minutes','Control K/S/C','Candidate K/S/C','Control','Candidate','Change'],visible)
})
const names={net:'Piano',quartet:'Quartets',all:'Overall',weak:'Quiet notes',complete:'Serialized bytes',withDrums:'Extra with drums',empty:'Extra without drums'}
Object.assign(names,{'kit-snare-precision':'Kit snare precision','kit-snare-recall':'Kit snare recall','dense-F':'Dense F1','dense-extra':'Dense errors','dense-drumless':'Dense drumless','overlap':'Overlap F1','quiet':'Quiet recall','active':'Extra with drums','mixture F':'Mixture F1'})
const rows=data.test.rows
const lost=rows.filter(r=>!r.pass)
el('reason').textContent=lost.length+' of '+rows.length+' safeguards failed. The fit, thresholds and matching rules were frozen before the transfer tests. The 25% stretch goal was '+(data.test.stretch?'met.':'not met.')
const measurement=(v,limit)=>limit<1?pct(v):v.toLocaleString('en-US')
table('gates',['Test','Measure','Result','Requirement','Status'],[...rows].sort((a,b)=>a.pass-b.pass).map(r=>[r.test,r.measure==='all'&&r.test!=='veto'?'Overall F1':names[r.measure]||r.measure.replaceAll('-',' '),measurement(r.actual,r.limit),
 (r.op==='>='?'≥':r.op==='<='?'≤':r.op)+' '+measurement(r.limit,r.limit),[r.pass?'Passed':'Failed',r.pass?'good':'bad']]))
if(data.prices){
 el('speed').append(add('h3','Offline browser cost'))
 for(const line of data.prices)el('speed').append(add('p',line,'note'))
}
const d=data.model
el('source').textContent='Candidate · '+d.bytes.toLocaleString('en-US')+' bytes as JSON, '+d.binary.toLocaleString('en-US')+' bytes binary · SHA-256 '+d.sha
