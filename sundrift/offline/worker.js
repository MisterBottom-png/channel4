/* This file is registered only from the hosted game's Save offline button.
 * The generated inventory names only the public build. It never includes a
 * user's file, audio object URL, score, or analysis. One version per cache. */
'use strict'
const inventory=__INVENTORY__
const root=self.registration.scope
const prefix='sundrift-static-v1/'+root+'/'
const store=prefix+'__VERSION__'
const start=new URL('./',root).href
const known=new Set(inventory.map(([file])=>new URL(file,root).href))
const install=async()=>{
  const existing=await caches.has(store)
  const cache=await caches.open(store)
  try {
    // One atomic batch. Every response must pass the build's SHA-256
    // integrity check. Keep the previous offline set on any failure.
    await cache.addAll(inventory.map(([path,integrity])=>new Request(new URL(path,root),{
      integrity,cache:'reload',credentials:'same-origin',mode:'same-origin',redirect:'error'
    })))
    // Restore can follow an eviction that left obsolete entries behind.
    // Prune this build's own namespace only after all fresh bytes passed.
    if(existing)for(const item of await cache.keys())if(!known.has(item.url))await cache.delete(item)
  }catch(error){
    if(!existing)await caches.delete(store)
    throw error
  }
}
self.addEventListener('install',event=>event.waitUntil(install()))
self.addEventListener('activate',event=>event.waitUntil((async()=>{
  // Updates wait for tabs on the older version to close. No live ride is
  // switched to an incomplete or mismatched set of assets.
  const keys=(await caches.keys()).filter(k=>k.startsWith(prefix)&&k!==store)
  await Promise.all(keys.map(k=>caches.delete(k)))
  await self.clients.claim()
})()))
async function complete(){
  if(!await caches.has(store))return false
  const files=await (await caches.open(store)).keys()
  const urls=new Set(files.map(r=>r.url))
  return urls.size===known.size&&[...known].every(url=>urls.has(url))
}
// Only the explicit Restore action may re-fetch a damaged set. Inspection
// checks THIS version, including during an update with an older tab open.
let restoring,removed=false
self.addEventListener('message',event=>{
  if(event.origin!==self.location.origin||event.source?.type!=='window'||
      !event.source.url.startsWith(root))return
  const command=event.data
  if(command==='sundrift-removed'){
    removed=true
    return
  }
  if(!event.ports[0])return
  if(command!=='sundrift-restore'&&command!=='sundrift-inspect')return
  event.waitUntil((async()=>{
    let ok=false
    try{
      if(command==='sundrift-restore'){
        restoring??=install().finally(()=>{restoring=undefined})
        await restoring
      }
      ok=await complete()
    }catch{}
    event.ports[0].postMessage(ok)
  })())
})
function recovery(){
  return new Response(__REPAIR__,{headers:{
    'Content-Type':'text/html;charset=utf-8','Cache-Control':'no-store',
    'Content-Security-Policy':"default-src 'none'; script-src 'sha256-__REPAIR_SHA__'; style-src 'unsafe-inline'; img-src data:; base-uri 'none'; form-action 'none'"
  }})
}
// Media seeking must use the same verified bytes as whole-file playback.
// A malformed or multipart range may legally receive a full response.
async function partial(hit,range){
  const pair=/^bytes=(\d*)-(\d*)$/.exec(range)
  if(!pair||(!pair[1]&&!pair[2]))return hit
  const body=await hit.blob()
  const size=body.size
  const from=pair[1]?Number(pair[1]):Math.max(0,size-Number(pair[2]))
  const to=pair[1]&&pair[2]?Math.min(size-1,Number(pair[2])):size-1
  if(from>to)return new Response(null,{status:416,headers:{'Content-Range':'bytes */'+size}})
  const headers=new Headers(hit.headers)
  headers.delete('Content-Encoding')
  headers.set('Content-Range','bytes '+from+'-'+to+'/'+size)
  headers.set('Content-Length',String(to+1-from))
  headers.set('Accept-Ranges','bytes')
  return new Response(body.slice(from,to+1),{status:206,headers})
}
self.addEventListener('fetch',event=>{
  const req=event.request
  if(req.method!=='GET'||removed)return
  const url=new URL(req.url)
  if(url.origin!==self.location.origin)return
  const home=req.mode==='navigate'&&(url.pathname===new URL(start).pathname||url.pathname===new URL('index.html',start).pathname)
  if(!home&&!known.has(url.href))return
  event.respondWith((async()=>{
    try{
      if(home&&!await complete())return recovery()
      const hit=await caches.match(home?start:url.href,{cacheName:store,ignoreVary:true})
      if(hit)return req.headers.has('Range')?await partial(hit,req.headers.get('Range')):hit
    }catch{}
    if(home)return recovery()
    const clients=await self.clients.matchAll({type:'window'})
    for(const client of clients)client.postMessage('sundrift-incomplete')
    return new Response('Sundrift needs its saved files restored.',{status:503,headers:{'Cache-Control':'no-store'}})
  })())
})
