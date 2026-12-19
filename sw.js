const shell='family-shell-1'
self.addEventListener('install',e=>e.waitUntil((async()=>{const c=await caches.open(shell);await c.addAll(['./','album.js']);await self.skipWaiting()})()))
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()))
self.addEventListener('fetch',e=>{
 const root=self.registration.scope
 if(![root,root+'album.js',root+'index.html'].includes(e.request.url))return
 e.respondWith((async()=>{
  const cache=await caches.open(shell),k=e.request.url.endsWith('album.js')?root+'album.js':root
  try{const r=await fetch(e.request,{cache:'no-store',signal:AbortSignal.timeout(4000)})
   if(r.ok&&r.headers.get('content-type')?.includes(k===root?'html':'javascript')){await cache.put(k,r.clone());return r}
  }catch{}
  return (await cache.match(k))||Response.error()
 })())
})
