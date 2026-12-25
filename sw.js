// Network-first for HTML so updates appear immediately on refresh; cache-first for static assets/audio.
const CACHE='lee-man-app-v55';
const FILES=['./','./index.html','./manifest.webmanifest','./icon-192.png','./icon-512.png'];
self.addEventListener('install',event=>event.waitUntil(caches.open(CACHE).then(cache=>cache.addAll(FILES)).then(()=>self.skipWaiting())));
self.addEventListener('activate',event=>event.waitUntil(
 caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('lee-man-app-v')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())
));
self.addEventListener('fetch',event=>{
 if(event.request.method!=='GET'||!event.request.url.startsWith(self.registration.scope))return;
 if(event.request.headers.has('range')){
  if(!event.request.url.includes('/audio/'))return;
  event.respondWith(caches.open(CACHE).then(async cache=>{
   const hit=await cache.match(event.request.url,{ignoreSearch:true});
   if(!hit)return fetch(event.request);
   const buf=await hit.arrayBuffer();
   const m=/bytes=(\d*)-(\d*)/.exec(event.request.headers.get('range')||'');
   const start=m&&m[1]?parseInt(m[1],10):0;
   const end=m&&m[2]?Math.min(buf.byteLength-1,parseInt(m[2],10)):buf.byteLength-1;
   if(start>=buf.byteLength||start>end){
    return new Response(null,{status:416,headers:{'Content-Range':'bytes */'+buf.byteLength}});
   }
   return new Response(buf.slice(start,end+1),{
    status:206,
    statusText:'Partial Content',
    headers:{
     'Content-Type':hit.headers.get('Content-Type')||'audio/mpeg',
     'Content-Range':`bytes ${start}-${end}/${buf.byteLength}`,
     'Content-Length':String(end-start+1),
     'Accept-Ranges':'bytes'
    }
   });
  }));
  return;
 }
 const isNav=event.request.mode==='navigate'||event.request.url.endsWith('.html')||event.request.url===self.registration.scope;
 if(isNav){
  event.respondWith(
   fetch(event.request).then(res=>{
    if(res.status===200)caches.open(CACHE).then(c=>c.put(event.request,res.clone()));
    return res;
   }).catch(()=>caches.match(event.request))
  );
  return;
 }
 event.respondWith(caches.open(CACHE).then(async cache=>{
  const hit=await cache.match(event.request);if(hit)return hit;
  const res=await fetch(event.request);
  if(res.status===200&&event.request.url.includes('/audio/'))cache.put(event.request,res.clone());
  return res;
 }));
});
