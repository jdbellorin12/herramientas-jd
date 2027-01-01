// Uso sin conexión. Lo genera publica.cjs; no se edita a mano.
const BASE = 'transbordo-884ab5d173', CIUDAD = 'transbordo-ciudad-0e7fbe30ed', AVISOS = 'transbordo-avisos';
const LISTA = ["./","andar.js","app.js","autocares.js","autocares.json","avisos-ruta.js","bus3d.js","comparador.js","destinos.js","diario.js","estilo.css","externos.json","flota.js","horario.js","icono3-180.png","icono3-192.png","julian-chat.js","julian.js","lado.json","lib/overpass.woff2","lib/three/loaders/GLTFLoader.js","lib/three/three.module.js","lib/three/utils/BufferGeometryUtils.js","lugares.js","manifest.webmanifest","mapa.js","mapa.json","mapa3d.js","motor.js","plano.js","plano.svg","portales.json","recalcula.js","red.json","rutas-guardadas.js","sonido.js","vivo.js","voyager.js"];
self.addEventListener('install', e => e.waitUntil(caches.open(BASE).then(c => c.addAll(LISTA.map(u => new Request(u, { cache: 'reload' }))))));
self.addEventListener('message', e => { if (e.data === 'ya') self.skipWaiting(); });
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(K => Promise.all(K.filter(k => k.startsWith('transbordo-') && ![BASE, CIUDAD, AVISOS].includes(k)).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const q = e.request, u = new URL(q.url), raiz = new URL('./', self.registration.scope); if (q.method !== 'GET' || u.origin !== raiz.origin || !u.pathname.startsWith(raiz.pathname)) return;
  const f = u.pathname.slice(raiz.pathname.length);
  if (f === 'avisos.json') return e.respondWith(caches.open(AVISOS).then(c => fetch(q).then(r => { if (r.ok) c.put('avisos.json', r.clone()); return r; }).catch(async () => (await c.match('avisos.json')) || Response.error())));
  if (/^(horario\/|paradas\.json|retrasos\.json)/.test(f)) return;
  if (q.mode === 'navigate') return e.respondWith(caches.open(BASE).then(async c => (await c.match('./')) || fetch(q)));
  e.respondWith(caches.open(f.startsWith('avila/') ? CIUDAD : BASE).then(async c => { const g = await c.match(q); if (g) return g; const r = await fetch(q); if (r.status === 200) c.put(q, r.clone()).catch(() => {}); return r; }));
});
