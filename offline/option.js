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
  const needed=__COUNT__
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
  const complete=async()=>{
    for(const k of await stores()){
      const cache=await caches.open(k)
      if((await cache.keys()).length===needed&&await cache.match(root,{ignoreVary:true}))return true
    }
    return false
  }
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
      const valid=reg?.active&&await complete()
      if(n!==check)return
      if(valid)installed(!!reg.waiting)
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
        if(old)await old.unregister()
        await Promise.all((await stores()).map(k=>caches.delete(k)))
        busy=false
        offer()
      }else{
        // A partially evicted set has no reliable offline guarantee.
        // On explicit repair re-register so install refetches all files.
        if(old?.active&&!await complete()){
          await old.unregister()
          await Promise.all((await stores()).map(k=>caches.delete(k)))
        }
        const reg=await navigator.serviceWorker.register(script,{scope:root,updateViaCache:'none'})
        if(reg.installing)await waitFor(reg.installing)
        else if(!reg.active&&reg.waiting)await waitFor(reg.waiting)
        if(!(reg.active||reg.waiting)||!await complete())throw Error('Incomplete')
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

