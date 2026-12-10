// ============================================================================
// FICHEIRO: sw.js — O SERVICE WORKER ("o porteiro")
// Guarda os ficheiros da app no telemóvel para abrir depressa e funcionar
// mesmo sem rede. Quando se publica uma versão nova, muda-se o número da
// VERSAO abaixo e o porteiro troca os ficheiros guardados.
// ============================================================================
const VERSAO = 'barbearia-v10';
const FICHEIROS = ['./', './index.html', './estilos.css', './app.js', './dados.js', './manifest.webmanifest',
  './icones/logo.png', './icones/icone-192.png', './icones/icone-512.png', './icones/apple-touch-icon.png'];

self.addEventListener('install', (ev) => {
  ev.waitUntil(caches.open(VERSAO).then((c) => c.addAll(FICHEIROS)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (ev) => {
  ev.waitUntil(caches.keys().then((nomes) => Promise.all(nomes.filter((n) => n !== VERSAO).map((n) => caches.delete(n)))).then(() => self.clients.claim()));
});
// Rede primeiro (para apanhar versões novas); se falhar, o que está guardado.
self.addEventListener('fetch', (ev) => {
  if (ev.request.method !== 'GET') return;
  const url = new URL(ev.request.url);
  if (url.origin !== self.location.origin) return; // fontes do Google etc.: deixa o browser tratar
  ev.respondWith(
    fetch(ev.request).then((resp) => {
      const copia = resp.clone(); caches.open(VERSAO).then((c) => c.put(ev.request, copia)); return resp;
    }).catch(() => caches.match(ev.request).then((r) => r || caches.match('./index.html')))
  );
});
