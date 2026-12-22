// Cache only Vela's public startup graph. Chats, attachments, and neighboring sites stay network-only.
const VERSION='pwa-stable-shell-v12';
const SCOPE = new URL(self.registration.scope);
const ROOT = SCOPE.href;
const PREFIX = 'vela-next-shell-' + SCOPE.pathname + '-';
const CACHE = PREFIX + VERSION;
// Keep aligned with the deploy's entry point and its dynamically imported call tools.
const PRECACHE = [
  './', './manifest.webmanifest', './favicon.svg', './vela-mark.svg',
  './icons/icon-192.png', './icons/icon-512.png', './icons/apple-touch-icon.png', './icons/maskable-512.png',
  './assets/call-mobile-v11.css', './assets/index-unified-v6.css', './assets/firebase-DyULIRGG.js', './assets/index-reliability-v12.js',
  './assets/wake-board-v1.js', './assets/chat-camera-recovery-v12.js',
  './assets/paper-capture-v12.js', './assets/arcade-capture-v12.js',
  './assets/inter-latin-wght-normal-B-_oQOMI.woff2'
];
const files = new Set(PRECACHE.slice(1).map(path => new URL(path, ROOT).href));
const shellMarker = '<meta name="vela-shell-release" content="' + VERSION + '">';
const type = response => (response.headers.get('content-type') ?? '').split(';', 1)[0].trim().toLowerCase();
function isExpected(url, response) {
  if (!response.ok || response.redirected || response.type === 'opaque' || response.status !== 200) return false;
  const mime = type(response);
  if (url === ROOT) return mime === 'text/html';
  if (url.endsWith('.js')) return /^(?:text|application)\/(?:x-)?(?:javascript|ecmascript)$/.test(mime);
  if (url.endsWith('.css')) return mime === 'text/css';
  if (url.endsWith('.webmanifest')) return mime === 'application/manifest+json' || mime === 'application/json' || mime === 'application/octet-stream';
  if (url.endsWith('.woff2')) return mime === 'font/woff2' || mime === 'application/font-woff2' || mime === 'application/octet-stream';
  if (url.endsWith('.png')) return mime === 'image/png';
  if (url.endsWith('.svg')) return mime === 'image/svg+xml';
  return false;
}
async function fetchWithDeadline(request, options, ms = 6000) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), ms);
  try { return await fetch(request, { ...options, signal: controller.signal }); }
  finally { clearTimeout(timeout); }
}
self.addEventListener('install', event => event.waitUntil((async () => {
  // CDN edges can serve a new SW with an old HTML file. Refuse to activate that mixed release.
  const entries = await Promise.all(PRECACHE.map(async path => {
    const url = new URL(path, ROOT).href;
    const response = await fetchWithDeadline(url, { cache: 'reload', credentials: 'omit', redirect: 'error' }, 12000);
    if (!isExpected(url, response)) throw new Error('Invalid Vela public shell response: ' + path);
    if (url === ROOT && !(await response.clone().text()).includes(shellMarker)) {
      throw new Error('Vela shell rollout is incomplete; keep the previous worker');
    }
    return [url, response];
  }));
  const cache = await caches.open(CACHE);
  await Promise.all(entries.map(([url, response]) => cache.put(url, response)));
  await self.skipWaiting();
})()));
self.addEventListener('activate', event => event.waitUntil((async () => {
  const keys = await caches.keys();
  await Promise.all(keys.filter(key => key.startsWith(PREFIX) && key !== CACHE).map(key => caches.delete(key)));
  // Do not reload or tear down any active call. The app's existing controllerchange toast offers Reload.
  await self.clients.claim();
})()));
self.addEventListener('fetch', event => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== SCOPE.origin ||
      request.headers.has('Authorization') || request.headers.has('Range')) return;
  if (request.mode === 'navigate') {
    if (url.pathname !== SCOPE.pathname && url.pathname !== new URL('index.html', ROOT).pathname) return;
    if ([...url.searchParams.keys()].some(k => /^(?:ticket|token|code|state|oobcode|session|authorization)$/i.test(k))) return;
    event.respondWith((async () => {
      // Use the requested URL so invite/filter queries survive. Never write navigation HTML to a cache.
      let unavailable;
      try {
        const response = await fetchWithDeadline(request, { cache: 'no-cache' });
        if (response.status < 500) return response; // Keep real redirects and 4xx responses.
        unavailable = response;
      } catch {}
      try {
        const cached = await (await caches.open(CACHE)).match(ROOT);
        if (cached) return cached;
      } catch {}
      return unavailable ?? new Response('Vela is offline. Reconnect and reopen the app.', {
        status: 503, headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' }
      });
    })());
    return;
  }
  // This exact allowlist never admits uploaded media, arbitrary navigations or cross-project assets.
  if (!files.has(url.href)) return;
  event.respondWith((async () => {
    // Manifest metadata should refresh online. Everything else is build-versioned or static.
    if (url.pathname.endsWith('.webmanifest')) {
      try {
        const latest = await fetchWithDeadline(request, { cache: 'no-cache' }, 3500);
        if (isExpected(url.href, latest)) return latest;
      } catch {}
    }
    try {
      const cached = await (await caches.open(CACHE)).match(url.href);
      if (cached) return cached;
    } catch {}
    return fetch(request);
  })());
});
