/** Read just the fields needed to compare a player's export with the
 * reference. No file writes, audio decoding, persistent storage or requests. */
const reviewView=(()=>{
  let run,groups,rows,geometry,pos=0,request=0,ledgerKey='',local=false
  const picker=$('ridePick'),g=$('runGraph'),warning=$('rideWarning')
  const between=(x,a,b)=>Number.isFinite(x)&&x>=a&&x<=b
  const bound=(x,a,b)=>Math.max(a,Math.min(x,b))
  const numeric=(a,b)=>a-b
  const median=v=>{if(!v.length)return null
    const a=v.slice().sort(numeric),j=a.length>>1
    return (a[j]+a[a.length-1-j])/2}
  const dt=x=>Math.abs(x)<.01?'On time':num(Math.abs(x),Math.abs(x)<10?2:0)+' ms '+(x<0?'early':'late')
  const ratioText=v=>v<0?num(-100*v,0)+'% before crest':num(100*v,0)+'% downhill'
  const titleOf=x=>x.slice(0,1).toUpperCase()+x.slice(1)
  const reject=msg=>{throw new Error(msg)}
  const invalid=()=>reject('This file is missing ride measurements. Open an unedited Sundrift JSON export.')
  const point=x=>x.time
  const start=x=>x.start
  function parse(obj){
    if(([2,4,5].includes(obj?.version))&&!obj.player)reject('That is a song map without a player. Finish the song and export from Review your ride to compare your inputs.')
    if(![3,4,5].includes(obj?.version)||typeof obj.title!=='string'||!obj.analysis||!obj.player)reject('Choose a ride JSON from the results screen. This viewer does not need your music file.')
    const {analysis:a,player:r}=obj,d=a.duration,p=a.plan
    if(!between(d,.1,86400)||!p||!p.reference)invalid()
    function list(items,max,when,check){
      if(!Array.isArray(items)||items.length>max)invalid()
      let last=-Infinity
      for(const row of items){
        if(row===null)invalid()
        const t=when(row)
        if(!between(t,-180,d+180)||t<last||check&&!check(row))invalid()
        last=t
      }
      return items
    }
    const waves=list(p.peaks,65000,start,x=>between(x.bottom,-200,200)&&between(x.height,x.bottom,200)&&between(x.end,x.start+.002,d+181)&&
      between(x.split??.5,.01,.99)&&between(x.downCurve??0,-1,1)&&between(x.upCurve??0,-1,1))
    const peaks=waves.filter(x=>x.start>=0&&x.start<d)
    if(!peaks.length||peaks[0].start!==0)invalid()
    const sections=list(a.sections,65000,start),phrases=list(a.phrases,130000,start)
    const timing=list(a.timing??[],250000,start,x=>['beat','free','transition'].includes(x.mode)&&between(x.end,x.start,d+.01))
    const attacks=list(a.attacks??[],450000,point,x=>between(x.strength,0,1))
    const gridAt=t=>{
      let lo=0,hi=timing.length
      while(hi-lo>1){let i=(lo+hi)>>1;if(timing[i].start<=t)lo=i;else hi=i}
      return !timing.length||timing[lo].mode==='beat'
    }
    const beats=list(a.beats,950000,x=>x).filter(gridAt),bars=list(a.downbeats,250000,x=>x).filter(gridAt)
    const notes=attacks.filter(a=>!gridAt(a.time))
    const check=log=>{
      const holds=list(log.holds,450000,start,x=>between(x.start,0,d+.1)&&between(x.end,x.start-.001,d+.1))
      const contacts=list(log.contacts,130000,point,x=>between(x.phase,-1.01,1.01)&&['perfect','smooth','miss'].includes(x.kind))
      const passes=list(log.passes,65000,point,x=>between(x.expected,0,d+.01)&&between(x.height,0,5000)&&typeof x.airborne==='boolean')
      // v3/v4 predate the moving-bottom trace. Leave its value
      // unavailable. Estimating it from the nearest crest is invalid.
      const releases=obj.version<5?[]:list(log.releases??[],450000,x=>x.input,x=>
        between(x.input,0,d+.1)&&between(x.time,x.input,x.input+.011)&&
        (x.valley===null?x.offset===null:between(x.valley,0,d+.1)&&between(x.offset,-d,d)&&
          Math.abs(x.input-x.valley-x.offset)<.00001)&&
        (x.beat===null?x.beatOffset===null:between(x.beat,0,d+.1)&&between(x.beatOffset,-d,d)&&
          Math.abs(x.time-x.beat-x.beatOffset)<.00001)&&
        between(x.scoreOffset,-d-1,d+1)&&between(x.timingPoints,0,1e8)&&
        ['pending','replaced','miss','unused','smooth','perfect','lift'].includes(x.result))
      const clean=contacts.filter(x=>x.kind!=='miss').length
      return {holds,contacts,passes,clean,releases,rate:holds.length*60/d,hold:holds.reduce((n,h)=>n+h.end-h.start,0),perfect:contacts.filter(x=>x.kind==='perfect').length}
    }
    const player=check(r),guide=check(p.reference)
    const grades=['perfect','great','good','offbeat','flow','repeat','charging']
    const boosts=list(r.boosts,450000,point,x=>typeof x.accepted==='boolean'&&
      (!Object.hasOwn(x,'grade')||grades.includes(x.grade))&&
      (between(x.beat,-10,d+30)&&between(x.offset,-d-30,d+30)||
        ['flow','repeat','charging'].includes(x.grade)&&x.beat===null&&x.offset===null))
    const lifts=sections.filter(x=>x.launch&&x.start>=0&&x.start<d)
    const flights=r.flights===undefined?null:list(r.flights,65000,x=>x.peak,x=>
      ['passed','aloft','perfect','smooth','miss'].includes(x.result)&&
      (x.result==='passed'?x.takeoffAt===null&&x.offset===null:
        between(x.takeoffAt,x.peak-.01,x.peak+.26)&&between(x.offset,-.26,.26))&&
      ['takeoff','airtime','landing'].every(k=>Number.isSafeInteger(x[k])&&between(x[k],0,1e8)))
    // The optional route augments the existing format. A prior export
    // needs neither landmarks nor a generated world to remain usable.
    const cues=obj.world?.route?.landmarks
    const reveals=Array.isArray(cues)?cues.filter(q=>between(q?.time,0,d)&&between(q.drive,0,1)).length:null
    return {duration:d,gridAt,timing,notes,reveals,title:obj.title.slice(0,130)||'Local song',beats,bars,phrases,lifts,peaks,waves,player,guide,boosts,flights}
  }
  function near(list,t,at=point){
    if(!list.length)return
    let a=0,b=list.length
    while(a<b){
      const m=(a+b)>>1
      if(at(list[m])<t)a=m+1
      else b=m
    }
    if(!a)return list[0]
    if(a===list.length)return list.at(-1)
    return at(list[a])-t<t-at(list[a-1])?list[a]:list[a-1]
  }
  const clockShort=t=>clock(t).slice(0,-1)
  function prepare(){
    const {player:a,guide:b,boosts,lifts,peaks,duration:d}=run
    $('rideName').textContent=run.title
    $('origin').textContent=local?'Local ride · in memory':'Scripted example · try the controls'
    $('sampleRide').hidden=!local
    $('runInfo').textContent=clockShort(d)+' · '+peaks.length+' crests · '+
      (run.flights?run.flights.filter(x=>x.takeoffAt!==null).length+' / '+run.flights.length+' liftoffs':lifts.length+' launches')+
      ' · '+a.holds.length+' dive presses'+(run.reveals===null?'':' · '+run.reveals+' staged arrivals')
    const boostMs=boosts.filter(x=>x.offset!==null&&x.grade!=='charging'&&x.grade!=='repeat').map(x=>Math.abs(1000*x.offset))
    const good=boosts.filter(x=>x.accepted).length
    stats('runStats',[
      ['Dives / min',num(a.rate),'Reference '+num(b.rate)],
      ['Clean landings',pair(a.clean,a.contacts.length),a.perfect+' perfect'],
      ['Hold time',pct(a.hold/d,0),'Reference '+pct(b.hold/d,0)],
      ['Boosts fired',boosts.length?pair(good,boosts.length):'0',boostMs.length?num(median(boostMs),0)+' ms median beat error':boosts.length?'No graded taps':'No attempts']])
    const contact=x=>({at:x.time,kind:titleOf(x.kind),main:ratioText(x.phase),other:(()=>{
      const v=near(b.contacts,x.time)
      return v&&Math.abs(v.time-x.time)<1.1?ratioText(v.phase):'—'
    })()})
    const passed=x=>{
      const ref=near(b.passes,x.expected,z=>z.expected)
      return {at:x.time,kind:x.airborne?'In the air':'On water',main:dt(1000*(x.time-x.expected)),
        other:ref&&Math.abs(ref.expected-x.expected)<.01?dt(1000*(ref.time-ref.expected)):'—'}
    }
    const dive=x=>{
      const ref=near(b.holds,x.start,start)
      const matched=ref&&Math.abs(x.start-ref.start)<1.1
      return {at:x.start,kind:'Dive',main:num(x.end-x.start,2)+' s',other:matched?dt(1000*(x.start-ref.start)):'No match'}
    }
    const lift=x=>{
      const v=near(a.passes,x.start,z=>z.expected),next=a.contacts.find(z=>z.time>x.start+.2)
      return {at:x.start,kind:'Launch',main:v&&Math.abs(v.expected-x.start)<.35?dt(1000*(v.time-v.expected)):'—',
        other:next&&next.time<x.start+10?titleOf(next.kind):'—'}
    }
    const definitions=[
      ['landing','Landings','Down the face','Reference',a.contacts.map(contact)],
      ['miss','Misses','Down the face','Reference',a.contacts.filter(x=>x.kind==='miss').map(contact)],
      ['boost','Boost attempts','Beat timing','Nearest beat',boosts.map(x=>({at:x.time,kind:x.grade?titleOf(x.grade):x.accepted?'Fired':'Unused',main:x.offset===null?'No grade':dt(1000*x.offset),other:x.beat===null?'—':clock(x.beat)}))],
      run.flights?['lift','Gold crests','Release timing','Lift points',run.flights.map(x=>({
        at:x.peak,kind:titleOf(x.result),main:x.offset===null?'—':dt(1000*x.offset),
        other:num(x.takeoff+x.airtime+x.landing,0)
      }))]:['lift','Launches','Crest timing','Next landing',lifts.map(lift)],
      ['dive','Dive presses','Held for','Vs. reference',a.holds.map(dive)],
      ['valley','Valley releases','Moving valley','Judge timing',a.releases.map(x=>({
        at:x.input,kind:titleOf(x.result),main:x.offset===null?'No crossing':dt(1000*x.offset),
        other:dt(1000*x.scoreOffset)+' · '+num(x.timingPoints,0)+' pts'
      }))],
      ['rhythm','Release rhythm','Beat offset','Trusted beat',a.releases.map(x=>({
        at:x.input,kind:'Release',main:x.beatOffset===null?'No grade':dt(1000*x.beatOffset),
        other:x.beat===null?'—':clock(x.beat)
      }))],
      ['cross','Crossings','Crest timing','Reference',a.passes.map(passed)],
      ['wave','Scheduled crests','Wave length','Nearest beat',peaks.map(x=>{
        const beat=run.gridAt(x.start)?near(run.beats,x.start,z=>z):undefined
        return {at:x.start,kind:'Crest',main:num(x.end-x.start,2)+' s',other:beat===undefined?'—':dt(1000*(x.start-beat))}
      })]
    ]
    groups=Object.fromEntries(definitions.filter(x=>x[4].length).map(([k,name,main,other,events])=>[k,{name,main,other,events}]))
    options('observe',Object.entries(groups).map(([k,v])=>[k,v.name+' ('+v.events.length+')']))
    $('observe').value=groups.landing?'landing':Object.keys(groups)[0]
    $('extent').value='16'
    follow()
    if(groups.landing&&lifts.length){
      const after=rows.events.findIndex(x=>x.at>lifts[0].start)
      if(after>=0)focus(after)
    }
  }
  function follow(){
    rows=groups[$('observe').value]
    picker.max=String(rows.events.length-1)
    picker.disabled=rows.events.length===1
    $('ledgerTitle').textContent=rows.name
    ledgerKey=''
    focus(0)
  }
  function log(){
    const first=Math.floor(pos/75)*75,last=Math.min(rows.events.length,first+75)
    const key=$('observe').value+'-'+first
    const root=$('logbook')
    if(key!==ledgerKey){
      ledgerKey=key
      table('logbook',['Choose time','Event',rows.main,rows.other],rows.events.slice(first,last).map(x=>[clock(x.at),x.kind,x.main,x.other]))
      $('ledgerNote').textContent=(first+1)+'–'+last+' of '+rows.events.length
      root.scrollTop=0
      root.querySelectorAll('tbody td:first-child').forEach((el,i)=>{
        const b=document.createElement('button')
        b.type='button';b.textContent=el.textContent
        b.onclick=()=>{focus(i+first);$('runPanel').scrollIntoView({block:'center'})}
        el.replaceChildren(b)
      })
    }
    const active=root.querySelector('tbody tr:nth-child('+(1+pos-first)+')')
    root.querySelector('.active')?.classList.remove('active')
    active?.classList.add('active')
    if(active){
      const top=active.getBoundingClientRect().top-root.getBoundingClientRect().top
      if(top<37||top+active.offsetHeight>root.clientHeight)root.scrollTop+=top-root.clientHeight*.46
    }
  }
  function focus(i){
    pos=bound(i,0,rows.events.length-1)
    picker.value=String(pos)
    $('prevEvent').disabled=pos===0
    $('nextEvent').disabled=pos===rows.events.length-1
    const row=rows.events[pos]
    const descriptions=[['Event '+(pos+1)+' of '+rows.events.length,row.kind],['Song time',clock(row.at)],[rows.main,row.main,'t'],[rows.other,row.other,'o']]
    $('runFocus').innerHTML=descriptions.map(([k,v,c])=>'<div><span>'+escape(k)+'</span><b class="'+(c||'')+'">'+escape(v)+'</b></div>').join('')
    log()
    draw()
  }
  function draw(){
    if(!run||!rows||scope!=='personal'||!g.clientWidth)return
    const w=g.clientWidth,h=g.clientHeight,scale=Math.min(3,devicePixelRatio||1)
    g.width=Math.round(w*scale);g.height=Math.round(h*scale)
    const ctx=g.getContext('2d')
    ctx.scale(scale,scale)
    const small=w<590,font=small?10:12,margin=small?64:92,width=w-margin-(small?7:13)
    const span=Math.min(run.duration,Number($('extent').value)||run.duration)
    const entry=rows.events[pos]
    const t0=bound(entry.at-span/2,0,run.duration-span),t1=t0+span
    const X=t=>margin+(t-t0)*width/span
    geometry={margin,width,t0,span}
    ctx.fillStyle='#0a1632'
    ctx.fillRect(0,0,w,h)
    const line=(x,y,j,k,c,n=1)=>{
      ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(j,k);ctx.strokeStyle=c;ctx.lineWidth=n;ctx.stroke()
    }
    const text=(x,y,s,color='#bacdec',style='left')=>{
      ctx.font='500 '+font+'px Outfit, sans-serif';ctx.textAlign=style
      ctx.fillStyle=color;ctx.textBaseline='middle';ctx.fillText(s,x,y)
    }
    const disc=(x,y,c,r=3.5)=>{
      ctx.fillStyle=c;ctx.beginPath();ctx.arc(x,y,r,0,2*Math.PI);ctx.fill()
      ctx.strokeStyle='#07122c';ctx.lineWidth=1.2;ctx.stroke()
    }
    const inView=t=>t>=t0&&t<=t1
    const tick=[.5,1,2,4,5,10,15,20,30,60,120,240,480,1200,2400,4800,9600].find(sec=>sec*width/span>(small?36:55))||14400
    for(let i=Math.ceil(t0/tick);i*tick<=t1;i++){
      const x=X(i*tick)
      if(x>margin+10&&x<margin+width-13)text(x,14,clock(i*tick).slice(0,tick<1?-2:-4),'#aec2e9','center')
    }
    const gold='#ffcb74',mint='#5ff1df',coral='#ffa584'
    const lanes=[['Time',.05],['Phrases',.15],['Beats',.246],['Waves',.426],['Ride',.64],['Reference',.781],['Boosts',.92]]
    for(const [i,[name,y]] of lanes.entries())text(small?6:14,h*y,name,i===4?mint:i===5?coral:i===6?gold:'#aec5f3')
    for(const y of [.098,.204,.294,.563,.71,.85])line(0,h*y,w,h*y,'#829ad32f')
    ctx.save()
    ctx.beginPath();ctx.rect(margin,0,width,h);ctx.clip()
    for(const [i,s] of run.phrases.entries()){
      const end=run.phrases[i+1]?.start??run.duration
      if(end<t0||s.start>t1)continue
      const x=X(s.start),a=Math.max(margin,x),b=Math.min(margin+width,X(end))
      ctx.fillStyle=i%2?'#9c7ee858':'#615baf64';ctx.fillRect(a,h*.11,Math.max(1,b-a-1),h*.08)
      if(b-a>27)text((a+b)*.5,h*.15,String(i+1),'#ddd5ff','center')
    }
    for(const s of run.timing)if(s.mode!=='beat'&&s.end>=t0&&s.start<=t1){
      ctx.fillStyle=s.mode==='free'?'#38e6c11f':'#9f97ff23'
      ctx.fillRect(X(s.start),h*.204,X(s.end)-X(s.start),h*.09)
    }
    for(const n of run.notes)if(inView(n.time))line(X(n.time),(.275-.049*n.strength)*h,X(n.time),.285*h,mint,1.3)
    for(const t of run.beats)if(inView(t)){
      const x=X(t);line(x,.24*h,x,.283*h,'#91abcd7d',Math.min(1.7,width/span*.04))
    }
    for(const t of run.bars)if(inView(t)){
      const x=X(t);line(x,.21*h,x,.85*h,'#85b9eb24')
      line(x,.215*h,x,.283*h,'#bfdbff',Math.min(2.2,width/span*.14))
    }
    const selected=run.waves.filter(x=>x.end>=t0&&x.start<=t1)
    const low=selected.reduce((m,p)=>Math.min(m,p.bottom),Infinity),high=selected.reduce((m,p)=>Math.max(m,p.height),-Infinity)
    const y=v=>h*(.53-.188*(v-low)/Math.max(.01,high-low))
    const path=new Path2D()
    if(selected.length){
      path.moveTo(X(selected[0].start),y(selected[0].height))
      for(let j=0;j<selected.length;j++){
        const a=selected[j],b=selected[j+1]||run.waves[run.waves.indexOf(a)+1]||a
        const n=Math.max(2,Math.min(128,Math.ceil(width*(a.end-a.start)/span*.5)))
        for(let i=1;i<=n;i++){
          const frac=i/n,split=a.split??.5,down=frac<split
          const u=down?frac/split:(frac-split)/(1-split)
          const skew=(down?a.downCurve:a.upCurve)??0
          const k=.5+(down?.5:-.5)*Math.cos(Math.PI*(u+skew*u*(1-u)))
          path.lineTo(X(a.start+frac*(a.end-a.start)),y(a.bottom+k*((down?a.height:b.height)-a.bottom)))
        }
      }
      const floor=h*.562
      const f=new Path2D(path)
      f.lineTo(X(selected.at(-1).end),floor);f.lineTo(X(selected[0].start),floor);f.closePath()
      const grad=ctx.createLinearGradient(0,.325*h,0,floor)
      grad.addColorStop(0,'#2cbcf599');grad.addColorStop(1,'#7164ed0f')
      ctx.fillStyle=grad;ctx.fill(f)
      ctx.strokeStyle='#81d2ff';ctx.lineWidth=2;ctx.stroke(path)
    }
    for(const item of run.lifts)if(inView(item.start)){
      const x=X(item.start)
      line(x,h*.30,x,h*.85,'#ffcb74ad',1.5)
      ctx.fillStyle=gold;ctx.beginPath();ctx.moveTo(x-6,h*.30);ctx.lineTo(x+6,h*.30);ctx.lineTo(x,h*.34);ctx.fill()
    }
    for(const [log,y0,color] of [[run.player,h*.64,mint],[run.guide,h*.781,coral]]){
      for(const {start:s,end:e} of log.holds)if(e>=t0&&s<=t1){
        const x=X(s),end=X(e)
        ctx.beginPath();ctx.fillStyle=color;ctx.roundRect(x,y0-4,Math.max(1,end-x),8,3);ctx.fill()
      }
      for(const x of log.contacts)if(inView(x.time))disc(X(x.time),y0,x.kind==='miss'?'#ff84a9':'#f6fbff',small?3.6:4.65)
    }
    for(const x of run.boosts)if(inView(x.time))disc(X(x.time),.92*h,x.accepted?x.grade==='flow'?mint:gold:'#768ab1',4)
    const x=X(entry.at)
    line(x,h*.092,x,h*.982,'#ffffffdb',1.35)
    ctx.restore()
  }
  function load(data,own){
    const checked=parse(data)
    local=own;run=checked
    warning.hidden=true
    prepare()
  }
  async function choose(file){
    const n=++request
    tabs('personal')
    try{
      if(!file)return
      if(!file.name.toLowerCase().endsWith('.json'))reject('Choose the JSON exported from Review your ride. Do not select an audio file.')
      if(file.size>128*1024*1024)reject('This export exceeds the 128 MB limit for the offline viewer.')
      const data=await file.text()
      if(request!==n)return
      load(JSON.parse(data),true)
    }catch(error){
      if(request!==n)return
      warning.hidden=false
      warning.textContent=error instanceof SyntaxError||error instanceof TypeError?'This file could not be read as a Sundrift ride. The previous chart is still here.':error.message
    }
  }
  $('rideFile').onchange=e=>{const f=e.target.files[0];e.target.value='';choose(f)}
  $('loadRide').onclick=()=>$('rideFile').click()
  $('sampleRide').onclick=()=>{request++;load(D.example,false)}
  $('observe').onchange=follow
  $('extent').onchange=draw
  picker.oninput=()=>focus(Number(picker.value))
  $('prevEvent').onclick=()=>focus(pos-1)
  $('nextEvent').onclick=()=>focus(pos+1)
  g.onpointerdown=e=>{
    if(!geometry)return
    const {margin,width,t0,span}=geometry
    const t=t0+span*bound((e.clientX-g.getBoundingClientRect().left-margin)/width,0,1)
    const v=near(rows.events,t,x=>x.at)
    if(v)focus(rows.events.indexOf(v))
  }
  window.addEventListener('dragover',e=>{
    if(!e.dataTransfer.types.includes('Files'))return
    e.preventDefault();e.dataTransfer.dropEffect='copy'
    $('personal').classList.add('dropping')
  })
  window.addEventListener('dragleave',e=>{if(!e.relatedTarget)$('personal').classList.remove('dropping')})
  window.addEventListener('drop',e=>{
    e.preventDefault()
    $('personal').classList.remove('dropping')
    if(e.dataTransfer?.files.length)choose(e.dataTransfer.files[0])
  })
  window.addEventListener('resize',draw)
  document.fonts.ready.then(draw)
  load(D.example,false)
  return {draw}
})()
