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
  ev.respondWith((async () => {
    const c = await caches.open(VERSAO);
    const guardado = (await c.match(ev.request)) || (ev.request.mode === 'navigate' ? await c.match('./index.html') : null);
    // 'no-cache': pergunta sempre ao servidor se há versão nova (o GitHub Pages deixa o browser
    // reutilizar os ficheiros 10 minutos; sem isto, as atualizações demoravam a chegar)
    const rede = fetch(ev.request, { cache: 'no-cache' }).then((resp) => { if (resp && resp.ok) c.put(ev.request, resp.clone()); return resp; });
    if (!guardado) return rede.catch(() => c.match('./index.html'));
    // Há cópia guardada: dá-se à rede 2,5 s. Em chamada, ou com rede fraca, o pedido pode ficar
    // pendurado sem falhar; passado esse tempo abre-se com o que está no telemóvel e a rede,
    // se responder mais tarde, só atualiza a cópia para a próxima vez.
    if (Date.now() < redeLentaAte) { rede.catch(() => {}); return guardado; }   // já vimos que está pendurada: não se espera outra vez
    try { return await comTempo(rede, 2500); } catch (e) { redeLentaAte = Date.now() + 8000; rede.catch(() => {}); return guardado; }
  })());
});
let redeLentaAte = 0;   // até quando se assume que a rede está pendurada
function comTempo(p, ms) {
  return new Promise((resolve, reject) => {
    const t = setTimeout(() => reject(new Error('sem resposta a tempo')), ms);
    p.then((v) => { clearTimeout(t); resolve(v); }, (e) => { clearTimeout(t); reject(e); });
  });
}

// --- Notificações (lembretes das despesas) ----------------------------------
// O envio diário (GitHub Actions, ferramentas/enviar-lembretes.mjs) manda um JSON:
// { titulo, corpo, url, tag }. Aqui só se mostra.
self.addEventListener('push', (ev) => {
  let d = {};
  try { d = ev.data ? ev.data.json() : {}; } catch (e) { d = { corpo: ev.data ? ev.data.text() : '' }; }
  const titulo = d.titulo || 'Barbearia dos Redondos';
  ev.waitUntil(self.registration.showNotification(titulo, {
    body: d.corpo || 'Tens lembretes por tratar.',
    icon: './icones/icone-192.png', badge: './icones/icone-192.png',
    tag: d.tag || 'lembretes', renotify: true, data: { url: d.url || './' },
  }));
});
// Tocar na notificação abre (ou traz para a frente) a app
self.addEventListener('notificationclick', (ev) => {
  ev.notification.close();
  const alvo = new URL((ev.notification.data && ev.notification.data.url) || './', self.location.href).href;
  ev.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((lista) => {
    const aberta = lista.find((c) => c.url.startsWith(self.registration.scope));
    if (aberta) { aberta.focus(); if ('navigate' in aberta && aberta.url !== alvo) aberta.navigate(alvo).catch(() => {}); return; }
    return self.clients.openWindow(alvo);
  }));
});
