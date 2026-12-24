// Keeps V2's own files on the device so it opens at once, even offline. It never announces an update:
// the newest page is loaded each time V2 opens, and this copy catches up behind it.
const VERSION='8266db1c6ce7',FILES=["./","./manifest.webmanifest","./icon-192.png","./icon-180.png","./assets/archivo-latin-ext-standard-normal-7khWdh9v.woff2","./assets/archivo-latin-standard-normal-DY7AcnAa.woff2","./assets/bigdrop-BgW4dVxG.js","./assets/call-CWjdVC12.js","./assets/camera-devices-CZB3cDw8.js","./assets/cards-D5jh8dfx.js","./assets/draw-D5UOLWUu.js","./assets/gift-B5JdnuIi.js","./assets/index-CFONUabW.css","./assets/index-Dbd_aDCR.js","./assets/later-FJa6LN9p.js","./assets/make-FMcQ3p0_.js","./assets/people-B8fCwu_Y.js","./assets/play-1ek0HXjB.js","./assets/push-9pG_dQAt.js","./assets/room-04fCntfM.js","./assets/slide-DBUL9Il_.js","./assets/table-CUWI7T2Q.js","./assets/today-rtjPHehh.js"],ROOT=new URL(self.registration.scope).href,PATH=new URL(ROOT).pathname,PREFIX='v2-shell-'+PATH+'-',CACHE=PREFIX+VERSION;
const list=new Set(FILES.map(f=>new URL(f,ROOT).href)),MARK='<meta name="v2-release" content="'+VERSION+'">';
const good=r=>r.ok&&r.status===200&&!r.redirected&&r.type!=='opaque',html=r=>(r.headers.get('content-type')||'').startsWith('text/html');
const soon=async(request,ms)=>{const stop=new AbortController(),t=setTimeout(()=>stop.abort(),ms);try{return await fetch(request,{cache:'no-cache',signal:stop.signal});}finally{clearTimeout(t);}};
self.addEventListener('install',ev=>ev.waitUntil((async()=>{
 const got=await Promise.all([...list].map(async url=>{const r=await soon(url,30000);if(!good(r)||url!==ROOT&&html(r))throw Error('Missing '+url);if(url===ROOT&&!(await r.clone().text()).includes(MARK))throw Error('The page is from another release.');return[url,r];}));
 const cache=await caches.open(CACHE);await Promise.all(got.map(([url,r])=>cache.put(url,r)));
})()));
// The older app's worker covers this folder too, so take over as soon as this one is ready.
self.addEventListener('activate',ev=>ev.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith(PREFIX)&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',ev=>{
 const r=ev.request,url=new URL(r.url);if(r.method!=='GET'||!url.href.startsWith(ROOT)||r.headers.has('Authorization')||r.headers.has('Range'))return;
 if(r.mode==='navigate')return ev.respondWith((async()=>{const kept=async()=>(await caches.open(CACHE)).match(ROOT);try{const n=await soon(r,(await kept())?2500:20000);if(n.ok&&html(n))return n;}catch{}return await kept()||new Response('V2 is offline. Open it again when you’re connected.',{status:503,headers:{'Content-Type':'text/plain; charset=utf-8'}});})());
 if(list.has(url.origin+url.pathname))ev.respondWith((async()=>await(await caches.open(CACHE)).match(url.origin+url.pathname)||fetch(r))());
});
self.addEventListener('push',ev=>ev.waitUntil((async()=>{
 let d={};try{d=ev.data.json();}catch{}const pages=await self.clients.matchAll({type:'window',includeUncontrolled:true});if(pages.some(c=>c.url.startsWith(ROOT)&&c.focused&&c.visibilityState==='visible'))return;
 const call=d.type==='call';await self.registration.showNotification(d.title||'V2',{body:d.body||'New message',tag:d.tag||'v2',renotify:true,icon:ROOT+'icon-192.png',badge:ROOT+'icon-192.png',requireInteraction:call,vibrate:call?[300,150,300,150,300]:[80],data:{cid:d.cid||''}});try{if(!call)await self.navigator.setAppBadge?.();}catch{}
})()));
self.addEventListener('notificationclick',ev=>{ev.notification.close();ev.waitUntil((async()=>{const cid=ev.notification.data?.cid||'',page=(await self.clients.matchAll({type:'window',includeUncontrolled:true})).find(c=>c.url.startsWith(ROOT));if(page){await page.focus().catch(()=>{});if(cid)page.postMessage({type:'open-chat',cid});return;}await self.clients.openWindow(ROOT+(cid?'?chat='+encodeURIComponent(cid):''));})());});
