/* Guarda el libro completo en el dispositivo para usarlo sin conexión.
   Responde con lo guardado y, a la vez, busca la versión nueva para la próxima visita. */
const CACHE = 'ingles-desde-0-v1';
const BASE = ['./', 'css/estilos.css', 'js/libro.js', 'js/audio.js', 'js/app.js', 'manifest.webmanifest', 'iconos/icono-180.png', 'iconos/icono-192.png'];
let capitulos = ['datos/indice.js'];
self.LIBRO = { indice: d => d.partes.forEach(p => p.bloques.forEach(b => b.caps.forEach(c => capitulos.push('datos/' + c.id + '.js')))) };
importScripts('datos/indice.js');

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll([...BASE, ...capitulos])).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(ks => Promise.all(ks.filter(k => k.startsWith('ingles-desde-0') && k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  const url = new URL(e.request.url);
  const fuente = /(^|\.)fonts\.(googleapis|gstatic)\.com$/.test(url.hostname);
  if (url.origin !== location.origin && !fuente) return;
  e.respondWith(caches.open(CACHE).then(async c => {
    const guardado = await c.match(e.request, { ignoreSearch: url.origin === location.origin });
    const red = fetch(e.request).then(r => { if (r.ok) c.put(e.request, r.clone()); return r; });
    if (guardado) { e.waitUntil(red.catch(() => {})); return guardado; }
    return red;
  }));
});
