// Sabeel Class service worker — app-shell caching only.
// Navigation and Firebase always go to the network first, so a new
// deployment is never hidden behind a stale cache.
const CACHE = 'sabeel-class-v2'
const SHELL = ['/', '/index.html', '/icon-192.png', '/icon-512.png', '/sabeel-logo.jpg', '/manifest.webmanifest']

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()),
  )
})

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  )
})

self.addEventListener('fetch', (e) => {
  const req = e.request
  const url = new URL(req.url)
  if (req.method !== 'GET' || url.origin !== self.location.origin) return

  const isStatic =
    url.pathname.startsWith('/assets/') ||
    url.pathname.startsWith('/avatars/') ||
    url.pathname.endsWith('.png') ||
    url.pathname.endsWith('.jpg') ||
    url.pathname.endsWith('.webp') ||
    url.pathname.endsWith('.woff2')

  if (isStatic) {
    // Hashed bundles, avatars and icons: cache first.
    e.respondWith(
      caches.match(req).then(
        (hit) =>
          hit ||
          fetch(req).then((res) => {
            const copy = res.clone()
            caches.open(CACHE).then((c) => c.put(req, copy))
            return res
          }),
      ),
    )
    return
  }

  // Pages and everything else: network first, fall back to the cache.
  e.respondWith(
    fetch(req)
      .then((res) => {
        const copy = res.clone()
        if (url.pathname === '/' || url.pathname.endsWith('.html')) {
          caches.open(CACHE).then((c) => c.put(req, copy))
        }
        return res
      })
      .catch(() => caches.match(req).then((hit) => hit || caches.match('/index.html'))),
  )
})
