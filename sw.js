const shell='family-shell-evening2'
self.addEventListener('install',e=>e.waitUntil((async()=>{
 const c=await caches.open(shell)
 for(const path of ['./','album.js?v=evening2']){
  const req=new Request(new URL(path,self.registration.scope),{cache:'reload'})
  const res=await fetch(req)
  if(!res.ok)throw Error('offline')
  await c.put(path,res)
 }
 await self.skipWaiting()
})()))
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()))
self.addEventListener('fetch',e=>{
 const root=self.registration.scope,url=new URL(e.request.url)
 if(e.request.method!=='GET'||![root,root+'album.js',root+'index.html'].includes(url.origin+url.pathname))return
 e.respondWith((async()=>{
  const cache=await caches.open(shell),k=url.pathname.endsWith('album.js')?root+'album.js?v=evening2':root
  const ctrl=new AbortController(),timer=setTimeout(()=>ctrl.abort(),4000)
  try{
   const r=await fetch(k,{cache:'no-store',signal:ctrl.signal})
   if(r.ok&&r.headers.get('content-type')?.includes(k===root?'html':'javascript')){
    await cache.put(k,r.clone()).catch(()=>{})
    return r
   }
  }catch{}finally{clearTimeout(timer)}
  return (await cache.match(k))||Response.error()
 })())
})
