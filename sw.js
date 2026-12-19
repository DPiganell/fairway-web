// The build inserts a content version for this installation.
const version='514519904eb3b229'
const prefix='fairway-'+self.registration.scope+'-'
const cacheName=prefix+version
const resources=['./','./manifest.webmanifest','./icon-192.png','./icon-512.png']
const scope=self.registration.scope
const allowed=new Set(resources.map(path=>new URL(path,scope).href))
self.addEventListener('install',event=>event.waitUntil((async()=>{
  const cache=await caches.open(cacheName)
  await cache.addAll(resources.map(path=>new Request(new URL(path,scope),{cache:'reload'})))
  await self.skipWaiting()
})()))
self.addEventListener('activate',event=>event.waitUntil((async()=>{
  for(const key of await caches.keys())if(key.startsWith(prefix)&&key!==cacheName)await caches.delete(key)
  await self.clients.claim()
})()))
self.addEventListener('fetch',event=>{
  if(event.request.method!=='GET')return
  const url=new URL(event.request.url)
  if(url.href===scope+'index.html'||url.origin+url.pathname===scope)url.href=scope
  if(url.href===scope+'icon-192.png?v=210')url.search=''
  if(!allowed.has(url.href))return
  event.respondWith((async()=>{
    const cache=await caches.open(cacheName)
    // Give a reachable PC a short opportunity to supply an updated app.
    if(url.href===scope){
      const controller=new AbortController()
      const timeout=setTimeout(()=>controller.abort(),1800)
      try {
        const response=await fetch(url.href,{signal:controller.signal,cache:'no-store'})
        if(response.ok && response.headers.get('content-type')?.includes('text/html')){
          await cache.put(url.href,response.clone())
          return response
        }
      } catch { /* Continue with the copy installed on this device. */ }
      finally {clearTimeout(timeout)}
    }
    const cached=await cache.match(url.href)
    return cached||fetch(event.request)
  })())
})

// A payloadless push discloses no dates, courses or group details on the lock
// screen. Show it immediately, even when opening the app would require a fetch.
const teeTag='fairway-tee-times'
self.addEventListener('push',event=>{
  event.waitUntil(self.registration.showNotification('New tee time match',{
    body:'Open Fairway to check the latest availability for your saved search.',
    tag:teeTag,icon:new URL('./icon-192.png',scope).href
  }))
})
self.addEventListener('notificationclick',event=>{
  if(event.notification.tag!==teeTag)return
  event.notification.close()
  event.waitUntil((async()=>{
    const url=new URL('./#tee-times',scope).href
    const windows=await self.clients.matchAll({type:'window'})
    const open=windows.find(client=>client.url===url)
    // Never navigate an in-progress scorecard or a group invitation away.
    if(open)return open.focus()
    return self.clients.openWindow(url)
  })())
})
