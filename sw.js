const CACHE = 'mis-carreras-v104';
const BASE = self.registration.scope;

self.addEventListener('install', (evento) => {
  evento.waitUntil(
    caches
      .open(CACHE)
      .then((c) => c.addAll([BASE, BASE + 'index.html', BASE + 'manifest.webmanifest', BASE + 'icono-192.png', BASE + 'logo.png', BASE + 'rutero-wordmark.png', BASE + 'rutero-wordmark-oscuro.png', BASE + 'outfit-latin.woff2', BASE + 'outfit-latin-ext.woff2', BASE + 'favicon-32.png', BASE + 'apple-touch-icon.png']))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (evento) => {
  evento.waitUntil(
    caches
      .keys()
      .then((claves) => Promise.all(claves.filter((k) => k !== CACHE && k !== 'rutero-mapa-v1').map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (evento) => {
  const req = evento.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  const esNavegacion = req.mode === 'navigate' || url.pathname.endsWith('/') || url.pathname.endsWith('index.html');
  // Los JSON del mapa no se guardan acá (tienen su propia copia en la app) y nunca
  // se responde con el index.html: si fallan, que falle el JSON y la app lo avise.
  const esJson = url.pathname.endsWith('.json');
  if (esJson) {
    evento.respondWith(fetch(req).catch(() => new Response('{"error":"sin conexion"}', { status: 503, headers: { 'Content-Type': 'application/json' } })));
    return;
  }
  // Los datos del repo (datos/valores_netos.csv) van siempre a la red primero: si la
  // lista cambia en GitHub, la app tiene que verla, no quedarse con la copia vieja.
  const esDato = url.pathname.indexOf('/datos/') >= 0;
  if (esDato) {
    evento.respondWith(
      fetch(req)
        .then((res) => {
          if (res && res.ok) {
            const copia = res.clone();
            caches.open(CACHE).then((c) => c.put(req, copia));
          }
          return res;
        })
        .catch(() => caches.match(req)),
    );
    return;
  }
  if (esNavegacion) {
    evento.respondWith(
      fetch(req, { cache: 'reload' })
        .then((res) => {
          const copia = res.clone();
          caches.open(CACHE).then((c) => c.put(req, copia));
          return res;
        })
        .catch(() => caches.match(req).then((hit) => hit || caches.match(BASE + 'index.html'))),
    );
    return;
  }

  evento.respondWith(
    caches.match(req).then((hit) => {
      if (hit) return hit;
      return fetch(req)
        .then((res) => {
          const copia = res.clone();
          caches.open(CACHE).then((c) => c.put(req, copia));
          return res;
        })
        .catch(() => caches.match(BASE + 'index.html'));
    }),
  );
});
