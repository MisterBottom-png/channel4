// The only dynamic text comes from verified local benchmark records.
function handlingView({worlds,before,after,stress}){
  const coasts=$('coasts')
  function choose({id,title,bpm,name}){
    const from=before.tracks[id],to=after.tracks[id]
    all('#coasts button').forEach(el=>el.setAttribute('aria-pressed',String(el.dataset.coast===id)))
    $('sea').textContent=name+' · '+bpm+' BPM'
    $('surf-title').textContent=title
    const values=[
      ['Release to liftoff','ms',0,x=>x.takeoffMs.median],
      ['Ground speed','km/h',1,x=>x.meanSpeedKmh],
      ['Speed over water','km/h',1,x=>x.relativeKmh],
      ['Time airborne','%',1,x=>x.percentFlying],
      ['Dives per minute','',1,x=>x.divePressesPerMin],
      ['Perfect landings','',0,x=>x.perfect]
    ]
    $('measures').innerHTML=values.map(([label,unit,digits,value])=>{
      const a=value(from),b=value(to)
      const upper=label==='Perfect landings'?Math.max(from.landings,to.landings):unit==='%'?100:Math.max(a,b)
      const side=(n,v)=>'<div class="readout"><span class="sr-only">Sundrift '+v+'.0 </span><span class="meter-bar"><i style="width:'+(100*n/upper)+'%"></i></span><b>'+num(n,digits)+' '+unit+'</b></div>'
      return '<div class="pairing"><h4>'+label+'</h4>'+side(a,1)+side(b,2)+'</div>'
    }).join('')
    $('ride-note').textContent='The rider landed '+(to.landings-to.misses)+' of '+to.landings+' scored returns cleanly in 2.0, compared with '+(from.landings-from.misses)+' of '+from.landings+' in 1.0. Times show the median release in a valley. Speeds are averages for the full song.'
  }
  for(const w of worlds){
    const e=document.createElement('button')
    e.type='button'
    e.dataset.coast=w.id
    const image=document.createElement('img')
    image.alt=''
    image.src=w.image
    const name=document.createElement('span')
    name.textContent=w.title
    e.append(image,name)
    e.onclick=()=>choose(w)
    coasts.append(e)
  }
  const total=(m,k)=>Object.values(m.tracks).reduce((s,t)=>s+t[k],0)
  const rate=m=>num(60*total(m,'presses')/total(m,'seconds'),2)
  $('method').textContent='A simulated rider dove on descents and at the top of each jump, without boosts. Across all six songs the dive rate went from '+rate(before)+' to '+rate(after)+' presses per minute. Separately, '+(stress.total-stress.failed.length).toLocaleString('en-US')+' of '+stress.total.toLocaleString('en-US')+' generated stress courses passed preflight.'
  const a=before.reversals.musicalLift.addedFlightMs,b=after.reversals.musicalLift.addedFlightMs
  $('air-control').textContent='On '+b.n+' synthetic musical launches, we compared holding a dive against letting go after 175 ms. Releasing the button added a median of '+Math.round(b.median)+' ms in the air in 2.0 and '+Math.round(a.median)+' ms in 1.0.'
  choose(worlds.find(w=>w.id==='iron-tide'))
}
handlingView(D.handling)
tabs('handling')
