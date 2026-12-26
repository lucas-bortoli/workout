// Cache only the application shell; GitHub requests and personal data bypass this worker.
const CACHE = 'workout-shell-__BUILD_ID__'
const ASSETS = '__PRECACHE_ASSETS__'
const scope = self.registration.scope

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE)
    const response = await fetch(scope, { cache: 'no-store' })
    if (!response.ok) throw new Error('Could not cache the app shell')
    const assets = ASSETS.map((path) => new URL(path, scope).href)
    await cache.put(scope, response)
    await cache.addAll([...assets, ...['manifest.webmanifest', 'icon.svg', 'icon-192.png', 'icon-512.png', 'apple-touch-icon.png'].map((path) => new URL(path, scope).href)])
  })())
})

self.addEventListener('activate', (event) => {
  event.waitUntil(caches.keys().then((keys) => Promise.all(
    keys.filter((key) => key.startsWith('workout-shell-') && key !== CACHE).map((key) => caches.delete(key)),
  )))
})

self.addEventListener('fetch', (event) => {
  const request = event.request
  const url = new URL(request.url)
  if (request.method !== 'GET' || url.origin !== self.location.origin || !url.href.startsWith(scope)) return
  if (request.mode === 'navigate') {
    event.respondWith(fetch(request).catch(async () => (await caches.open(CACHE)).match(scope)))
    return
  }
  if (url.pathname.includes('/assets/')) {
    event.respondWith(caches.open(CACHE).then((cache) => cache.match(request, { ignoreVary: true })).then((cached) => cached || fetch(request)))
  }
})
