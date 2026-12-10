// ============================================================================
// FICHEIRO: sw.js — O SERVICE WORKER ("o porteiro")
// Guarda os ficheiros da app no telemóvel para abrir depressa e funcionar
// mesmo sem rede. Quando se publica uma versão nova, muda-se o número da
// VERSAO abaixo e o porteiro troca os ficheiros guardados.
// ============================================================================
const VERSAO = 'barbearia-v27';
const FICHEIROS = ['./', './index.html', './estilos.css', './app.js', './dados.js', './config.js', './sincronizacao.js', './manifest.webmanifest',
  './icones/logo.png', './icones/espaco-bruno.png', './icones/icone-192.png', './icones/icone-512.png', './icones/apple-touch-icon.png'];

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
  if (url.host === 'cdn.jsdelivr.net') {
    // a biblioteca do Supabase: guarda-se uma vez e serve-se do telemóvel (abre sem rede)
    ev.respondWith(caches.open(VERSAO).then((c) => c.match(ev.request).then((r) => r || fetch(ev.request).then((resp) => { c.put(ev.request, resp.clone()); return resp; }))));
    return;
  }
  if (url.origin !== self.location.origin) return; // o Supabase e o resto: deixa o browser tratar
  ev.respondWith(
    // 'no-cache': pergunta sempre ao servidor se há versão nova (o GitHub Pages deixa o browser
    // reutilizar os ficheiros 10 minutos; sem isto, as atualizações demoravam a chegar)
    fetch(ev.request, { cache: 'no-cache' }).then((resp) => {
      const copia = resp.clone(); caches.open(VERSAO).then((c) => c.put(ev.request, copia)); return resp;
    }).catch(() => caches.match(ev.request).then((r) => r || caches.match('./index.html')))
  );
});
