/* Hosted version only. Inspect the active scope on demand. No service
 * worker, cache, storage permission or music downloads on first visit. */
;(()=>{
  'use strict'
  const box=document.getElementById('offline-copy')
  if(!box||!window.isSecureContext||!('serviceWorker' in navigator)||!('caches' in window))return
  const overlay=document.getElementById('overlay')
  const title=document.getElementById('offline-title')
  const help=document.getElementById('offline-info')
  const action=document.getElementById('offline-button')
  const keep=document.getElementById('offline-keep')
  const root=new URL('./',document.baseURI).href
  const script=new URL('sundrift-sw.js',root).href
  const prefix='sundrift-static-v1/'+root+'/'
  const message='Game and six songs · __SIZE__ MB'
  let status='new',busy=false,check=0
  function state(kind,header,caption,label){
    status=kind
    title.textContent=header
    help.textContent=caption
    action.textContent=label
    action.disabled=busy
    keep.hidden=kind!=='confirm'
    box.dataset.state=kind
    box.hidden=overlay.dataset.type!=='music'||overlay.hidden
  }
  const offer=()=>state('new','Offline play',message,'Save offline')
  const installed=(waiting=false)=>state('saved','Saved offline',waiting?'Reopen to use the update':'Game and all six songs','Remove')
  const managed=async()=>{
    const reg=await navigator.serviceWorker.getRegistration(root)
    if(reg?.scope===root){
      if([reg.installing,reg.waiting,reg.active].some(worker=>worker&&worker.scriptURL!==script))throw Error('Different app')
      return reg
    }
  }
  const stores=async()=>(await caches.keys()).filter(k=>k.startsWith(prefix))
  const incomplete=()=>state('repair','Offline copy incomplete','Connect to restore the game files.','Restore')
  const complete=(worker,restore=false)=>new Promise((resolve,reject)=>{
    const channel=new MessageChannel()
    function done(ok){
      clearTimeout(timer)
      channel.port1.close()
      if(ok===undefined)reject(Error('Check failed'))
      else resolve(ok===true)
    }
    const timer=setTimeout(()=>done(),restore?180000:10000)
    channel.port1.onmessage=e=>done(e.data)
    try{
      worker.postMessage(restore?'sundrift-restore':'sundrift-inspect',[channel.port2])
    }catch{done()}
  })
  let warning
  navigator.serviceWorker.addEventListener('message',e=>{
    if(e.data!=='sundrift-incomplete'||e.source!==navigator.serviceWorker.controller)return
    if(!busy){++check;incomplete()}
    const notice=document.getElementById('notice')
    if(!notice)return
    const text='Some offline files are missing. Restore them in Music library.'
    notice.textContent=text
    notice.hidden=false
    clearTimeout(warning)
    warning=setTimeout(()=>{if(notice.textContent===text)notice.hidden=true},7400)
  })
  function waitFor(worker){
    return new Promise((resolve,reject)=>{
      function finish(error){
        worker.removeEventListener('statechange',changed)
        clearTimeout(timer)
        if(error)reject(error)
        else resolve()
      }
      function changed(){
        if(worker.state==='redundant')finish(Error('Install failed'))
        else if(worker.state==='activated'||worker.state==='installed'&&navigator.serviceWorker.controller)finish()
      }
      const timer=window.setTimeout(()=>finish(Error('Install timed out')),180000)
      worker.addEventListener('statechange',changed)
      changed()
    })
  }
  async function inspect(){
    const n=++check
    box.hidden=true
    if(overlay.hidden||overlay.dataset.type!=='music')return
    if(busy){box.hidden=false;return}
    try{
      const reg=await managed()
      const valid=reg?.active&&await complete(reg.active)
      if(n!==check)return
      if(valid)installed(!!reg.waiting)
      else if(reg?.active)incomplete()
      else offer()
    }catch{box.hidden=true}
  }
  action.onclick=async()=>{
    if(busy)return
    ++check
    if(status==='saved'){
      state('confirm','Remove saved game?','Scores stay on this device.','Remove')
      keep.focus({preventScroll:true})
      return
    }
    const erase=status==='confirm'
    busy=true
    state('pending',erase?'Removing…':'Saving for offline play…',erase?'Removing game files only':message,erase?'Removing':'Saving')
    try{
      const old=await managed()
      if(erase){
        if(old){
          const worker=old.active
          if(!await old.unregister())throw Error('Still registered')
          worker?.postMessage('sundrift-removed')
        }
        await Promise.all((await stores()).map(k=>caches.delete(k)))
        busy=false
        offer()
      }else{
        if(old?.active&&!await complete(old.active)){
          if(!await complete(old.active,true))throw Error('Incomplete')
          busy=false
          installed(!!old.waiting)
          return
        }
        const reg=await navigator.serviceWorker.register(script,{scope:root,updateViaCache:'none'})
        if(reg.installing)await waitFor(reg.installing)
        else if(!reg.active&&reg.waiting)await waitFor(reg.waiting)
        if(!(reg.active||reg.waiting)||!await complete(reg.active||reg.waiting))throw Error('Incomplete')
        busy=false
        installed(!!reg.waiting)
      }
    }catch{
      busy=false
      if(erase)state('saved','Couldn’t remove files','Check your browser settings','Retry')
      else state('new','Couldn’t save the game','Check storage and connection.','Retry')
    }
  }
  keep.onclick=()=>{installed();action.focus({preventScroll:true})}
  new MutationObserver(inspect).observe(overlay,{attributes:true,attributeFilter:['data-type','hidden']})
  void inspect()
})()
