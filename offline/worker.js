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
self.addEventListener('fetch',event=>{
  const req=event.request
  if(req.method!=='GET'||req.headers.has('Range'))return
  const url=new URL(req.url)
  if(url.origin!==self.location.origin)return
  const home=req.mode==='navigate'&&(url.pathname===new URL(start).pathname||url.pathname===new URL('index.html',start).pathname)
  if(!home&&!known.has(url.href))return
  const key=home?start:url.href
  // Read only. An unexpected response can never enter the offline set.
  event.respondWith(caches.match(key,{cacheName:store,ignoreVary:true}).catch(()=>null).then(hit=>hit||fetch(req)))
})

