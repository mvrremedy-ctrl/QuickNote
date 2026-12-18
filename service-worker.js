const CACHE_NAME = "quicknote-v11";
const APP_SHELL = ["./","./index.html","./notes.html","./scripts.html","./calendar.html","./storage.html","./settings.html","./styles.css","./app.js","./manifest.json"];
self.addEventListener("install",event=>{
  event.waitUntil((async()=>{
    const cache=await caches.open(CACHE_NAME);
    await Promise.all(APP_SHELL.map(async path=>{
      try { await cache.add(path); }
      catch(error) { console.warn("Could not cache",path,error); }
    }));
    await self.skipWaiting();
  })());
});
self.addEventListener("activate",event=>{
  event.waitUntil((async()=>{
    const keys=await caches.keys();
    await Promise.all(keys.filter(key=>key.startsWith("quicknote-")&&key!==CACHE_NAME).map(key=>caches.delete(key)));
    await self.clients.claim();
  })());
});
self.addEventListener("fetch",event=>{
  const request=event.request;
  if(request.method!=="GET"||new URL(request.url).origin!==self.location.origin)return;
  if(request.mode==="navigate"){
    event.respondWith((async()=>{
      try {
        const response=await fetch(request,{cache:"no-store"});
        if(response.ok)(await caches.open(CACHE_NAME)).put(request,response.clone());
        return response;
      } catch(error) {
        return (await caches.match(request))||(await caches.match("./index.html"))||Response.error();
      }
    })());
    return;
  }
  event.respondWith((async()=>{
    const cached=await caches.match(request);
    if(cached)return cached;
    try {
      const response=await fetch(request);
      if(response.ok)(await caches.open(CACHE_NAME)).put(request,response.clone());
      return response;
    } catch(error) { return cached||Response.error(); }
  })());
});
