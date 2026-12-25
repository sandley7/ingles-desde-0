/* Guarda el libro completo en el dispositivo para usarlo sin conexión.
   - datos/: se sirven siempre de la copia guardada. convertir.py cambia DATOS cuando el contenido cambia,
     y entonces se descarga un juego completo nuevo que entra en uso al cerrar y volver a abrir el libro.
   - Lo demás: responde con lo guardado y, a la vez, busca la versión nueva para la próxima visita. */
const DATOS = '80dcd7767c';
const CACHE = 'ingles-desde-0-' + DATOS;
const BASE = ['./', 'index.html', 'css/estilos.css', 'js/libro.js', 'js/audio.js', 'js/app.js', 'manifest.webmanifest', 'iconos/icono-180.png', 'iconos/icono-192.png'];
const FUENTES = 'https://fonts.googleapis.com/css2?family=Archivo:wdth,wght@62..125,100..900&family=Literata:ital,opsz,wght@0,7..72,400..700;1,7..72,400..700&display=swap';
const datos = ['datos/indice.js'];
self.LIBRO = { indice: d => d.partes.forEach(p => p.bloques.forEach(b => b.caps.forEach(c => datos.push('datos/' + c.id + '.js')))) };
importScripts('datos/indice.js');

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(async c => {
    await c.addAll([...BASE, ...datos].map(u => new Request(u, { cache: 'reload' })));
    /* Sin las tipografías el libro funciona igual, así que si fallan no se detiene la instalación. */
    try {
      const css = await fetch(FUENTES), texto = await css.clone().text();
      await c.put(FUENTES, css);
      await c.addAll([...texto.matchAll(/\/\* latin \*\/[^}]*?url\(([^)]+)\)/g)].map(m => m[1]));
    } catch { /* se guardarán en la próxima visita */ }
  }));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('ingles-desde-0') && k !== CACHE).map(k => caches.delete(k)))));
});
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  const url = new URL(e.request.url), propio = url.origin === location.origin;
  if (!propio && !/^fonts\.(googleapis|gstatic)\.com$/.test(url.hostname)) return;
  const clave = propio ? url.origin + url.pathname : url.href;
  const fijo = propio ? url.pathname.includes('/datos/') : url.hostname === 'fonts.gstatic.com';
  const cache = caches.open(CACHE);
  const guardado = cache.then(c => c.match(clave, { ignoreVary: true }));
  const red = guardado.then(g => g && fijo ? null : fetch(e.request));
  e.waitUntil(red.then(async r => {
    if (!r || !r.ok) return;
    const copia = r.clone();
    await (await cache).put(clave, copia);
  }).catch(() => {}));
  e.respondWith(guardado.then(g => g || red));
});
