// Keeps Vela's own app files on the device. Chats, media and calls always use the network.
const VERSION='vela-8ddc53981402';
const SCOPE=new URL(self.registration.scope),ROOT=SCOPE.href;
// Cache Storage is shared across all projects on this GitHub Pages origin.
const PREFIX='vela-next-shell-'+SCOPE.pathname+'-',CACHE=PREFIX+VERSION;
const PRECACHE=["./","./manifest.webmanifest","./favicon.svg","./vela-mark.svg","./icons/icon-192.png","./icons/icon-512.png","./icons/apple-touch-icon.png","./icons/maskable-512.png","./assets/arcade-CtWXH-EA.js","./assets/board-BAsmEprT.js","./assets/boards-BuqrxrJl.js","./assets/cards-WgSo_943.js","./assets/chat-camera-DAM31vcy.js","./assets/choose-DeY1r5bp.js","./assets/draw-CqbQNC72.js","./assets/firebase-CmHsMBfv.js","./assets/hockey-Bw1OVA7g.js","./assets/index-BYtcnnvz.css","./assets/index-C-9Ri8hI.js","./assets/inter-latin-wght-normal-B-_oQOMI.woff2","./assets/memory-gvIJtGgo.js","./assets/pad-B4Jy1wun.js","./assets/paper-BN4_lWkm.js","./assets/sketch-BulcwBVC.js","./assets/words-CaYBiZAg.js"];
const files=new Set(PRECACHE.slice(1).map(path=>new URL(path,ROOT).href));
const MARKER='<meta name="vela-shell-release" content="'+VERSION+'">';
const kind=r=>(r.headers.get('content-type')||'').split(';',1)[0].trim().toLowerCase();
const usable=r=>r.ok&&r.status===200&&!r.redirected&&r.type!=='opaque';
async function get(request,options={},ms=8000){const stop=new AbortController(),timer=setTimeout(()=>stop.abort(),ms);try{return await fetch(request,{...options,signal:stop.signal});}finally{clearTimeout(timer);}}
self.addEventListener('install',event=>event.waitUntil((async()=>{
 const entries=await Promise.all(PRECACHE.map(async path=>{
  const url=new URL(path,ROOT).href,response=await get(url,{cache:'no-cache'},30000);
  if(!usable(response)||(url!==ROOT&&kind(response)==='text/html'))throw Error('Shell file unavailable: '+path);
  // CDN edges can briefly pair a new worker with the previous page. Try again later instead of mixing them.
  if(url===ROOT&&!(await response.clone().text()).includes(MARKER))throw Error('Shell release mismatch.');
  return [url,response];
 }));
 const cache=await caches.open(CACHE);await Promise.all(entries.map(([url,response])=>cache.put(url,response)));
 // No skipWaiting: an update must never take over a page that may be in a call.
})()));
self.addEventListener('message',event=>{if(event.data==='SKIP_WAITING')self.skipWaiting();});
self.addEventListener('activate',event=>event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(key=>key.startsWith(PREFIX)&&key!==CACHE).map(key=>caches.delete(key))))));
self.addEventListener('fetch',event=>{
 const request=event.request,url=new URL(request.url);
 if(request.method!=='GET'||url.origin!==SCOPE.origin||request.headers.has('Authorization')||request.headers.has('Range'))return;
 if(request.mode==='navigate'){
  if(url.pathname!==SCOPE.pathname&&url.pathname!==SCOPE.pathname+'index.html')return;
  event.respondWith((async()=>{
   try{const response=await get(request,{cache:'no-cache'},5000);if(response.ok&&kind(response)==='text/html')return response;}catch{}
   return await(await caches.open(CACHE)).match(ROOT)||new Response('Vela is offline. Reconnect and reopen the app.',{status:503,headers:{'Content-Type':'text/plain'}});
  })());return;
 }
 if(!files.has(url.origin+url.pathname))return;
 event.respondWith((async()=>await(await caches.open(CACHE)).match(url.origin+url.pathname)||fetch(request))());
});
