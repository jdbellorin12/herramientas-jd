// La app abre al instante y sin conexión. Al publicar cualquier cambio, sube el número de CACHE: si no, no llega a los aparatos.
const CACHE = 'ocio-v4';
const LISTA = ['./', 'estilo.css', 'archivo.woff2', 'medicion.js', 'escenas.js', 'datos.js', 'julian-chat.js', 'julian.js', 'app.js', 'manifest.webmanifest', 'icono-180.png', 'icono-192.png'];
self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil(caches.open(CACHE).then(c => c.addAll(LISTA.map(u => new Request(u, { cache: 'reload' }))))); });
// Solo se borran versiones viejas de esta app: la llave (ocio-ajustes), las carátulas (ocio-fotos) y las otras apps no se tocan
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(K => Promise.all(K.filter(k => /^ocio-v\d+$/.test(k) && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;   // GitHub va directo
  e.respondWith(caches.open(CACHE).then(c => c.match(e.request.mode === 'navigate' ? './' : e.request, { ignoreSearch: true })).then(r => r || fetch(e.request)));
});
