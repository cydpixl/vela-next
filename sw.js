// Keeps Vela's own app files on the device. Chats, media and calls always use the network.
const VERSION='vela-26c60e17aa8f';
const SCOPE=new URL(self.registration.scope),ROOT=SCOPE.href;
// Cache Storage is shared across all projects on this GitHub Pages origin.
const PREFIX='vela-next-shell-'+SCOPE.pathname+'-',CACHE=PREFIX+VERSION;
const PRECACHE=["./","./manifest.webmanifest","./favicon.svg","./vela-mark.svg","./icons/icon-192.png","./icons/icon-512.png","./icons/apple-touch-icon.png","./icons/maskable-512.png","./assets/arcade-CWLL_WQn.js","./assets/board-C8wr-qBn.js","./assets/boards-DRcFWlcR.js","./assets/cards-CjaRWxF2.js","./assets/chat-camera-DAiRj5EY.js","./assets/choose-DXy2iCO0.js","./assets/dictate-bSNlBdce.js","./assets/draw-DfcvV7Iv.js","./assets/effects-CBN8kqOe.js","./assets/extras-Bguh9AIi.js","./assets/firebase-CmHsMBfv.js","./assets/gifts-DIdd0Wpq.js","./assets/hockey-BdPUVRnN.js","./assets/ice-CP4rx8r1.js","./assets/index-CXkAbcU0.js","./assets/index-DCCfNeO_.css","./assets/inter-latin-wght-normal-B-_oQOMI.woff2","./assets/media-panel-oyrIuWKM.js","./assets/memory-C5vSKk3N.js","./assets/pad-CVk6r5uk.js","./assets/paper-gwsgBf9q.js","./assets/qrcode-DJw-22Yv.js","./assets/schedule-CibfGowO.js","./assets/settings-BoZA5g1i.js","./assets/sketch-Bbmh_ZaC.js","./assets/snow-Do5N595I.js","./assets/stories-k2l9asHX.js","./assets/voice-DTTle6o6.js","./assets/words-C1RdPTjh.js"];
// Emoji and gift card logos never change, so the first look is the only download.
const ART='vela-next-art-1',art=url=>url.pathname.startsWith(SCOPE.pathname+'emoji/')||url.pathname.startsWith(SCOPE.pathname+'gift/');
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
 if(request.method==='POST'&&url.origin===SCOPE.origin&&url.pathname===SCOPE.pathname+'share'){event.respondWith(share(request));return;}
 if(request.method!=='GET'||url.origin!==SCOPE.origin||request.headers.has('Authorization')||request.headers.has('Range'))return;
 if(request.mode==='navigate'){
  if(url.pathname!==SCOPE.pathname&&url.pathname!==SCOPE.pathname+'index.html')return;
  event.respondWith((async()=>{
   try{const response=await get(request,{cache:'no-cache'},5000);if(response.ok&&kind(response)==='text/html')return response;}catch{}
   return await(await caches.open(CACHE)).match(ROOT)||new Response('Vela is offline. Reconnect and reopen the app.',{status:503,headers:{'Content-Type':'text/plain'}});
  })());return;
 }
 if(art(url)){event.respondWith((async()=>{const cache=await caches.open(ART),hit=await cache.match(request.url);if(hit)return hit;const response=await fetch(request);if(usable(response)&&kind(response).startsWith('image/'))event.waitUntil(cache.put(request.url,response.clone()));return response;})());return;}
 if(!files.has(url.origin+url.pathname))return;
 event.respondWith((async()=>await(await caches.open(CACHE)).match(url.origin+url.pathname)||fetch(request))());
});
// Something shared from another app: keep it for a moment, then let the page ask who it's for.
async function share(request){
 try{
  const data=await request.formData(),list=data.getAll('files').filter(f=>typeof f!=='string').slice(0,10),text=[data.get('title'),data.get('text'),data.get('url')].filter(x=>typeof x==='string'&&x).join('\n').slice(0,4000);
  await caches.delete('vela-next-share');const box=await caches.open('vela-next-share');
  await Promise.all(list.map((f,i)=>box.put(new URL('shared/'+i,ROOT),new Response(f))));
  await box.put(new URL('shared/info',ROOT),new Response(JSON.stringify({text,files:list.map(f=>({name:f.name||'Shared file',type:f.type}))})));
 }catch{}
 return Response.redirect(ROOT+'?shared=1',303);
}
// Messages and calls that arrive while Vela is closed or behind something else.
self.addEventListener('push',event=>event.waitUntil((async()=>{
 let d={};try{d=event.data.json();}catch{}
 const pages=await self.clients.matchAll({type:'window',includeUncontrolled:true});
 if(pages.some(c=>c.url.startsWith(ROOT)&&c.focused&&c.visibilityState==='visible'))return;
 const call=d.type==='call';
 await self.registration.showNotification(d.title||'Vela',{body:d.body||'New message',tag:d.tag||'vela',renotify:true,icon:ROOT+'icons/icon-192.png',badge:ROOT+'icons/icon-192.png',requireInteraction:call,vibrate:call?[300,150,300,150,300]:[80],data:{cid:d.cid||''}});
 try{if(!call)await self.navigator.setAppBadge?.();}catch{}
})()));
self.addEventListener('notificationclick',event=>{event.notification.close();event.waitUntil((async()=>{
 const cid=event.notification.data?.cid||'',page=(await self.clients.matchAll({type:'window',includeUncontrolled:true})).find(c=>c.url.startsWith(ROOT));
 if(page){await page.focus().catch(()=>{});if(cid)page.postMessage({type:'open-chat',cid});return;}
 await self.clients.openWindow(ROOT+(cid?'?chat='+encodeURIComponent(cid):''));
})());});
