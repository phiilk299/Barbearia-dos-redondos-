// ============================================================================
// FICHEIRO: app.js — A APP DA AGENDA (ecrãs, marcações, menus)
// ============================================================================
// Como está organizado:
//   1) ajudas (datas, texto, ícones)
//   2) folha (o painel que sobe do fundo), diálogo e toast
//   3) os ecrãs: Agenda, Clientes, Serviços, Compras, Stock, Em falta, Definições
//   4) o formulário de marcar / editar marcação
//   5) arranque (navegação, relógio, instalação)
// Os dados vivem em dados.js (Dados.estado). Depois de mexer neles chama-se
// Dados.guardar() e a app redesenha o ecrã atual.
// ============================================================================

(() => {
  const E = () => Dados.estado;
  const $ = (sel, raiz = document) => raiz.querySelector(sel);
  const ui = { pagina: 'agenda', vista: 'dia', data: Dados.hoje(), filtro: 'todos', pesquisa: '', pesquisaStock: '' };
  let arr = null;   // marcação a ser arrastada na agenda (ver mais abaixo)
  let modoScrub = false;
  // escala da agenda: altura de 15 minutos em px (pinçar na agenda muda-a); fica só neste telemóvel
  const ESCALA_MIN = 7, ESCALA_MAX = 44, ESCALA_LOCAL = 'barbearia.escala.v1';
  let escala = 22; try { escala = Math.min(ESCALA_MAX, Math.max(ESCALA_MIN, parseFloat(localStorage.getItem(ESCALA_LOCAL)) || 22)); } catch (e) { /* ignora */ }
  function aplicarEscala(px) {
    escala = Math.min(ESCALA_MAX, Math.max(ESCALA_MIN, px));
    document.documentElement.style.setProperty('--alt-slot', `${escala.toFixed(2)}px`);
    document.documentElement.dataset.escala = escala < 13 ? 'pequena' : escala < 18 ? 'media' : 'normal';
  }
  aplicarEscala(escala);   // modo scroll da data (ver scrubber, mais abaixo); declarado aqui porque desenhar() o lê

  // ---------------------------------------------------------------- 1) ajudas
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const hm = (min) => `${Dados.pad(Math.floor(min / 60))}:${Dados.pad(min % 60)}`;
  const DIAS = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];
  const DIAS_C = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
  const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
  const MESES_L = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];
  const dataObj = (iso) => { const [a, m, d] = iso.split('-').map(Number); return new Date(a, m - 1, d); };
  const dataBonita = (iso) => { const d = dataObj(iso); return `${d.getDate()} ${MESES[d.getMonth()]}${d.getFullYear() !== new Date().getFullYear() ? ' ' + d.getFullYear() : ''}`; };
  const diaSemana = (iso) => DIAS[dataObj(iso).getDay()];
  const agoraMin = () => { const d = new Date(); return d.getHours() * 60 + d.getMinutes(); };
  const euros = (n) => (Number(n) || 0).toLocaleString('pt-PT', { style: 'currency', currency: 'EUR' });
  const iniciais = (nome) => nome.trim().split(/\s+/).slice(0, 2).map((p) => p[0] || '').join('').toUpperCase();
  const normal = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  const porId = (lista, id) => lista.find((x) => x.id === id);
  const barbeiro = (id) => porId(E().barbeiros, id);
  const servico = (id) => porId(E().servicos, id);
  const cliente = (id) => porId(E().clientes, id);
  const barbeirosAtivos = () => E().barbeiros.filter((b) => b.ativo !== false);
  const nomeCliente = (m) => (cliente(m.clienteId) || {}).nome || m.clienteNome || 'Cliente';
  const nomeServico = (m) => (servico(m.servicoId) || {}).nome || 'Serviço';

  const I = {
    agenda: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/></svg>',
    clientes: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/></svg>',
    servicos: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="6" cy="6" r="3"/><circle cx="6" cy="18" r="3"/><path d="M20 4 8.12 15.88M14.47 14.48 20 20M8.12 8.12 12 12"/></svg>',
    mais: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 6h16M4 12h16M4 18h16"/></svg>',
    mais_: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>',
    seta_e: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m15 18-6-6 6-6"/></svg>',
    seta_d: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m9 18 6-6-6-6"/></svg>',
    lupa: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>',
    fechar: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M18 6 6 18M6 6l12 12"/></svg>',
    tel: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6A19.79 19.79 0 0 1 2.12 4.18 2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.13.96.36 1.9.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.91.34 1.85.57 2.81.7A2 2 0 0 1 22 16.92z"/></svg>',
    carrinho: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="9" cy="21" r="1"/><circle cx="20" cy="21" r="1"/><path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6"/></svg>',
    caixa: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/><path d="m3.27 6.96 8.73 5.05 8.73-5.05M12 22.08V12"/></svg>',
    alerta: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><path d="M12 9v4M12 17h.01"/></svg>',
    euro: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17 6.5A7 7 0 0 0 6.3 9M17 17.5A7 7 0 0 1 6.3 15"/><path d="M3 10.5h10M3 13.5h10"/></svg>',
    def: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>',
    tesoura: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="6" cy="6" r="3"/><circle cx="6" cy="18" r="3"/><path d="M20 4 8.12 15.88M14.47 14.48 20 20M8.12 8.12 12 12"/></svg>',
    sino: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.7 21a2 2 0 0 1-3.4 0"/></svg>',
    recibo: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 3h14v18l-2.5-1.5L14 21l-2-1.5L10 21l-2.5-1.5L5 21z"/><path d="M9 8h6M9 12h6M9 16h3"/></svg>',
    lixo: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18M8 6V4a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v2M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/></svg>',
    check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5"/></svg>',
  };

  // ------------------------------------------- 2) folha, diálogo, toast
  const folha = $('#folha');
  function abrirFolha(titulo, html, aoAbrir) {
    if (modoScrub) sairModoScrub();   // abrir o menu, uma marcação ou um formulário sai do modo scroll
    folha.innerHTML = `<div class="fundo" data-acao="fechar-folha"></div>
      <div class="caixa" role="dialog" aria-modal="true" aria-label="${esc(titulo)}">
        <div class="pega"></div>
        <div class="cab"><h2>${esc(titulo)}</h2><button class="botao-icone" data-acao="fechar-folha" aria-label="Fechar">${I.fechar}</button></div>
        <div class="conteudo">${html}</div>
      </div>`;
    folha.classList.add('aberta');
    arrastarParaFechar($('.caixa', folha), $('.conteudo', folha));
    if (aoAbrir) aoAbrir(folha);
  }
  // Puxar a folha para baixo fecha-a (como no iPhone). Só quando o conteúdo está no topo,
  // para não lutar com o scroll de dentro.
  function arrastarParaFechar(caixa, conteudo) {
    let y0 = null, dy = 0, aArrastar = false;
    caixa.addEventListener('touchstart', (ev) => {
      if (ev.touches.length !== 1) return;
      const noTopo = conteudo.scrollTop <= 0;
      const naPega = !ev.target.closest('.conteudo');
      if (!noTopo && !naPega) { y0 = null; return; }
      if (ev.target.closest('input, textarea, select')) { y0 = null; return; }
      y0 = ev.touches[0].clientY; dy = 0; aArrastar = false;
    }, { passive: true });
    caixa.addEventListener('touchmove', (ev) => {
      if (y0 === null) return;
      dy = ev.touches[0].clientY - y0;
      if (dy > 6 && (conteudo.scrollTop <= 0 || aArrastar)) {
        aArrastar = true; caixa.style.transition = 'none'; caixa.style.transform = `translateY(${dy}px)`;
        if (ev.cancelable) ev.preventDefault();
      }
    }, { passive: false });
    const largar = () => {
      if (y0 === null) return;
      if (aArrastar && dy > 90) {
        caixa.style.transition = 'transform .18s ease-in'; caixa.style.transform = 'translateY(110%)';
        setTimeout(fecharFolha, 170);
      } else { caixa.style.transition = 'transform .2s ease-out'; caixa.style.transform = ''; }
      y0 = null; aArrastar = false;
    };
    caixa.addEventListener('touchend', largar); caixa.addEventListener('touchcancel', largar);
  }
  function fecharFolha() { folha.classList.remove('aberta'); folha.innerHTML = ''; }

  const dialogoEl = $('#dialogo');
  function dialogo({ titulo, texto, html, botoes }) {
    return new Promise((resolve) => {
      dialogoEl.innerHTML = `<div class="caixa" role="alertdialog"><h3>${esc(titulo)}</h3>${texto ? `<p>${esc(texto)}</p>` : (html || '')}
        <div class="acoes">${botoes.map((b, i) => `<button class="botao ${b.classe || ''}" data-i="${i}">${esc(b.texto)}</button>`).join('')}</div></div>`;
      dialogoEl.classList.add('aberto');
      dialogoEl.onclick = (ev) => {
        const b = ev.target.closest('button[data-i]');
        if (!b && ev.target !== dialogoEl) return;
        dialogoEl.classList.remove('aberto'); dialogoEl.innerHTML = '';
        resolve(b ? botoes[Number(b.dataset.i)].valor : null);
      };
    });
  }
  const confirmar = (titulo, texto, textoSim = 'Sim', perigo = false) =>
    dialogo({ titulo, texto, botoes: [{ texto: 'Cancelar', valor: false }, { texto: textoSim, valor: true, classe: perigo ? 'perigo' : 'primario' }] });

  let toastTimer;
  function toast(msg) {
    const t = $('#toast'); t.textContent = msg; t.classList.add('ver');
    clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('ver'), 2200);
  }

  // ------------------------------------------- 3) ecrãs
  const ecra = $('#ecra');
  function desenhar() {
    if (arr && arr.ativo) { clearTimeout(arr.timer); arr = null; }
    const paginas = { agenda: ecraAgenda, clientes: ecraClientes, servicos: ecraServicos, compras: ecraCompras, stock: ecraStock, falta: ecraFalta, faturacao: ecraFaturacao, despesas: ecraDespesas, definicoes: ecraDefinicoes, entrar: ecraEntrar };
    ecra.innerHTML = (paginas[ui.pagina] || ecraAgenda)();
    const falta = contarEmFalta();
    const badge = $('.topo .logo .badge');
    badge.textContent = falta; badge.classList.toggle('oculto', falta === 0);
    desenharTopo();
    $('#fab').classList.toggle('oculto', ui.pagina !== 'agenda' && ui.pagina !== 'clientes');
    atualizarFabLembretes();
    if (ui.pagina === 'entrar') { const i = $('#e-email'); if (i && !i.value) setTimeout(() => i.focus(), 100); }
    if (ui.pagina === 'agenda') { medirNav(); rolarParaAgora(); }
    if (modoScrub) { if (ui.pagina === 'agenda' && ui.vista === 'dia') { const d = $('.dia-nav .data'); if (d) d.classList.add('a-esfregar'); } else sairModoScrub(); }
    const diag = $('#diag');
    if (diag) {
      const sonda = document.createElement('div'); sonda.style.cssText = 'position:fixed;left:0;bottom:0;padding-bottom:env(safe-area-inset-bottom);padding-top:env(safe-area-inset-top);visibility:hidden';
      document.body.appendChild(sonda); const cs = getComputedStyle(sonda); const sb = cs.paddingBottom, st = cs.paddingTop; sonda.remove();
      const vv = window.visualViewport ? Math.round(window.visualViewport.height) : '-';
      diag.textContent = `v68 · ecrã ${screen.width}×${screen.height} · janela ${window.innerWidth}×${window.innerHeight} · visual ${vv} · doc ${document.documentElement.clientHeight} · app ${$('#app').offsetHeight} · safe topo ${st} fundo ${sb} · ${navigator.standalone ? 'instalada' : 'browser'} · ${window.matchMedia('(display-mode: standalone)').matches ? 'standalone' : 'não standalone'}`;
    }
  }
  function desenharTopo() {
    const d = E().definicoes;
    $('.topo h1 button').innerHTML = `${esc(d.nome)}<span class="sub">${ui.pagina === 'agenda' ? 'Agenda' : tituloPagina()}</span>`;
    const logo = $('.topo .logo');
    const pessoal = Sinc.ativo && Sinc.espaco !== 'barbearia';
    logo.classList.toggle('pessoal', pessoal);
    const atual = $('img, .inicial', logo);
    // agenda pessoal: o símbolo dela (icones/espaco-<nome>.png, ou a imagem das definições);
    // se não houver imagem, a inicial do nome num círculo verde
    const src = pessoal ? (d.logo || `./icones/espaco-${encodeURIComponent(Sinc.espaco)}.png`) : './icones/logo.png';
    const inicial = (d.nome || '?').trim().charAt(0).toUpperCase();
    const mostrarInicial = () => { const a = $('img, .inicial', logo); if (a && a.classList.contains('inicial') && a.textContent === inicial) return; if (a) a.remove(); logo.insertAdjacentHTML('afterbegin', `<span class="inicial">${esc(inicial)}</span>`); };
    if (pessoal && ui.semSimbolo === src) mostrarInicial();
    else if (!atual || atual.tagName !== 'IMG' || atual.getAttribute('src') !== src) {
      if (atual) atual.remove();
      const img = document.createElement('img'); img.alt = ''; img.src = src;
      if (pessoal) img.onerror = () => { ui.semSimbolo = src; mostrarInicial(); };
      logo.prepend(img);
    }
    aplicarLuzes();
  }
  function aplicarLuzes() {
    const l = E().definicoes.luzes || {};
    document.documentElement.dataset.luzForca = l.forca || 'fracas';
    document.documentElement.dataset.luzCor = l.cor || 'vermelho-azul';
  }
  const tituloPagina = () => ({ clientes: 'Clientes', servicos: 'Serviços', compras: 'Compras', stock: 'Stock', falta: 'Em falta', faturacao: 'Faturação', despesas: 'Despesas mensais', definicoes: 'Definições', entrar: 'Entrar' }[ui.pagina] || '');
  function ecraEntrar() {
    return `<div class="pagina" style="padding-top:40px">
      <div class="cartao" style="max-width:420px;margin:0 auto">
        <h2 style="font-size:26px;margin-bottom:6px">Entrar</h2>
        <p style="margin:0 0 18px;color:var(--texto-2);font-size:14px">A agenda é partilhada pelos três. Entra com o email e a password da barbearia; fica guardado neste telemóvel.</p>
        <form id="f-entrar">
          <div class="campo"><label for="e-email">Email</label><input id="e-email" type="email" autocomplete="username" inputmode="email" autocapitalize="off" required value="${esc(ui.emailEntrar || '')}"></div>
          <div class="campo"><label for="e-pass">Password</label><input id="e-pass" type="password" autocomplete="current-password" required></div>
          <div id="e-erro" class="aviso-caixa oculto"></div>
          <button type="submit" class="botao primario largo" id="e-botao">Entrar</button>
        </form>
      </div>
    </div>`;
  }
  async function entrar(email, pass) {
    const b = $('#e-botao'), erro = $('#e-erro');
    b.disabled = true; b.textContent = 'A entrar…'; erro.classList.add('oculto');
    try {
      await Sinc.entrar(email, pass);
      await Sinc.arrancar();
      arrumar();
      ui.pagina = 'agenda'; ui.data = Dados.hoje(); ui.jaRolou = false; desenhar(); toast('Agenda ligada');
    } catch (e) {
      const msg = /invalid login|invalid_credentials/i.test(e.message || '') ? 'Email ou password errados.' : /fetch|network/i.test(e.message || '') ? 'Sem ligação à internet.' : `Não deu: ${e.message || e}`;
      erro.textContent = msg; erro.classList.remove('oculto'); b.disabled = false; b.textContent = 'Entrar';
    }
  }
  function ir(pagina) { if (modoScrub) sairModoScrub(); ui.pagina = pagina; fecharFolha(); desenhar(); ecra.scrollTop = 0; }

  // --- Agenda ---------------------------------------------------------------
  const marcacoesDoDia = (data) => E().marcacoes.filter((m) => m.data === data).sort((a, b) => a.inicio - b.inicio);
  // Vista do mês: um calendário com o número de marcações por dia. Tocar num dia abre-o.
  function ecraMes() {
    const d = E().definicoes, hoje = Dados.hoje();
    const base = dataObj(ui.data); const ano = base.getFullYear(), mes = base.getMonth();
    const primeiro = new Date(ano, mes, 1), nDias = new Date(ano, mes + 1, 0).getDate();
    const desloc = (primeiro.getDay() + 6) % 7;   // semana a começar à segunda
    const barbs = barbeirosAtivos();
    const porDia = {};
    E().marcacoes.forEach((m) => { if (ui.filtro !== 'todos' && m.barbeiroId !== ui.filtro) return; if (m.estado === 'faltou') return; (porDia[m.data] = porDia[m.data] || []).push(m); });
    const celulas = [];
    for (let i = 0; i < desloc; i++) celulas.push('<span class="dia-mes fora"></span>');
    for (let dia = 1; dia <= nDias; dia++) {
      const iso = Dados.dataISO(new Date(ano, mes, dia)); const dow = new Date(ano, mes, dia).getDay();
      const lista = porDia[iso] || []; const fer = Dados.feriado(iso);
      const cores = []; barbs.forEach((b) => { if (lista.some((m) => m.barbeiroId === b.id) && cores.length < 4) cores.push(b.cor); });
      const cls = ['dia-mes', iso === hoje ? 'hoje' : '', iso === ui.data ? 'sel' : '', d.diasFechados.includes(dow) ? 'fechado' : '', fer ? 'feriado' : '', iso < hoje ? 'passado' : ''].filter(Boolean).join(' ');
      celulas.push(`<button class="${cls}" data-acao="ir-dia" data-data="${iso}" aria-label="${dia} ${MESES_L[mes]}${fer ? ', ' + esc(fer) : ''}${lista.length ? ', ' + lista.length + ' marcações' : ''}">
        <span class="num">${dia}</span>${lista.length ? `<span class="qtd">${lista.length}</span>` : ''}
        <span class="pontos">${cores.map((c) => `<i style="background:${c}"></i>`).join('')}</span></button>`);
    }
    const feriados = []; for (let dia = 1; dia <= nDias; dia++) { const iso = Dados.dataISO(new Date(ano, mes, dia)); const f = Dados.feriado(iso); if (f) feriados.push(`${dia} · ${f}`); }
    const total = Object.keys(porDia).filter((k) => k.startsWith(`${ano}-${Dados.pad(mes + 1)}`)).reduce((s, k) => s + porDia[k].length, 0);
    return `
      <div class="dia-nav">
        <button class="botao-icone" data-acao="mes" data-n="-1" aria-label="Mês anterior">${I.seta_e}</button>
        <div class="data"><button data-acao="vista" data-v="dia"><strong>${MESES_L[mes]} ${ano}</strong><span>${total} marcaç${total === 1 ? 'ão' : 'ões'} <i>·</i> toca num dia</span></button></div>
        <button class="botao-icone" data-acao="mes" data-n="1" aria-label="Mês seguinte">${I.seta_d}</button>
      </div>
      <div class="linha-mostrar">
        <label class="seletor-mostrar" aria-label="Quem mostrar"><select data-mostrar>
          <option value="todos" ${ui.filtro === 'todos' ? 'selected' : ''}>Todos</option>
          ${barbs.map((b) => `<option value="${b.id}" ${ui.filtro === b.id ? 'selected' : ''}>${esc(b.nome)}${d.euSou === b.id ? ' (eu)' : ''}</option>`).join('')}
        </select></label>
        <span style="display:flex;gap:8px"><button class="voltar-hoje" data-acao="hoje">Hoje</button><button class="voltar-hoje" data-acao="vista" data-v="dia">Ver dia</button></span>
      </div>
      <div class="mes">
        <div class="mes-sem">${['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'].map((s) => `<span>${s}</span>`).join('')}</div>
        <div class="mes-grelha">${celulas.join('')}</div>
        ${feriados.length ? `<div class="mes-feriados">Feriados: ${feriados.map(esc).join(' · ')}</div>` : ''}
        <div class="mes-dica">Pinça para fora para voltar ao dia · desliza para mudar de mês</div>
      </div>`;
  }

  // Marcações que se sobrepõem no tempo (na mesma coluna) são postas lado a lado: cada uma recebe
  // uma faixa, e o grupo de sobrepostas sabe quantas faixas tem. Devolve [{ m, faixa, faixas }].
  function comFaixas(lista) {
    const ms = [...lista].sort((a, b) => a.inicio - b.inicio || b.duracao - a.duracao);
    const saida = []; let grupo = [], fimGrupo = -1, fimFaixas = [];
    const fecharGrupo = () => { grupo.forEach((x) => { x.faixas = fimFaixas.length; }); saida.push(...grupo); grupo = []; fimFaixas = []; fimGrupo = -1; };
    ms.forEach((m) => {
      if (grupo.length && m.inicio >= fimGrupo) fecharGrupo();
      let faixa = fimFaixas.findIndex((fim) => fim <= m.inicio);
      if (faixa < 0) { faixa = fimFaixas.length; fimFaixas.push(0); }
      fimFaixas[faixa] = m.inicio + m.duracao;
      fimGrupo = Math.max(fimGrupo, m.inicio + m.duracao);
      grupo.push({ m, faixa, faixas: 1 });
    });
    if (grupo.length) fecharGrupo();
    return saida;
  }
  function ecraAgenda() {
    if (ui.vista === 'mes') return ecraMes();
    const d = E().definicoes;
    const data = ui.data, hoje = Dados.hoje();
    const dia = dataObj(data).getDay();
    const fechado = d.diasFechados.includes(dia);
    const todas = marcacoesDoDia(data);
    const barbs = barbeirosAtivos();
    const visiveis = ui.filtro === 'todos' ? barbs : barbs.filter((b) => b.id === ui.filtro);
    const slots = (d.fecho - d.abertura) / 15;
    const altura = `calc(var(--alt-slot) * ${slots})`;
    const horas = [];
    for (let h = Math.ceil(d.abertura / 60); h * 60 <= d.fecho; h++) horas.push(h);
    const posicao = (min) => `calc(var(--alt-slot) * ${(min - d.abertura) / 15})`;

    const feriado = Dados.feriado(data);

    return `
      <div class="dia-nav">
        <button class="botao-icone" data-acao="dia" data-n="-1" aria-label="Dia anterior">${I.seta_e}</button>
        <div class="data"><button data-acao="escolher-data" id="titulo-dia">${tituloDia(data)}</button></div>
        <button class="botao-icone" data-acao="dia" data-n="1" aria-label="Dia seguinte">${I.seta_d}</button>
      </div>
      <div id="dia-corpo">
      <div class="linha-mostrar">
        <label class="seletor-mostrar" aria-label="Quem mostrar"><select data-mostrar>
          <option value="todos" ${ui.filtro === 'todos' ? 'selected' : ''}>Todos</option>
          ${barbs.map((b) => `<option value="${b.id}" ${ui.filtro === b.id ? 'selected' : ''}>${esc(b.nome)}${d.euSou === b.id ? ' (eu)' : ''}</option>`).join('')}
        </select></label>
        ${data !== hoje ? `<button class="voltar-hoje" data-acao="hoje">Voltar a hoje</button>` : ''}
      </div>
      ${barbs.length === 0 ? `<div class="vazio">${I.clientes}<div>Ainda não há barbeiros.<br>Adiciona-os em <button class="botao pequeno" data-acao="ir" data-pagina="definicoes" style="margin-top:8px">Definições</button></div></div>` : `
      <div class="agenda">
        <div class="cabecalho-colunas">
          ${visiveis.map((b) => { const n = todas.filter((m) => m.barbeiroId === b.id).length; return `<button class="col" data-acao="filtro" data-id="${ui.filtro === b.id ? 'todos' : b.id}" aria-label="${ui.filtro === b.id ? 'Ver todos os barbeiros' : 'Ver só ' + esc(b.nome)}"><span class="ponto" style="background:${b.cor};color:${b.cor}"></span>${esc(b.nome)}${d.euSou === b.id ? ' <small style="display:inline;color:var(--texto-3)">(eu)</small>' : ''}<small>${n} marcaç${n === 1 ? 'ão' : 'ões'}</small></button>`; }).join('')}
        </div>
        <div class="grelha" style="height:${altura}">
          <div class="horas">${horas.map((h) => `<div style="top:${posicao(h * 60)}">${Dados.pad(h)}:00</div>`).join('')}</div>
          <div class="colunas">
            ${visiveis.map((b) => `<div class="coluna ${fechado ? 'fechado' : ''} ${feriado ? 'feriado' : ''}" data-acao="coluna" data-id="${b.id}">
              ${comFaixas(todas.filter((m) => m.barbeiroId === b.id)).map(({ m, faixa, faixas }) => {
                const passado = data < hoje || (data === hoje && m.inicio + m.duracao < agoraMin());
                const estreita = faixas > 1;
                const comServico = !estreita && (m.duracao >= 45 || (m.duracao >= 20 && nomeCliente(m).length <= 14));
                // marcações sobrepostas ficam lado a lado, cada uma na sua faixa, em vez de uma em cima da outra
                const lado = estreita ? `left:calc(${(faixa / faixas * 100).toFixed(2)}% + 3px);right:auto;width:calc(${(100 / faixas).toFixed(2)}% - ${faixa === faixas - 1 ? 6 : 4}px);` : '';
                return `<button class="marc ${m.estado} ${passado && m.estado === 'marcado' ? 'passado' : ''} ${m.duracao >= 30 ? 'longa' : 'curta'} ${estreita ? 'estreita' : ''} ${comServico ? '' : 'so-nome'}" style="--cor:${b.cor};--slots:${m.duracao / 15};top:${posicao(m.inicio)};height:calc(var(--alt-slot) * ${m.duracao / 15} - 2px);${lado}" data-acao="abrir-marcacao" data-id="${m.id}" aria-label="${hm(m.inicio)} ${esc(nomeCliente(m))}">
                  <span class="n">${esc(nomeCliente(m))}</span>
                  ${comServico ? `<span class="s">${esc(nomeServico(m))}${m.nota ? ' · ' + esc(m.nota) : ''}</span>` : ''}
                </button>`;
              }).join('')}
            </div>`).join('')}
          </div>
          ${data === hoje && agoraMin() >= d.abertura && agoraMin() <= d.fecho ? `<div class="agora" id="linha-agora" style="top:${posicao(agoraMin())}"></div>` : ''}
        </div>
        <p class="vazio" style="padding:14px;font-size:13px">Toca num espaço livre para marcar à hora certa. Toca numa marcação para ver, editar ou dar como feita.</p>
      </div>`}
      </div>`;
  }
  function tituloDia(data) {
    const hoje = Dados.hoje(), fechado = E().definicoes.diasFechados.includes(dataObj(data).getDay()), feriado = Dados.feriado(data);
    const etiqueta = data === hoje ? '<span class="hoje-tag">Hoje</span>' : data === Dados.somaDias(hoje, 1) ? 'Amanhã' : data === Dados.somaDias(hoje, -1) ? 'Ontem' : diaSemana(data);
    const sub = [etiqueta, feriado ? `<span class="feriado-tag">Feriado · ${esc(feriado)}</span>` : '', fechado ? 'fechado' : ''].filter(Boolean).join(' <i>·</i> ');
    // o número do dia fica sempre no mesmo sítio (ao centro); o nome do dia e o mês é que mudam à volta
    const o = dataObj(data), ano = o.getFullYear() !== new Date().getFullYear() ? ' ' + o.getFullYear() : '';
    return `<strong class="tri"><span class="sem">${diaSemana(data)},</span><span class="num">${o.getDate()}</span><span class="mes">${MESES[o.getMonth()]}${ano}</span></strong><span>${sub}</span>`;
  }
  // Atualiza o dia mostrado sem reconstruir a barra da data (usado pelo scrubber)
  function medirNav() { const n = $('.dia-nav'); if (n) document.documentElement.style.setProperty('--alt-nav', `${n.offsetHeight}px`); }
  function atualizarDiaNoSitio() {
    const t = $('#titulo-dia'); if (t) t.innerHTML = tituloDia(ui.data);
    const corpo = $('#dia-corpo'); if (!corpo) return;
    const html = ecraAgenda(); const tmp = document.createElement('div'); tmp.innerHTML = html;
    const novo = tmp.querySelector('#dia-corpo'); if (!novo) return;
    // No iPhone, se o elemento onde o dedo pousou for tirado do ecrã, os movimentos seguintes
    // desse dedo deixam de chegar. No modo scroll o dedo está em cima da grelha, por isso a grelha
    // antiga fica escondida (mas no sítio) até se largar o dedo; a nova aparece ao lado.
    if (scrub && scrub.alvo && corpo.contains(scrub.alvo)) {
      scrub.fantasma = corpo; corpo.id = 'dia-corpo-fantasma'; corpo.style.display = 'none';
      corpo.insertAdjacentElement('afterend', novo);
    } else corpo.replaceWith(novo);
  }
  function rolarParaAgora() {
    const linha = $('#linha-agora');
    if (linha && !ui.jaRolou) { ui.jaRolou = true; setTimeout(() => linha.scrollIntoView({ block: 'center' }), 50); }
  }

  // --- Clientes --------------------------------------------------------------
  function visitasDe(clienteId) {
    return E().marcacoes.filter((m) => m.clienteId === clienteId).sort((a, b) => (b.data + hm(b.inicio)).localeCompare(a.data + hm(a.inicio)));
  }
  function ecraClientes() {
    const q = normal(ui.pesquisa);
    const hojeISO = Dados.hoje();
    // a última vez que lá esteve (marcação até hoje, sem contar faltas); quem nunca veio fica no fim, por nome
    const ultimaVez = (c) => E().marcacoes.filter((m) => m.clienteId === c.id && m.data <= hojeISO && m.estado !== 'faltou')
      .reduce((max, m) => (m.data + hm(m.inicio) > max ? m.data + hm(m.inicio) : max), '');
    const lista = E().clientes.filter((c) => !q || normal(c.nome).includes(q) || (c.telefone || '').replace(/\s/g, '').includes(q.replace(/\s/g, '')))
      .map((c) => ({ c, u: ultimaVez(c) }))
      .sort((a, b) => (b.u.localeCompare(a.u)) || a.c.nome.localeCompare(b.c.nome, 'pt'))
      .map((x) => x.c);
    return `<div class="pagina">
      <div class="cabeca"><h2>Clientes</h2><span class="meta">${E().clientes.length} · últimos primeiro</span><button class="voltar" data-acao="ir" data-pagina="agenda" aria-label="Voltar à agenda">${I.seta_e} Voltar</button></div>
      <div class="pesquisa">${I.lupa}<input id="pesq-clientes" type="search" placeholder="Nome ou telefone" value="${esc(ui.pesquisa)}" autocomplete="off"></div>
      <button class="botao largo" style="margin:0 0 12px" data-acao="novo-cliente" data-nome="">${I.mais_} Adicionar cliente</button>
      <div class="lista">
        ${lista.length === 0 ? `<div class="vazio">${I.clientes}<div>${q ? 'Nenhum cliente com esse nome.' : 'Ainda sem clientes.'}</div>${q ? `<button class="botao" style="margin-top:10px" data-acao="novo-cliente" data-nome="${esc(ui.pesquisa)}">Criar “${esc(ui.pesquisa)}”</button>` : ''}</div>` : ''}
        ${lista.map((c) => {
          const v = visitasDe(c.id); const feitas = v.filter((m) => m.estado === 'feito'); const ultima = v.find((m) => m.data <= hojeISO && m.estado !== 'faltou');
          const prox = v.filter((m) => m.estado === 'marcado' && m.data >= Dados.hoje()).slice(-1)[0];
          return `<button class="item" data-acao="abrir-cliente" data-id="${c.id}">
            <div class="avatar">${esc(iniciais(c.nome))}</div>
            <div class="corpo"><div class="nome">${esc(c.nome)}</div><div class="det">${ultima ? `Esteve cá ${ultima.data === hojeISO ? 'hoje' : dataBonita(ultima.data)} · ` : ''}${esc(c.telefone || 'sem telefone')}</div></div>
            <div class="dir">${prox ? `<span class="pilula bom">${dataBonita(prox.data)} ${hm(prox.inicio)}</span>` : `<span class="pilula num">${feitas.length} corte${feitas.length === 1 ? '' : 's'}</span>`}</div>
          </button>`;
        }).join('')}
      </div>
    </div>`;
  }
  function abrirCliente(id) {
    const c = cliente(id); if (!c) return;
    const v = visitasDe(id);
    abrirFolha(c.nome, `
      <dl class="detalhe-grelha">
        <dt>Telefone</dt><dd>${c.telefone ? `<a href="tel:${esc(c.telefone.replace(/\s/g, ''))}">${esc(c.telefone)}</a>` : '—'}</dd>
        <dt>Notas</dt><dd>${esc(c.notas || '—')}</dd>
        <dt>Cliente desde</dt><dd>${c.criadoEm ? dataBonita(c.criadoEm) : '—'}</dd>
      </dl>
      <div class="acoes" style="margin-bottom:14px">
        <button class="botao primario" data-acao="marcar" data-cliente="${c.id}">${I.mais_} Marcar</button>
        <button class="botao" data-acao="editar-cliente" data-id="${c.id}">Editar</button>
        <button class="botao perigo" data-acao="apagar-cliente" data-id="${c.id}" aria-label="Apagar">${I.lixo}</button>
      </div>
      <div class="sec-titulo">Histórico (${v.length})</div>
      <div class="lista">${v.length === 0 ? '<div class="vazio">Sem marcações.</div>' : v.slice(0, 30).map((m) => {
        const b = barbeiro(m.barbeiroId) || {};
        return `<button class="item" data-acao="abrir-marcacao" data-id="${m.id}"><div class="corpo"><div class="nome">${dataBonita(m.data)} · ${hm(m.inicio)}</div><div class="det">${esc(nomeServico(m))} · <span style="color:${b.cor}">●</span> ${esc(b.nome || 'sem barbeiro')}</div></div><div class="dir">${pilulaEstado(m)}</div></button>`;
      }).join('')}</div>`);
  }
  const pilulaEstado = (m) => ({ marcado: '<span class="pilula">Marcado</span>', chegou: '<span class="pilula bom">Chegou</span>', feito: '<span class="pilula bom">Feito</span>', faltou: '<span class="pilula mau">Faltou</span>' }[m.estado] || '');
  function formCliente(c) {
    const novo = !c; c = c || { nome: ui.pesquisa || '', telefone: '', notas: '' };
    abrirFolha(novo ? 'Novo cliente' : 'Editar cliente', `
      <form id="f-cliente">
        <div class="campo"><label for="c-nome">Nome</label><input id="c-nome" required value="${esc(c.nome)}" autocomplete="off"></div>
        <div class="campo"><label for="c-tel">Telefone</label><input id="c-tel" type="tel" value="${esc(c.telefone || '')}" inputmode="tel"></div>
        <div class="campo"><label for="c-notas">Notas (como gosta do corte, etc.)</label><textarea id="c-notas">${esc(c.notas || '')}</textarea></div>
        <div class="acoes"><button type="button" class="botao" data-acao="fechar-folha">Cancelar</button><button type="submit" class="botao primario">Guardar</button></div>
      </form>`, (f) => {
      $('#f-cliente', f).onsubmit = (ev) => {
        ev.preventDefault();
        const dados = { nome: $('#c-nome').value.trim(), telefone: $('#c-tel').value.trim(), notas: $('#c-notas').value.trim() };
        if (!dados.nome) return;
        if (novo) E().clientes.push({ id: Dados.id(), criadoEm: Dados.hoje(), ...dados });
        else Object.assign(cliente(c.id), dados);
        Dados.guardar(); fecharFolha(); toast('Cliente guardado'); desenhar();
      };
      setTimeout(() => $('#c-nome').focus(), 100);
    });
  }
  async function apagarCliente(id) {
    const c = cliente(id); if (!c) return;
    const n = E().marcacoes.filter((m) => m.clienteId === id).length;
    if (!await confirmar(`Apagar ${c.nome}?`, n ? `As ${n} marcações dele ficam na agenda, só com o nome.` : '', 'Apagar', true)) return;
    E().marcacoes.forEach((m) => { if (m.clienteId === id) { m.clienteNome = c.nome; m.clienteId = null; } });
    E().clientes = E().clientes.filter((x) => x.id !== id);
    Dados.guardar(); fecharFolha(); desenhar();
  }

  // --- Serviços --------------------------------------------------------------
  function ecraServicos() {
    const lista = E().servicos;
    return `<div class="pagina">
      <div class="cabeca"><h2>Serviços</h2><button class="botao pequeno primario" data-acao="editar-servico">${I.mais_} Novo</button><button class="voltar" data-acao="ir" data-pagina="agenda" aria-label="Voltar à agenda">${I.seta_e} Voltar</button></div>
      <div class="lista">${lista.length === 0 ? `<div class="vazio">${I.servicos}<div>Sem serviços. Cria o primeiro.</div></div>` : lista.map((s) => `
        <button class="item ${s.ativo === false ? 'riscado' : ''}" data-acao="editar-servico" data-id="${s.id}">
          <div class="avatar">${I.tesoura}</div>
          <div class="corpo"><div class="nome">${esc(s.nome)}</div><div class="det">${s.duracao} min${s.ativo === false ? ' · desativado' : ''}</div></div>
          <div class="dir"><strong class="num">${euros(s.preco)}</strong></div>
        </button>`).join('')}</div>
    </div>`;
  }
  function formServico(s) {
    const novo = !s; s = s || { nome: '', duracao: 30, preco: 10, ativo: true };
    abrirFolha(novo ? 'Novo serviço' : 'Editar serviço', `
      <form id="f-servico">
        <div class="campo"><label for="s-nome">Nome</label><input id="s-nome" required value="${esc(s.nome)}"></div>
        <div class="linha-campos">
          <div class="campo"><label for="s-dur">Duração (min)</label><input id="s-dur" type="number" min="5" step="5" required value="${s.duracao}" inputmode="numeric"></div>
          <div class="campo"><label for="s-preco">Preço (€)</label><input id="s-preco" type="number" min="0" step="0.5" required value="${s.preco}" inputmode="decimal"></div>
        </div>
        ${novo ? '' : `<div class="campo"><label><input type="checkbox" id="s-ativo" ${s.ativo !== false ? 'checked' : ''}> Disponível para marcar</label></div>`}
        <div class="acoes">${novo ? '' : `<button type="button" class="botao perigo" data-acao="apagar-servico" data-id="${s.id}">${I.lixo}</button>`}<button type="button" class="botao" data-acao="fechar-folha">Cancelar</button><button type="submit" class="botao primario">Guardar</button></div>
      </form>`, (f) => {
      $('#f-servico', f).onsubmit = (ev) => {
        ev.preventDefault();
        const dados = { nome: $('#s-nome').value.trim(), duracao: Math.max(5, Number($('#s-dur').value) || 30), preco: Number($('#s-preco').value) || 0 };
        if (!dados.nome) return;
        if (novo) E().servicos.push({ id: Dados.id(), ativo: true, ...dados });
        else Object.assign(servico(s.id), dados, { ativo: $('#s-ativo').checked });
        Dados.guardar(); fecharFolha(); desenhar();
      };
    });
  }
  async function apagarServico(id) {
    const s = servico(id); if (!s) return;
    if (!await confirmar(`Apagar “${s.nome}”?`, 'As marcações antigas mantêm-se.', 'Apagar', true)) return;
    E().servicos = E().servicos.filter((x) => x.id !== id); Dados.guardar(); fecharFolha(); desenhar();
  }

  // --- Despesas mensais: bloco de notas de despesas, uma por item, por mês. Não entra na faturação.
  const despesas = () => E().despesas || (E().despesas = []);
  const mesDesp = () => ui.mesDesp || (ui.mesDesp = Dados.hoje().slice(0, 7));
  const rotuloMes = (m) => `${MESES_L[Number(m.slice(5, 7)) - 1]} ${m.slice(0, 4)}`;
  const somaMes = (m) => Number(m.slice(0, 4)) * 12 + Number(m.slice(5, 7)) - 1;
  const mesDe = (n) => `${Math.floor(n / 12)}-${String((n % 12) + 1).padStart(2, '0')}`;
  const numeroPt = (v) => { const n = parseFloat(String(v).replace(/\s|€/g, '').replace(',', '.')); return Number.isFinite(n) ? Math.round(n * 100) / 100 : NaN; };
  // --- Lembretes das despesas. Cada despesa pode ter um lembrete numa data, com aviso X dias
  // antes e repetição mensal. Ao abrir a app (uma vez por dia por telemóvel) aparece um aviso
  // com os que estão à porta; "OK, já vi" cala esse mês, "Lembrar amanhã" adia um dia.
  const LEMB_LOCAL = 'barbearia.lembretes.v1';
  const diasEntre = (a, b) => Math.round((dataObj(b) - dataObj(a)) / 86400000);
  const mesmoDiaNoMes = (iso, meses) => { const d = dataObj(iso); const dia = d.getDate(); const alvo = new Date(d.getFullYear(), d.getMonth() + meses, 1); const ult = new Date(alvo.getFullYear(), alvo.getMonth() + 1, 0).getDate(); alvo.setDate(Math.min(dia, ult)); return Dados.dataISO(alvo); };
  // a ocorrência "ativa": a primeira ainda não dada como vista
  function ocorrenciaLembrete(d) {
    const l = d.lembrete; if (!l || !l.data) return null;
    if (!l.mensal) return d.lembreteVisto >= l.data ? null : l.data;
    for (let i = 0; i < 240; i++) { const occ = mesmoDiaNoMes(l.data, i); if (!d.lembreteVisto || occ > d.lembreteVisto) return occ; }
    return null;
  }
  // ativos: à porta ou atrasados e ainda não dados como feitos (é o que o botão em baixo mostra);
  // devidos: os ativos que não foram adiados com "Amanhã" (é o que o aviso automático mostra)
  function lembretesAtivos(hoje = Dados.hoje()) {
    return despesas().map((d) => {
      const occ = ocorrenciaLembrete(d); if (!occ) return null;
      const antes = Number(d.lembrete.antes) || 0;
      if (diasEntre(hoje, occ) > antes) return null;                 // ainda é cedo
      return { d, occ, dias: diasEntre(hoje, occ) };
    }).filter(Boolean).sort((a, b) => a.dias - b.dias);
  }
  const lembretesDevidos = (hoje = Dados.hoje()) => lembretesAtivos(hoje).filter((x) => !(x.d.lembreteAdiado && x.d.lembreteAdiado > hoje));
  function atualizarFabLembretes() {
    const b = $('#fab-lembretes'); if (!b) return;
    const ativos = ui.pagina === 'agenda' ? lembretesAtivos() : [];
    b.classList.toggle('oculto', ativos.length === 0);
    if (!ativos.length) return;
    b.classList.toggle('atrasado', ativos.some((x) => x.dias < 0));
    b.innerHTML = `${I.sino}<span>${ativos.length}</span>`;
    b.setAttribute('aria-label', `${ativos.length} lembrete${ativos.length === 1 ? '' : 's'} por fazer`);
  }
  const quandoLembrete = (x) => x.dias === 0 ? 'é hoje' : x.dias === 1 ? 'é amanhã' : x.dias > 1 ? `daqui a ${x.dias} dias, ${dataBonita(x.occ)}` : x.dias === -1 ? 'era ontem' : `era há ${-x.dias} dias, ${dataBonita(x.occ)}`;
  // diálogo com conteúdo livre: resolve com o data-v do botão tocado (ou null se tocar fora)
  const dialogoLivre = (html) => new Promise((resolve) => {
    dialogoEl.innerHTML = `<div class="caixa" role="alertdialog">${html}</div>`; dialogoEl.classList.add('aberto');
    dialogoEl.onclick = (ev) => { const b = ev.target.closest('button[data-v]'); if (!b && ev.target !== dialogoEl) return; dialogoEl.classList.remove('aberto'); dialogoEl.innerHTML = ''; resolve(b ? b.dataset.v : null); };
  });
  async function verLembretes(forcar) {
    const hoje = Dados.hoje();
    let lista = forcar ? lembretesAtivos(hoje) : lembretesDevidos(hoje);
    if (!lista.length || dialogoEl.classList.contains('aberto')) return;
    if (!forcar) {
      let visto = {}; try { visto = JSON.parse(localStorage.getItem(LEMB_LOCAL)) || {}; } catch (e) { /* ignora */ }
      if (visto.dia === hoje && lista.every((x) => (visto.ids || []).includes(x.d.id))) return;
      try { localStorage.setItem(LEMB_LOCAL, JSON.stringify({ dia: hoje, ids: lista.map((x) => x.d.id) })); } catch (e) { /* ignora */ }
    }
    while (lista.length) {
      const html = `<h3>${lista.length === 1 ? 'Lembrete' : `${lista.length} lembretes`}</h3>
        <div class="lembretes">${lista.map((x) => `<div class="lembrete ${x.dias < 0 ? 'passou' : x.dias === 0 ? 'hoje' : ''}"><span class="sino">${I.sino}</span><div><b>${esc(x.d.nome)}</b>${temValor(x.d) ? ` · ${euros(x.d.valor)}` : ''}<div class="det">${quandoLembrete(x)}${x.d.lembrete.mensal ? ' · todos os meses' : ''}</div></div><button class="botao pequeno" data-v="feito:${x.d.id}">Feito ✓</button></div>`).join('')}</div>
        <p class="ajuda" style="font-size:12px;color:var(--texto-3);margin:0 0 12px">Fica no botão em baixo à esquerda até dares como feito.</p>
        <div class="acoes"><button class="botao" data-v="amanha">Amanhã</button><button class="botao" data-v="ver">Ver</button><button class="botao primario" data-v="fechar">Fechar</button></div>`;
      const r = await dialogoLivre(html);
      if (r && r.startsWith('feito:')) {
        const x = lista.find((y) => y.d.id === r.slice(6)); if (!x) break;
        // pergunta outra vez, para não dar como feito sem querer
        const ok = await confirmar('Dar como feito?', `${x.d.nome}${temValor(x.d) ? ` · ${euros(x.d.valor)}` : ''} · ${quandoLembrete(x)}${x.d.lembrete.mensal ? '. Volta a lembrar no mês seguinte.' : ''}`, 'Feito ✓');
        if (ok) { x.d.lembreteVisto = x.occ; delete x.d.lembreteAdiado; Dados.guardar(); toast(`${x.d.nome}: feito`); if (ui.pagina === 'despesas') desenhar(); }
        lista = (forcar ? lembretesAtivos(hoje) : lembretesDevidos(hoje)); continue;   // volta a abrir com o que resta
      }
      if (r === 'amanha') { const amanha = Dados.somaDias(hoje, 1); lista.forEach((x) => { x.d.lembreteAdiado = amanha; }); Dados.guardar(); }
      else if (r === 'ver') { fecharFolha(); ir('despesas'); }
      break;
    }
    atualizarFabLembretes();
  }
  const textoLembrete = (d) => { const l = d.lembrete; if (!l || !l.data) return ''; const occ = ocorrenciaLembrete(d); const antes = Number(l.antes) || 0; return `${I.sino} ${occ ? `dia ${dataBonita(occ)}` : 'já visto'}${antes ? ` · avisa ${antes} dia${antes === 1 ? '' : 's'} antes` : ''}${l.mensal ? ' · todos os meses' : ''}`; };
  // cada apontamento pertence a um mês; a data e o valor são opcionais (é um bloco de notas)
  const mesDaDespesa = (d) => d.mes || (d.data || '').slice(0, 7);
  const temValor = (d) => d.valor !== null && d.valor !== undefined && d.valor !== '' && Number.isFinite(Number(d.valor));
  function ecraDespesas() {
    const mes = mesDesp(), atual = Dados.hoje().slice(0, 7);
    const lista = despesas().filter((d) => mesDaDespesa(d) === mes).sort((a, b) => (b.criadoEm || '').localeCompare(a.criadoEm || ''));
    const comValor = lista.filter(temValor);
    const total = comValor.reduce((s, d) => s + Number(d.valor), 0);
    const porMes = {}; despesas().forEach((d) => { const k = mesDaDespesa(d); if (k && k !== mes) porMes[k] = (porMes[k] || 0) + (temValor(d) ? Number(d.valor) : 0); });
    const outros = Object.keys(porMes).sort().reverse().slice(0, 6);
    const devidosIds = new Set(lembretesAtivos().map((x) => x.d.id));
    return `<div class="pagina">
      <div class="cabeca"><h2>Despesas</h2><span class="meta">só apontamentos</span><button class="voltar" data-acao="ir" data-pagina="agenda" aria-label="Voltar à agenda">${I.seta_e} Voltar</button></div>
      <div class="dia-nav fat-nav">
        <button class="botao-icone" data-acao="desp-nav" data-n="-1" aria-label="Mês anterior">${I.seta_e}</button>
        <div class="data"><button data-acao="desp-hoje"><strong>${rotuloMes(mes)}</strong><span>${mes === atual ? 'este mês' : 'toca para voltar a este mês'}</span></button></div>
        <button class="botao-icone" data-acao="desp-nav" data-n="1" aria-label="Mês seguinte">${I.seta_d}</button>
      </div>
      <form id="f-despesa" class="desp-form">
        <input id="desp-nome" placeholder="Apontar (ex.: renda, luz, pagar seguro)" autocomplete="off" required>
        <input id="desp-valor" placeholder="€ (opc.)" inputmode="decimal" autocomplete="off">
        <button class="botao pequeno primario" type="submit" aria-label="Adicionar">${I.mais_}</button>
      </form>
      <div class="cartao fat-total desp-total"><div class="fat-valor">${euros(total)}</div><div class="fat-sub">${lista.length} apontamento${lista.length === 1 ? '' : 's'} em ${rotuloMes(mes).toLowerCase()}${lista.length > comValor.length ? ` · ${lista.length - comValor.length} sem valor` : ''}</div></div>
      <div class="lista">${lista.length === 0 ? `<div class="vazio">${I.recibo}<div>Sem despesas neste mês. Aponta em cima.</div></div>` : lista.map((d) => `
        <button class="item" data-acao="editar-despesa" data-id="${d.id}">
          <div class="corpo"><div class="nome">${esc(d.nome)}</div>${d.data || d.nota ? `<div class="det">${[d.data ? dataBonita(d.data) : '', d.nota ? esc(d.nota) : ''].filter(Boolean).join(' · ')}</div>` : ''}${d.lembrete && d.lembrete.data ? `<div class="det lemb ${devidosIds.has(d.id) ? 'devido' : ''}">${textoLembrete(d)}</div>` : ''}</div>
          ${temValor(d) ? `<div class="desp-valor">${euros(d.valor)}</div>` : ''}
        </button>`).join('')}</div>
      ${outros.length ? `<div class="sec-titulo">Outros meses</div><div class="lista">${outros.map((k) => `<button class="item" data-acao="desp-mes" data-mes="${k}"><div class="corpo"><div class="nome">${rotuloMes(k)}</div></div><div class="desp-valor">${euros(porMes[k])}</div></button>`).join('')}</div>` : ''}
    </div>`;
  }
  function formDespesa(d) {
    const novo = !d; d = d || { nome: '', valor: null, data: '', nota: '' };
    const l = d.lembrete && d.lembrete.data ? d.lembrete : null;
    abrirFolha(novo ? 'Nova despesa' : 'Editar despesa', `
      <form id="f-desp">
        <div class="campo"><label for="de-nome">Despesa</label><input id="de-nome" required value="${esc(d.nome)}" autocomplete="off"></div>
        <div class="linha-campos">
          <div class="campo"><label for="de-valor">Valor (€)</label><input id="de-valor" inputmode="decimal" value="${temValor(d) ? String(d.valor).replace('.', ',') : ''}" placeholder="opcional" autocomplete="off"></div>
          <div class="campo"><label for="de-data">Data</label><input id="de-data" type="date" value="${esc(d.data || '')}"></div>
        </div>
        <div class="ajuda" style="font-size:12px;color:var(--texto-3);margin:-4px 0 10px">Valor e data são opcionais: também serve só para apontar.</div>
        <div class="campo"><label for="de-nota">Nota</label><input id="de-nota" value="${esc(d.nota || '')}" placeholder="opcional" autocomplete="off"></div>
        <div class="campo"><label><input type="checkbox" id="de-lemb" ${l ? 'checked' : ''}> ${I.sino} Lembrar-me</label></div>
        <div id="de-lemb-campos" class="${l ? '' : 'oculto'}">
          <div class="linha-campos">
            <div class="campo"><label for="de-lemb-data">Data do lembrete</label><input id="de-lemb-data" type="date" value="${esc((l && l.data) || d.data || Dados.hoje())}"></div>
            <div class="campo"><label for="de-lemb-antes">Avisar</label><select id="de-lemb-antes">${[[0, 'no dia'], [1, '1 dia antes'], [2, '2 dias antes'], [3, '3 dias antes'], [5, '5 dias antes'], [7, '1 semana antes'], [15, '15 dias antes']].map(([v, t]) => `<option value="${v}" ${Number((l && l.antes) ?? 3) === v ? 'selected' : ''}>${t}</option>`).join('')}</select></div>
          </div>
          <div class="campo"><label><input type="checkbox" id="de-lemb-mensal" ${l && l.mensal ? 'checked' : ''}> Repete todos os meses</label></div>
          <div class="ajuda" style="font-size:12px;color:var(--texto-3)">O aviso aparece ao abrir a app, neste e nos outros telemóveis da agenda.</div>
        </div>
        <div class="acoes">${novo ? '' : `<button type="button" class="botao perigo" data-acao="apagar-despesa" data-id="${d.id}" aria-label="Apagar">${I.lixo}</button>`}<button type="button" class="botao" data-acao="fechar-folha">Cancelar</button><button type="submit" class="botao primario">Guardar</button></div>
      </form>`, (f) => {
      $('#de-lemb', f).onchange = () => { $('#de-lemb-campos', f).classList.toggle('oculto', !$('#de-lemb', f).checked); };
      $('#f-desp', f).onsubmit = (ev) => {
        ev.preventDefault();
        const vTxt = $('#de-valor').value.trim(); const valor = vTxt ? numeroPt(vTxt) : null; const nome = $('#de-nome').value.trim(); const data = $('#de-data').value || '';
        if (!nome) { toast('Escreve o que queres apontar'); return; }
        if (vTxt && !Number.isFinite(valor)) { toast('Valor em euros, ex.: 12,50 (ou deixa vazio)'); return; }
        const dados = { nome, valor, data, nota: $('#de-nota').value.trim(), mes: data ? data.slice(0, 7) : (mesDaDespesa(d) || mesDesp()) };
        if ($('#de-lemb').checked) {
          const ld = $('#de-lemb-data').value; if (!ld) { toast('Escolhe a data do lembrete'); return; }
          dados.lembrete = { data: ld, antes: Number($('#de-lemb-antes').value) || 0, mensal: $('#de-lemb-mensal').checked };
          // lembrete novo ou mudado: volta a avisar
          if (!l || l.data !== ld || !!l.mensal !== dados.lembrete.mensal) { dados.lembreteVisto = ''; dados.lembreteAdiado = ''; }
        } else { dados.lembrete = null; dados.lembreteVisto = ''; dados.lembreteAdiado = ''; }
        if (novo) despesas().unshift({ id: Dados.id(), ...dados, criadoEm: new Date().toISOString() }); else Object.assign(porId(despesas(), d.id), dados);
        ui.mesDesp = dados.mes; Dados.guardar(); fecharFolha(); desenhar();
      };
    });
  }

  // --- Compras ---------------------------------------------------------------
  // ------------------------------------------- faturação: o que cada barbeiro faturou (marcações dadas como Feito)
  const precoDe = (m) => { if (m.preco != null) return Number(m.preco) || 0; const s = servico(m.servicoId); return s && s.preco != null ? Number(s.preco) || 0 : 0; };
  function periodoFat() {
    const f = ui.fat || (ui.fat = { periodo: 'mes', ref: Dados.hoje() });
    const d = dataObj(f.ref); let ini, fim, rotulo;
    if (f.periodo === 'dia') { ini = fim = f.ref; rotulo = `${diaSemana(f.ref)}, ${dataBonita(f.ref)}`; }
    else if (f.periodo === 'semana') {
      const seg = Dados.somaDias(f.ref, -((d.getDay() + 6) % 7)); ini = seg; fim = Dados.somaDias(seg, 6);
      rotulo = `${dataBonita(ini)} – ${dataBonita(fim)}`;
    }
    else if (f.periodo === 'ano') { ini = `${d.getFullYear()}-01-01`; fim = `${d.getFullYear()}-12-31`; rotulo = String(d.getFullYear()); }
    else { ini = Dados.dataISO(new Date(d.getFullYear(), d.getMonth(), 1)); fim = Dados.dataISO(new Date(d.getFullYear(), d.getMonth() + 1, 0)); rotulo = `${MESES_L[d.getMonth()]} ${d.getFullYear()}`; }
    // conta-se só até ao dia de hoje: a semana, o mês ou o ano em curso param no dia em que se consulta
    const hoje = Dados.hoje(); const ateHoje = f.periodo !== 'dia' && ini <= hoje && fim > hoje;
    if (ateHoje) fim = hoje;
    return { ...f, ini, fim, rotulo, ateHoje };
  }
  function moverFat(n) {
    const f = ui.fat || (ui.fat = { periodo: 'mes', ref: Dados.hoje() }); const d = dataObj(f.ref);
    if (f.periodo === 'dia') f.ref = Dados.somaDias(f.ref, n);
    else if (f.periodo === 'semana') f.ref = Dados.somaDias(f.ref, 7 * n);
    else if (f.periodo === 'ano') f.ref = Dados.dataISO(new Date(d.getFullYear() + n, d.getMonth(), 1));
    else f.ref = Dados.dataISO(new Date(d.getFullYear(), d.getMonth() + n, 1));
  }
  function ecraFaturacao() {
    const f = periodoFat();
    // Conta-se o que já aconteceu: todas as marcações até agora, menos as faltas. Não é preciso
    // ninguém carregar em "Feito"; "Feito" só serve para contar antes da hora (ou guardar o preço).
    const hoje = Dados.hoje(), agora = agoraMin();
    const contaFat = (m) => m.estado !== 'faltou' && m.data >= f.ini && m.data <= f.fim && (m.estado === 'feito' || m.data < hoje || (m.data === hoje && m.inicio <= agora));
    const feitas = E().marcacoes.filter(contaFat);
    const total = feitas.reduce((s, m) => s + precoDe(m), 0);
    const seg = (v, t) => `<button class="botao pequeno ${f.periodo === v ? 'sel' : ''}" data-acao="fat-periodo" data-v="${v}">${t}</button>`;
    const porBarbeiro = barbeirosAtivos().map((b) => {
      const minhas = feitas.filter((m) => m.barbeiroId === b.id);
      const soma = minhas.reduce((s, m) => s + precoDe(m), 0);
      const porServico = {}; minhas.forEach((m) => { const s = servico(m.servicoId); const k = s ? s.nome : 'Outro'; porServico[k] = porServico[k] || { n: 0, v: 0 }; porServico[k].n++; porServico[k].v += precoDe(m); });
      return { b, n: minhas.length, soma, porServico: Object.entries(porServico).sort((x, y) => y[1].v - x[1].v) };
    }).sort((x, y) => y.soma - x.soma);
    // repartição: por dia (dia/semana/mês) ou por mês (ano)
    const grupos = {};
    feitas.forEach((m) => { const k = f.periodo === 'ano' ? m.data.slice(0, 7) : m.data; grupos[k] = grupos[k] || { n: 0, v: 0 }; grupos[k].n++; grupos[k].v += precoDe(m); });
    const chavesGrupo = Object.keys(grupos).sort();
    const rotuloGrupo = (k) => f.periodo === 'ano' ? MESES_L[Number(k.slice(5, 7)) - 1] : `${DIAS_C[dataObj(k).getDay()]}, ${dataBonita(k)}`;
    return `<div class="pagina">
      <div class="cabeca"><h2>Faturação</h2><span class="meta">até agora, sem as faltas</span><button class="voltar" data-acao="ir" data-pagina="agenda" aria-label="Voltar à agenda">${I.seta_e} Voltar</button></div>
      <div class="segmentos">${seg('dia', 'Dia')}${seg('semana', 'Semana')}${seg('mes', 'Mês')}${seg('ano', 'Ano')}</div>
      <div class="dia-nav fat-nav">
        <button class="botao-icone" data-acao="fat-nav" data-n="-1" aria-label="Anterior">${I.seta_e}</button>
        <div class="data"><button data-acao="fat-hoje"><strong>${esc(f.rotulo)}</strong><span>${f.ateHoje ? `até hoje, ${dataBonita(Dados.hoje())}` : f.ref === Dados.hoje() ? 'hoje' : 'toca para voltar a hoje'}</span></button></div>
        <button class="botao-icone" data-acao="fat-nav" data-n="1" aria-label="Seguinte">${I.seta_d}</button>
      </div>
      <div class="cartao fat-total"><div class="fat-valor">${euros(total)}</div><div class="fat-sub">${feitas.length} serviço${feitas.length === 1 ? '' : 's'}${feitas.length ? ` · média ${euros(total / feitas.length)}` : ''}</div></div>
      ${porBarbeiro.length === 0 ? `<div class="vazio">${I.clientes}<div>Ainda não há barbeiros.</div></div>` : porBarbeiro.map(({ b, n, soma, porServico }) => `
        <div class="cartao fat-barbeiro">
          <div class="fat-linha"><span class="ponto" style="background:${b.cor}"></span><b class="fat-nome">${esc(b.nome)}</b><span class="fat-valor-b">${euros(soma)}</span></div>
          <div class="fat-sub">${n} serviço${n === 1 ? '' : 's'}${n ? ` · média ${euros(soma / n)}` : ''}${total ? ` · ${Math.round(soma / total * 100)}% do total` : ''}</div>
          ${porServico.length ? `<div class="fat-servicos">${porServico.map(([nome, x]) => `<div class="fat-serv"><span>${esc(nome)}</span><span class="fat-n">${x.n}×</span><span class="fat-v">${euros(x.v)}</span></div>`).join('')}</div>` : ''}
        </div>`).join('')}
      ${chavesGrupo.length > 1 || (chavesGrupo.length === 1 && f.periodo !== 'dia') ? `<div class="cartao"><h3>${f.periodo === 'ano' ? 'Por mês' : 'Por dia'}</h3><div class="fat-servicos">${chavesGrupo.map((k) => `<div class="fat-serv"><span>${rotuloGrupo(k)}</span><span class="fat-n">${grupos[k].n}×</span><span class="fat-v">${euros(grupos[k].v)}</span></div>`).join('')}</div></div>` : ''}
    </div>`;
  }
  function ecraCompras() {
    const porFazer = E().compras.filter((c) => !c.feito), feitas = E().compras.filter((c) => c.feito);
    const item = (c) => `<div class="item"><button class="botao-icone ${c.feito ? 'ativo' : ''}" data-acao="compra-toggle" data-id="${c.id}" aria-label="${c.feito ? 'Marcar por comprar' : 'Marcar comprado'}">${c.feito ? I.check : ''}</button>
      <div class="corpo ${c.feito ? 'riscado' : ''}"><div class="nome" ${c.feito ? 'style="text-decoration:line-through;color:var(--texto-2)"' : ''}>${esc(c.nome)}</div>${c.nota ? `<div class="det">${esc(c.nota)}</div>` : ''}</div>
      <button class="botao-icone" data-acao="compra-apagar" data-id="${c.id}" aria-label="Remover">${I.lixo}</button></div>`;
    return `<div class="pagina">
      <div class="cabeca"><h2>Compras</h2><span class="meta">${porFazer.length} por comprar</span><button class="voltar" data-acao="ir" data-pagina="agenda" aria-label="Voltar à agenda">${I.seta_e} Voltar</button></div>
      <form id="f-compra" class="pesquisa" style="padding-right:4px">${I.carrinho}<input id="compra-nome" placeholder="Adicionar à lista (ex.: pomada, 3 un)" autocomplete="off"><button class="botao pequeno primario" type="submit">Adicionar</button></form>
      <div class="lista">${porFazer.length === 0 ? `<div class="vazio">${I.carrinho}<div>Nada para comprar.</div></div>` : porFazer.map(item).join('')}</div>
      ${feitas.length ? `<div class="sec-titulo">Compradas</div><div class="lista">${feitas.map(item).join('')}</div><button class="botao largo" style="margin-top:10px" data-acao="compras-limpar">Limpar compradas</button>` : ''}
    </div>`;
  }

  // --- Stock -----------------------------------------------------------------
  const emFaltaStock = () => E().stock.filter((p) => p.quantidade <= p.minimo);
  const contarEmFalta = () => emFaltaStock().length + E().faltas.length;
  function ecraStock() {
    const q = normal(ui.pesquisaStock);
    const lista = E().stock.filter((p) => !q || normal(p.nome).includes(q)).sort((a, b) => a.nome.localeCompare(b.nome, 'pt'));
    return `<div class="pagina">
      <div class="cabeca"><h2>Stock</h2><button class="botao pequeno primario" data-acao="editar-produto">${I.mais_} Produto</button><button class="voltar" data-acao="ir" data-pagina="agenda" aria-label="Voltar à agenda">${I.seta_e} Voltar</button></div>
      <div class="pesquisa">${I.lupa}<input id="pesq-stock" type="search" placeholder="Procurar produto" value="${esc(ui.pesquisaStock)}" autocomplete="off"></div>
      <div class="lista">${lista.length === 0 ? `<div class="vazio">${I.caixa}<div>Sem produtos.</div></div>` : lista.map((p) => `
        <div class="item">
          <button class="corpo" data-acao="editar-produto" data-id="${p.id}" style="text-align:left;color:inherit"><div class="nome">${esc(p.nome)}</div><div class="det">mínimo ${p.minimo} ${esc(p.unidade || '')} ${p.quantidade <= p.minimo ? '<span class="pilula mau">em falta</span>' : ''}</div></button>
          <div class="contador"><button data-acao="stock-mais" data-id="${p.id}" data-n="-1" aria-label="Menos um">−</button><span class="num">${p.quantidade}</span><button data-acao="stock-mais" data-id="${p.id}" data-n="1" aria-label="Mais um">+</button></div>
        </div>`).join('')}</div>
    </div>`;
  }
  function formProduto(p) {
    const novo = !p; p = p || { nome: '', quantidade: 0, minimo: 1, unidade: 'un' };
    abrirFolha(novo ? 'Novo produto' : 'Editar produto', `
      <form id="f-produto">
        <div class="campo"><label for="p-nome">Nome</label><input id="p-nome" required value="${esc(p.nome)}"></div>
        <div class="linha-campos">
          <div class="campo"><label for="p-qtd">Quantidade atual</label><input id="p-qtd" type="number" min="0" required value="${p.quantidade}" inputmode="numeric"></div>
          <div class="campo"><label for="p-min">Avisar quando ≤</label><input id="p-min" type="number" min="0" required value="${p.minimo}" inputmode="numeric"></div>
        </div>
        <div class="campo"><label for="p-un">Unidade</label><input id="p-un" value="${esc(p.unidade || '')}" placeholder="un, cx, rolo, L"></div>
        <div class="acoes">${novo ? '' : `<button type="button" class="botao perigo" data-acao="apagar-produto" data-id="${p.id}">${I.lixo}</button>`}<button type="button" class="botao" data-acao="fechar-folha">Cancelar</button><button type="submit" class="botao primario">Guardar</button></div>
      </form>`, (f) => {
      $('#f-produto', f).onsubmit = (ev) => {
        ev.preventDefault();
        const dados = { nome: $('#p-nome').value.trim(), quantidade: Math.max(0, Number($('#p-qtd').value) || 0), minimo: Math.max(0, Number($('#p-min').value) || 0), unidade: $('#p-un').value.trim() };
        if (!dados.nome) return;
        if (novo) E().stock.push({ id: Dados.id(), ...dados }); else Object.assign(porId(E().stock, p.id), dados);
        Dados.guardar(); fecharFolha(); desenhar();
      };
    });
  }

  // --- Em falta ----------------------------------------------------------------
  function ecraFalta() {
    const st = emFaltaStock();
    const jaNasCompras = (nome) => E().compras.some((c) => !c.feito && normal(c.nome) === normal(nome));
    return `<div class="pagina">
      <div class="cabeca"><h2>Em falta</h2><span class="meta">${contarEmFalta()} coisas</span><button class="voltar" data-acao="ir" data-pagina="agenda" aria-label="Voltar à agenda">${I.seta_e} Voltar</button></div>
      <form id="f-falta" class="pesquisa" style="padding-right:4px">${I.alerta}<input id="falta-nome" placeholder="Falta algo? (ex.: lâmpada, cadeira 2 avariada)" autocomplete="off"><button class="botao pequeno primario" type="submit">Anotar</button></form>
      <div class="sec-titulo">Stock abaixo do mínimo</div>
      <div class="lista">${st.length === 0 ? '<div class="vazio">Stock em dia.</div>' : st.map((p) => `
        <div class="item"><div class="corpo"><div class="nome">${esc(p.nome)}</div><div class="det">tem ${p.quantidade}, mínimo ${p.minimo}</div></div>
        ${jaNasCompras(p.nome) ? `<button class="pilula bom" data-acao="falta-tirar-compras" data-nome="${esc(p.nome)}" aria-label="Tirar das compras">✓ nas compras</button>` : `<button class="botao pequeno" data-acao="falta-para-compras" data-nome="${esc(p.nome)}" data-nota="${esc(`repor até ${Math.max(p.minimo * 2, p.minimo + 1)} ${p.unidade || ''}`.trim())}">${I.carrinho} Comprar</button>`}</div>`).join('')}</div>
      <div class="sec-titulo">Outras faltas e avarias</div>
      <div class="lista">${E().faltas.length === 0 ? '<div class="vazio">Nada anotado.</div>' : E().faltas.map((f) => `
        <div class="item"><div class="corpo"><div class="nome">${esc(f.nome)}</div><div class="det">${esc(f.nota || '')}${f.criadoEm ? ` · ${dataBonita(f.criadoEm)}` : ''}</div></div>
        ${jaNasCompras(f.nome) ? `<button class="pilula bom" data-acao="falta-tirar-compras" data-nome="${esc(f.nome)}" aria-label="Tirar das compras">✓ nas compras</button>` : `<button class="botao-icone" data-acao="falta-para-compras" data-nome="${esc(f.nome)}" data-nota="" aria-label="Pôr nas compras">${I.carrinho}</button>`}
        <button class="botao-icone" data-acao="falta-resolvida" data-id="${f.id}" aria-label="Resolvido">${I.check}</button></div>`).join('')}</div>
    </div>`;
  }

  // --- Definições --------------------------------------------------------------
  // --- Notificações (push) dos lembretes das despesas -------------------------
  // O telemóvel dá permissão e regista-se no Supabase (tabela push_subs). Todos os dias de
  // manhã, um trabalho no GitHub (ferramentas/enviar-lembretes.mjs) lê os lembretes à porta e
  // envia a notificação a cada telemóvel registado. No iPhone só funciona com a app instalada
  // no ecrã inicial (iOS 16.4 ou mais recente).
  const PUSH_LOCAL = 'barbearia.push.v1';
  const ehIOS = () => /iPhone|iPad|iPod/.test(navigator.userAgent);
  const instalada = () => !!(navigator.standalone || window.matchMedia('(display-mode: standalone)').matches);
  const suportaPush = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window && !!(window.CONFIG_PUSH && window.CONFIG_PUSH.chavePublica);
  const pushLigado = () => { try { return localStorage.getItem(PUSH_LOCAL) === '1'; } catch (e) { return false; } };
  const chaveVapid = (b64) => { const pad = '='.repeat((4 - b64.length % 4) % 4); const bin = atob((b64 + pad).replace(/-/g, '+').replace(/_/g, '/')); return Uint8Array.from(bin, (c) => c.charCodeAt(0)); };
  function cartaoNotificacoes() {
    const perm = 'Notification' in window ? Notification.permission : 'default';
    let estado, botoes;
    if (!suportaPush()) {
      estado = ehIOS() && !instalada()
        ? 'No iPhone, as notificações só funcionam com a app instalada no ecrã inicial: Safari → Partilhar → “Adicionar ao ecrã principal”, e abrir a partir daí.'
        : 'Este telemóvel ou browser não suporta notificações.';
      botoes = '';
    } else if (perm === 'denied') {
      estado = 'As notificações estão bloqueadas para esta app nas definições do telemóvel. Para voltar a ativar: Definições do telemóvel → Notificações → Barbearia.';
      botoes = '';
    } else if (pushLigado() && perm === 'granted') {
      estado = 'Ligadas neste telemóvel. Todos os dias de manhã recebes os lembretes das despesas que estão à porta ou atrasados.';
      botoes = `<div class="acoes"><button class="botao" data-acao="push-testar">Testar</button><button class="botao" data-acao="push-desligar">Desligar</button></div>`;
    } else {
      estado = 'Recebe os lembretes das despesas como notificação, todos os dias de manhã, mesmo com a app fechada.';
      botoes = `<button class="botao primario largo" data-acao="push-ligar">Ativar neste telemóvel</button>`;
    }
    return `<div class="cartao"><h3>Notificações</h3>
      <div class="ajuda" style="font-size:13px;color:var(--texto-2);margin-bottom:10px">${estado}</div>${botoes}</div>`;
  }
  async function ligarPush() {
    if (!Sinc.temSessao) { toast('Entra primeiro na agenda partilhada'); return; }
    try {
      const perm = await Notification.requestPermission();
      if (perm !== 'granted') { toast('Sem permissão para notificações'); desenhar(); return; }
      const reg = await navigator.serviceWorker.ready;
      let sub = await reg.pushManager.getSubscription();
      if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: chaveVapid(window.CONFIG_PUSH.chavePublica) });
      const aparelho = `${ehIOS() ? 'iPhone' : /Android/.test(navigator.userAgent) ? 'Android' : 'Outro'} · ${Sinc.emailSessao()}`;
      await Sinc.guardarPush(sub.toJSON(), aparelho);
      try { localStorage.setItem(PUSH_LOCAL, '1'); } catch (e) { /* ignora */ }
      toast('Notificações ativas neste telemóvel'); desenhar();
    } catch (e) {
      const msg = String(e && e.message || e);
      toast(/push_subs|relation|permission denied|42P01/i.test(msg) ? 'Falta criar a tabela no Supabase (supabase-push.sql)' : `Não deu: ${msg.slice(0, 80)}`);
    }
  }
  async function desligarPush() {
    try {
      const reg = await navigator.serviceWorker.ready; const sub = await reg.pushManager.getSubscription();
      if (sub) { try { await Sinc.apagarPush(sub.endpoint); } catch (e) { /* sem rede: fica no servidor até falhar */ } await sub.unsubscribe(); }
    } catch (e) { /* ignora */ }
    try { localStorage.removeItem(PUSH_LOCAL); } catch (e) { /* ignora */ }
    toast('Notificações desligadas'); desenhar();
  }
  async function testarPush() {
    try {
      const reg = await navigator.serviceWorker.ready;
      await reg.showNotification('Barbearia dos Redondos', { body: 'As notificações estão a funcionar neste telemóvel. Os lembretes chegam de manhã.', icon: './icones/icone-192.png', tag: 'teste' });
    } catch (e) { toast(`Não deu: ${String(e && e.message || e).slice(0, 80)}`); }
  }
  function ecraDefinicoes() {
    const d = E().definicoes;
    const horas = []; for (let m = 6 * 60; m <= 23 * 60; m += 30) horas.push(m);
    const opcoesHora = (sel) => horas.map((m) => `<option value="${m}" ${m === sel ? 'selected' : ''}>${hm(m)}</option>`).join('');
    const instalavel = !window.matchMedia('(display-mode: standalone)').matches && !navigator.standalone;
    return `<div class="pagina">
      <div class="cabeca"><h2>Definições</h2><button class="voltar" data-acao="ir" data-pagina="agenda" aria-label="Voltar à agenda">${I.seta_e} Voltar</button></div>
      ${instalavel ? `<div class="cartao instalar"><h3>Instalar no telemóvel</h3>
        <div style="font-size:14px">Para abrir como app, com ícone no ecrã inicial:</div>
        <ol><li><b>iPhone</b> (Safari): botão Partilhar → “Adicionar ao ecrã principal”.</li><li><b>Android</b> (Chrome): menu ⋮ → “Instalar aplicação” ou “Adicionar ao ecrã inicial”.</li></ol>
        <button id="btn-instalar" class="botao primario largo oculto" style="margin-top:10px" data-acao="instalar">Instalar agora</button></div>` : ''}
      <div class="cartao"><h3>Luzes de fundo</h3>
        <div class="linha-campos">
          <div class="campo"><label for="d-luz-forca">Intensidade</label><select id="d-luz-forca" data-luz="forca">${[['nenhumas', 'Nenhumas'], ['fracas', 'Fracas'], ['normais', 'Normais'], ['fortes', 'Fortes']].map(([v, t]) => `<option value="${v}" ${(d.luzes || {}).forca === v || (!(d.luzes || {}).forca && v === 'fracas') ? 'selected' : ''}>${t}</option>`).join('')}</select></div>
          <div class="campo"><label for="d-luz-cor">Cor</label><select id="d-luz-cor" data-luz="cor">${[['vermelho-azul', 'Vermelho e azul'], ['vermelho', 'Vermelho'], ['azul', 'Azul'], ['branco', 'Branco'], ['dourado', 'Dourado']].map(([v, t]) => `<option value="${v}" ${(d.luzes || {}).cor === v || (!(d.luzes || {}).cor && v === 'vermelho-azul') ? 'selected' : ''}>${t}</option>`).join('')}</select></div>
        </div>
      </div>
      <div class="cartao"><h3>Barbeiros</h3>
        <div class="lista">${E().barbeiros.map((b) => `<button class="item" data-acao="editar-barbeiro" data-id="${b.id}"><div class="avatar cor" style="background:${b.cor};--brilho:${b.cor}80">${esc(iniciais(b.nome))}</div><div class="corpo"><div class="nome">${esc(b.nome)}</div><div class="det">${b.ativo === false ? 'inativo' : 'ativo'}${d.euSou === b.id ? ' · este telemóvel' : ''}</div></div><div class="dir">${I.seta_d}</div></button>`).join('')}</div>
        <button class="botao largo" style="margin-top:8px" data-acao="editar-barbeiro">${I.mais_} Adicionar barbeiro</button>
        <div class="campo" style="margin-top:12px"><label for="d-eu">Quem usa este telemóvel</label>
          <select id="d-eu" data-def="euSou"><option value="">Sem preferência</option>${E().barbeiros.map((b) => `<option value="${b.id}" ${d.euSou === b.id ? 'selected' : ''}>${esc(b.nome)}</option>`).join('')}</select>
          <div class="ajuda">As marcações novas ficam logo com este barbeiro escolhido.</div></div>
      </div>
      <div class="cartao"><h3>Horário</h3>
        <div class="linha-campos">
          <div class="campo"><label for="d-abre">Abre</label><select id="d-abre" data-def="abertura">${opcoesHora(d.abertura)}</select></div>
          <div class="campo"><label for="d-fecha">Fecha</label><select id="d-fecha" data-def="fecho">${opcoesHora(d.fecho)}</select></div>
        </div>
        <div class="campo"><label>Dias abertos</label><div class="dias">${[1, 2, 3, 4, 5, 6, 0].map((i) => `<button class="${d.diasFechados.includes(i) ? '' : 'aberto'}" data-acao="dia-toggle" data-i="${i}">${DIAS_C[i]}</button>`).join('')}</div></div>
      </div>
      <div class="cartao"><h3>Mensagem ao cliente</h3>
        <div class="ajuda" style="font-size:13px;color:var(--texto-2);margin-bottom:10px">O botão <b>SMS</b> numa marcação abre as Mensagens com o número do cliente e este texto já escrito. Podes usar: <code>{nome}</code> <code>{data}</code> <code>{hora}</code> <code>{barbeiro}</code> <code>{servico}</code> <code>{barbearia}</code>.</div>
        <div class="campo"><label for="d-sms">Texto</label><textarea id="d-sms" data-def="sms" rows="4" placeholder="${esc(SMS_POR_OMISSAO)}">${esc(d.sms || '')}</textarea></div>
        <div class="ajuda" style="font-size:12px;color:var(--texto-3);margin-top:6px">Vazio = o texto de exemplo acima.</div>
      </div>
      ${Sinc.ativo ? cartaoNotificacoes() : ''}
      ${Sinc.ativo ? `<div class="cartao"><h3>Agenda partilhada</h3>
        <div style="display:flex;align-items:center;gap:10px;margin-bottom:12px"><span class="ponto" style="background:${{ 'ao-vivo': 'var(--bom)', 'a-enviar': 'var(--aviso)', 'sem-rede': 'var(--mau)' }[Sinc.estado] || 'var(--texto-3)'};color:${{ 'ao-vivo': 'var(--bom)', 'a-enviar': 'var(--aviso)', 'sem-rede': 'var(--mau)' }[Sinc.estado] || 'transparent'}"></span><span style="font-size:14px">${{ 'ao-vivo': 'Ao vivo', 'a-enviar': 'A enviar…', 'sem-rede': 'Sem rede: guarda aqui e envia depois', desligado: 'Desligada' }[Sinc.estado] || Sinc.estado}</span></div>
        <div class="ajuda" style="font-size:13px;color:var(--texto-2);margin-bottom:10px">Entrou como <b>${esc(Sinc.emailSessao())}</b>${Sinc.espacos.length > 1 ? `, com acesso a ${Sinc.espacos.length} agendas. Agenda em uso: <b>${esc(E().definicoes.nome)}</b>. Para mudar, toca no logótipo.` : '. Todos os telemóveis com esta conta veem e mudam a mesma agenda.'}</div>
        <button class="botao largo" data-acao="sair">Sair desta conta</button>
      </div>` : ''}
      <div class="cartao"><h3>Dados</h3>
        <div class="ajuda" style="font-size:13px;color:var(--texto-2);margin-bottom:10px">${Sinc.ativo ? 'Exportar faz uma cópia de segurança da agenda toda em ficheiro.' : 'Nesta amostra os dados ficam guardados neste telemóvel. Exporta para fazer cópia ou passar para outro.'}</div>
        <div class="acoes"><button class="botao" data-acao="exportar">Exportar</button><label class="botao" style="cursor:pointer">Importar<input type="file" id="d-importar" accept="application/json,.json" class="oculto"></label></div>
        <div class="acoes"><button class="botao perigo" data-acao="apagar-tudo">Apagar tudo</button></div>
      </div>
      <p class="vazio" style="font-size:12px;padding:8px">Agenda Barbearia · versão de amostra</p>
      <p class="vazio" id="diag" style="font-size:11px;padding:0 8px 8px;line-height:1.5"></p>
    </div>`;
  }
  function formBarbeiro(b) {
    const novo = !b; b = b || { nome: '', cor: Dados.CORES[E().barbeiros.length % Dados.CORES.length], ativo: true };
    const futuras = novo ? 0 : E().marcacoes.filter((m) => m.barbeiroId === b.id && m.data >= Dados.hoje() && m.estado === 'marcado').length;
    abrirFolha(novo ? 'Novo barbeiro' : 'Editar barbeiro', `
      <form id="f-barbeiro">
        <div class="campo"><label for="b-nome">Nome</label><input id="b-nome" required value="${esc(b.nome)}" autocomplete="off"></div>
        <div class="campo"><label>Cor na agenda</label><div class="cores" id="b-cores">${Dados.CORES.map((c) => `<button type="button" class="${c === b.cor ? 'sel' : ''}" style="background:${c}" data-cor="${c}" aria-label="Cor ${c}"></button>`).join('')}</div></div>
        ${novo ? '' : `<div class="campo"><label><input type="checkbox" id="b-ativo" ${b.ativo !== false ? 'checked' : ''}> Aparece na agenda (desliga em férias ou se saiu)</label></div>`}
        <div class="acoes">${novo ? '' : `<button type="button" class="botao perigo" data-acao="apagar-barbeiro" data-id="${b.id}">${I.lixo} Remover</button>`}<button type="button" class="botao" data-acao="fechar-folha">Cancelar</button><button type="submit" class="botao primario">Guardar</button></div>
        ${futuras ? `<p class="ajuda" style="margin-top:10px;color:var(--texto-2);font-size:13px">Tem ${futuras} marcaç${futuras === 1 ? 'ão' : 'ões'} por vir.</p>` : ''}
      </form>`, (f) => {
      let cor = b.cor;
      $('#b-cores', f).onclick = (ev) => { const bt = ev.target.closest('[data-cor]'); if (!bt) return; cor = bt.dataset.cor; f.querySelectorAll('#b-cores button').forEach((x) => x.classList.toggle('sel', x === bt)); };
      $('#f-barbeiro', f).onsubmit = (ev) => {
        ev.preventDefault();
        const nome = $('#b-nome').value.trim(); if (!nome) return;
        if (novo) E().barbeiros.push({ id: 'b-' + Dados.id(), nome, cor, ativo: true });
        else Object.assign(barbeiro(b.id), { nome, cor, ativo: $('#b-ativo').checked });
        Dados.guardar(); fecharFolha(); toast(novo ? `${nome} adicionado` : 'Guardado'); desenhar();
      };
      if (novo) setTimeout(() => $('#b-nome').focus(), 100);
    });
  }
  async function apagarBarbeiro(id) {
    const b = barbeiro(id); if (!b) return;
    const futuras = E().marcacoes.filter((m) => m.barbeiroId === id && m.data >= Dados.hoje() && m.estado === 'marcado');
    const outros = E().barbeiros.filter((x) => x.id !== id && x.ativo !== false);
    let destino = null;
    if (futuras.length) {
      if (!outros.length) {
        if (!await confirmar(`Remover ${b.nome}?`, `As ${futuras.length} marcações por vir dele ficam sem barbeiro e deixam de aparecer na agenda.`, 'Remover', true)) return;
      } else {
        destino = await dialogo({ titulo: `Remover ${b.nome}?`, texto: `Tem ${futuras.length} marcações por vir. Passá-las para quem?`,
          botoes: [{ texto: 'Cancelar', valor: null }, ...outros.map((o) => ({ texto: o.nome, valor: o.id })), { texto: 'Deixar sem barbeiro', valor: 'nenhum', classe: 'perigo' }] });
        if (destino === null) return;
      }
    } else if (!await confirmar(`Remover ${b.nome}?`, 'As marcações antigas ficam no histórico dos clientes.', 'Remover', true)) return;
    if (destino && destino !== 'nenhum') futuras.forEach((m) => { m.barbeiroId = destino; });
    E().barbeiros = E().barbeiros.filter((x) => x.id !== id);
    if (E().definicoes.euSou === id) E().definicoes.euSou = '';
    if (ui.filtro === id) ui.filtro = 'todos';
    Dados.guardar(); fecharFolha(); toast(`${b.nome} removido`); desenhar();
  }

  // ------------------------------------------- 4) marcar / editar marcação
  function conflitos(m) {
    return E().marcacoes.filter((o) => o.id !== m.id && o.data === m.data && o.barbeiroId === m.barbeiroId && o.estado !== 'faltou'
      && o.inicio < m.inicio + m.duracao && m.inicio < o.inicio + o.duracao);
  }
  const fimDoMesSeguinte = (iso) => { const d = dataObj(iso); return Dados.dataISO(new Date(d.getFullYear(), d.getMonth() + 2, 0)); };
  // Duração como lista (sem teclado): os tempos dos serviços como base, mais 1 h, 1 h 15 e 1 h 30.
  const duracaoBonita = (d) => d < 60 ? `${d} min` : d % 60 === 0 ? `${d / 60} h` : `${Math.floor(d / 60)} h ${String(d % 60).padStart(2, '0')}`;
  function opcoesDuracao(atual) {
    const base = new Set(E().servicos.filter((x) => x.ativo !== false).map((x) => Number(x.duracao)).filter((d) => d > 0));
    [60, 75, 90].forEach((d) => base.add(d));
    if (atual > 0) base.add(Number(atual));
    return [...base].sort((a, b) => a - b).map((d) => `<option value="${d}" ${d === Number(atual) ? 'selected' : ''}>${duracaoBonita(d)}</option>`).join('');
  }
  function formMarcacao(pre = {}) {
    const d = E().definicoes;
    const existente = pre.id ? porId(E().marcacoes, pre.id) : null;
    const servs = E().servicos.filter((s) => s.ativo !== false || (existente && existente.servicoId === s.id));
    const barbs = barbeirosAtivos();
    if (!barbs.length) { toast('Primeiro adiciona um barbeiro em Definições'); return; }
    if (!servs.length) { toast('Primeiro cria um serviço'); return; }
    let m = existente ? { ...existente } : {
      id: null, data: pre.data || ui.data, barbeiroId: pre.barbeiroId || (ui.filtro !== 'todos' ? ui.filtro : d.euSou) || barbs[0].id,
      inicio: pre.inicio ?? proximaHoraLivre(pre.barbeiroId || d.euSou || barbs[0].id, pre.data || ui.data),
      servicoId: servs[0].id, duracao: servs[0].duracao, clienteId: pre.clienteId || null, estado: 'marcado', nota: '',
    };
    if (!barbs.some((b) => b.id === m.barbeiroId)) m.barbeiroId = barbs[0].id;
    const cli = m.clienteId ? cliente(m.clienteId) : null;
    const horas = []; for (let t = d.abertura; t < d.fecho; t += d.passo || 15) horas.push(t);
    if (!horas.includes(m.inicio)) horas.push(m.inicio), horas.sort((a, b) => a - b);

    abrirFolha(existente ? 'Editar marcação' : 'Marcar', `
      <form id="f-marc">
        <div class="campo"><label for="m-cliente">Cliente</label><input id="m-cliente" required autocomplete="off" placeholder="Nome (escreve para procurar)" value="${esc(cli ? cli.nome : (m.clienteNome || ''))}"></div>
        <div class="sugestoes oculto" id="m-sug"></div>
        <div class="campo" id="m-tel-campo" ${cli ? 'style="display:none"' : ''}><label for="m-tel">Telefone (cliente novo)</label><input id="m-tel" type="tel" inputmode="tel" placeholder="9xx xxx xxx"></div>
        <div class="campo"><label>Barbeiro</label><div class="chips" id="m-barb">${barbs.map((b) => `<button type="button" class="chip ${b.id === m.barbeiroId ? 'ativo' : ''}" data-b="${b.id}"><span class="ponto" style="background:${b.cor}"></span>${esc(b.nome)}</button>`).join('')}</div></div>
        <div class="campo"><label for="m-serv">Serviço</label><select id="m-serv">${servs.map((s) => `<option value="${s.id}" ${s.id === m.servicoId ? 'selected' : ''}>${esc(s.nome)} · ${s.duracao} min · ${euros(s.preco)}</option>`).join('')}</select></div>
        <div class="linha-campos">
          <div class="campo"><label for="m-dia-btn">Dia</label><button type="button" class="campo-botao" id="m-dia-btn">${DIAS_C[dataObj(m.data).getDay()]}, ${dataBonita(m.data)}</button><input type="hidden" id="m-data" value="${m.data}"></div>
          <div class="campo"><label for="m-hora">Hora</label><select id="m-hora">${horas.map((t) => `<option value="${t}" ${t === m.inicio ? 'selected' : ''}>${hm(t)}</option>`).join('')}</select></div>
        </div>
        <div id="m-cal" class="cal oculto"></div>
        ${existente ? '' : `<div class="linha-campos">
          <div class="campo"><label for="m-rep">Repetir</label><select id="m-rep"><option value="0">Não repete</option><option value="7">Todas as semanas</option><option value="14">De 2 em 2 semanas</option><option value="21">De 3 em 3 semanas</option><option value="28">De 4 em 4 semanas</option></select></div>
          <div class="campo" id="m-ate-campo" style="visibility:hidden"><label for="m-ate">Até</label><input id="m-ate" type="date" value="${fimDoMesSeguinte(m.data)}"></div>
        </div>`}
        <div class="linha-campos">
          <div class="campo"><label for="m-dur">Duração</label><select id="m-dur">${opcoesDuracao(m.duracao)}</select></div>
          <div class="campo"><label for="m-nota">Nota</label><input id="m-nota" value="${esc(m.nota || '')}" placeholder="ex.: degradê baixo"></div>
        </div>
        <div id="m-aviso"></div>
        <div class="acoes">${existente ? `<button type="button" class="botao perigo" data-acao="apagar-marcacao" data-id="${existente.id}" aria-label="Apagar">${I.lixo}</button>` : ''}<button type="button" class="botao" data-acao="fechar-folha">Cancelar</button><button type="submit" class="botao primario">${existente ? 'Guardar' : 'Marcar'}</button></div>
      </form>`, (f) => {
      const inCli = $('#m-cliente', f), sug = $('#m-sug', f), telCampo = $('#m-tel-campo', f);
      let clienteId = m.clienteId;
      const mostrarSug = () => {
        const q = normal(inCli.value.trim());
        if (clienteId && cliente(clienteId) && normal(cliente(clienteId).nome) === q) { sug.classList.add('oculto'); return; }
        clienteId = null; telCampo.style.display = '';
        if (!q) { sug.classList.add('oculto'); return; }
        const lista = E().clientes.filter((c) => normal(c.nome).includes(q) || (c.telefone || '').replace(/\s/g, '').includes(q)).slice(0, 6);
        sug.innerHTML = lista.map((c) => `<button type="button" data-c="${c.id}">${esc(c.nome)}<small>${esc(c.telefone || '')}</small></button>`).join('')
          + `<button type="button" data-c="novo">+ Novo cliente “${esc(inCli.value.trim())}”</button>`;
        sug.classList.remove('oculto');
      };
      inCli.oninput = mostrarSug;
      inCli.onfocus = () => { if (!clienteId) mostrarSug(); };
      sug.onclick = (ev) => {
        const b = ev.target.closest('[data-c]'); if (!b) return;
        if (b.dataset.c === 'novo') { clienteId = null; telCampo.style.display = ''; $('#m-tel', f).focus(); }
        else { clienteId = b.dataset.c; inCli.value = cliente(clienteId).nome; telCampo.style.display = 'none'; }
        sug.classList.add('oculto'); verAviso(); if (!cal.classList.contains('oculto')) desenharCal();
      };
      // --- calendário com vários dias e os dias em que o cliente já vem ---
      const dias = new Set([m.data]); let mesCal = m.data.slice(0, 7);
      const btnDia = $('#m-dia-btn', f), cal = $('#m-cal', f), inData = $('#m-data', f);
      const diasOrd = () => [...dias].sort();
      const resumoDias = () => { const arr = diasOrd(); if (arr.length === 1) return `${DIAS_C[dataObj(arr[0]).getDay()]}, ${dataBonita(arr[0])}`; const nums = arr.slice(0, 4).map((x) => dataBonita(x)); return `${arr.length} dias: ${nums.join(', ')}${arr.length > 4 ? '…' : ''}`; };
      function desenharCal() {
        const [ano, mes1] = mesCal.split('-').map(Number); const mes = mes1 - 1;
        const nDias = new Date(ano, mes + 1, 0).getDate(), desloc = (new Date(ano, mes, 1).getDay() + 6) % 7, hoje = Dados.hoje();
        const doCliente = {}; if (clienteId) E().marcacoes.forEach((x) => { if (x.clienteId === clienteId && x.id !== m.id) (doCliente[x.data] = doCliente[x.data] || []).push(x); });
        const cels = []; for (let i = 0; i < desloc; i++) cels.push('<span class="dia-mes fora"></span>');
        for (let dia = 1; dia <= nDias; dia++) {
          const iso = Dados.dataISO(new Date(ano, mes, dia)); const dow = new Date(ano, mes, dia).getDay();
          const cls = ['dia-mes', dias.has(iso) ? 'sel' : '', iso === hoje ? 'hoje' : '', E().definicoes.diasFechados.includes(dow) ? 'fechado' : '', Dados.feriado(iso) ? 'feriado' : '', iso < hoje ? 'passado' : '', doCliente[iso] ? 'cliente' : ''].filter(Boolean).join(' ');
          cels.push(`<button type="button" class="${cls}" data-d="${iso}" aria-label="${dia}${doCliente[iso] ? ', o cliente já vem às ' + hm(doCliente[iso][0].inicio) : ''}"><span class="num">${dia}</span>${doCliente[iso] ? `<span class="qtd">${hm(doCliente[iso][0].inicio)}</span>` : ''}</button>`);
        }
        const nomeCli = clienteId && cliente(clienteId) ? cliente(clienteId).nome : '';
        const proximas = clienteId ? E().marcacoes.filter((x) => x.clienteId === clienteId && x.id !== m.id && x.data >= hoje).sort((p, q) => (p.data + hm(p.inicio)).localeCompare(q.data + hm(q.inicio))).slice(0, 6) : [];
        cal.innerHTML = `<div class="cal-nav"><button type="button" class="botao-icone" data-cal="-1" aria-label="Mês anterior">${I.seta_e}</button><strong>${MESES_L[mes]} ${ano}</strong><button type="button" class="botao-icone" data-cal="1" aria-label="Mês seguinte">${I.seta_d}</button></div>
          <div class="mes-sem">${['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'].map((s) => `<span>${s}</span>`).join('')}</div>
          <div class="mes-grelha">${cels.join('')}</div>
          <div class="cal-cliente">${clienteId ? (proximas.length ? `<b>${esc(nomeCli)}</b> já vem: ${proximas.map((x) => `${dataBonita(x.data)} às ${hm(x.inicio)}`).join(' · ')}` : `<b>${esc(nomeCli)}</b> não tem mais marcações. Os dias dele ficariam a verde.`) : 'Escolhe o cliente e os dias em que ele já vem ficam a verde.'}</div>
          ${existente ? '' : '<div class="cal-dica">Toca em vários dias para marcar todos de uma vez</div>'}`;
      }
      cal.onclick = (ev) => {
        const nav = ev.target.closest('[data-cal]'); const dd = ev.target.closest('[data-d]');
        if (nav) { const [ano, mes1] = mesCal.split('-').map(Number); const n = new Date(ano, mes1 - 1 + Number(nav.dataset.cal), 1); mesCal = `${n.getFullYear()}-${Dados.pad(n.getMonth() + 1)}`; desenharCal(); return; }
        if (!dd) return;
        const iso = dd.dataset.d;
        if (existente) dias.clear(), dias.add(iso);
        else if (dias.has(iso)) { if (dias.size > 1) dias.delete(iso); }
        else dias.add(iso);
        inData.value = diasOrd()[0]; btnDia.textContent = resumoDias(); desenharCal(); verAviso();
      };
      btnDia.onclick = () => { cal.classList.toggle('oculto'); if (!cal.classList.contains('oculto')) { mesCal = diasOrd()[0].slice(0, 7); desenharCal(); setTimeout(() => cal.scrollIntoView({ block: 'nearest', behavior: 'smooth' }), 50); } };
      $('#m-barb', f).onclick = (ev) => { const b = ev.target.closest('[data-b]'); if (!b) return; m.barbeiroId = b.dataset.b; f.querySelectorAll('#m-barb .chip').forEach((x) => x.classList.toggle('ativo', x === b)); verAviso(); };
      $('#m-serv', f).onchange = () => { const s = servico($('#m-serv').value); if (s) { const sel = $('#m-dur'); if (![...sel.options].some((o) => Number(o.value) === Number(s.duracao))) sel.innerHTML = opcoesDuracao(s.duracao); sel.value = String(s.duracao); } verAviso(); };
      ['#m-data', '#m-hora', '#m-dur'].forEach((sel) => { $(sel, f).onchange = verAviso; });
      const selRep = $('#m-rep', f);
      if (selRep) selRep.onchange = () => { $('#m-ate-campo', f).style.visibility = Number(selRep.value) ? 'visible' : 'hidden'; verAviso(); };
      function lerForm() {
        return { ...m, data: $('#m-data').value, inicio: Number($('#m-hora').value), duracao: Math.max(5, Number($('#m-dur').value) || 15), servicoId: $('#m-serv').value, nota: $('#m-nota').value.trim() };
      }
      function verAviso() {
        const x = lerForm(); const c = conflitos(x); const av = $('#m-aviso', f);
        const dia = dataObj(x.data).getDay();
        let html = '';
        if (E().definicoes.diasFechados.includes(dia)) html += `<div class="aviso-caixa">${DIAS[dia]} está marcado como dia fechado.</div>`;
        const fer = Dados.feriado(x.data); if (fer) html += `<div class="aviso-caixa">${dataBonita(x.data)} é feriado (${esc(fer)}).</div>`;
        const outrosDias = typeof dias !== 'undefined' ? [...dias].filter((dd) => dd !== x.data) : [];
        outrosDias.forEach((dd) => conflitos({ ...x, data: dd }).forEach((o) => c.push({ ...o, _dia: dd })));
        if (c.length) html += `<div class="aviso-caixa">${(barbeiro(x.barbeiroId) || {}).nome || 'Este barbeiro'} já tem ${c.map((o) => `${esc(nomeCliente(o))} às ${hm(o.inicio)}${o._dia ? ' (' + dataBonita(o._dia) + ')' : ''}`).join(', ')} nessa altura. Podes marcar na mesma.</div>`;
        av.innerHTML = html;
      }
      verAviso();
      $('#f-marc', f).onsubmit = (ev) => {
        ev.preventDefault();
        const nome = inCli.value.trim(); if (!nome) return;
        if (!clienteId) {
          const igual = E().clientes.find((c) => normal(c.nome) === normal(nome));
          if (igual) clienteId = igual.id;
          else { const novo = { id: Dados.id(), nome, telefone: $('#m-tel', f).value.trim(), notas: '', criadoEm: Dados.hoje() }; E().clientes.push(novo); clienteId = novo.id; }
        }
        const x = { ...lerForm(), clienteId };
        delete x.clienteNome;
        let criadas = 1;
        if (existente) Object.assign(existente, x);
        else {
          const passo = selRep ? Number(selRep.value) : 0;
          const ate = passo ? ($('#m-ate', f).value || x.data) : x.data;
          // todos os dias escolhidos no calendário; com "Repetir", cada um repete-se até à data
          const datas = new Set();
          diasOrd().forEach((d0) => { if (passo && ate > d0) { for (let dia = d0; dia <= ate && datas.size < 60; dia = Dados.somaDias(dia, passo)) datas.add(dia); } else datas.add(d0); });
          const lista = [...datas].sort(); criadas = lista.length;
          if (lista.length > 1) { const serieId = Dados.id(); lista.forEach((dia) => E().marcacoes.push({ ...x, id: Dados.id(), data: dia, serieId })); x.data = lista[0]; }
          else { x.id = Dados.id(); x.data = lista[0]; E().marcacoes.push(x); }
        }
        Dados.guardar(); fecharFolha();
        toast(existente ? 'Marcação guardada' : criadas > 1 ? `Marcado: ${nome}, ${criadas} vezes às ${hm(x.inicio)}` : `Marcado: ${nome} às ${hm(x.inicio)}`);
        ui.data = x.data; ui.jaRolou = true; if (ui.pagina !== 'agenda') ui.pagina = 'agenda';
        desenhar();
      };
      if (!existente && !cli) setTimeout(() => inCli.focus(), 150);
    });
  }
  function proximaHoraLivre(barbeiroId, data) {
    const d = E().definicoes; const passo = d.passo || 15;
    let t = data === Dados.hoje() ? Math.max(d.abertura, Math.ceil(agoraMin() / passo) * passo) : d.abertura;
    const dur = (E().servicos[0] || {}).duracao || 30;
    while (t + dur <= d.fecho) {
      if (!conflitos({ id: null, data, barbeiroId, inicio: t, duracao: dur }).length) return t;
      t += passo;
    }
    return Math.min(t, d.fecho - passo);
  }
  // Mensagem ao cliente: texto modelo (editável nas Definições) com campos preenchidos pela marcação,
  // aberto nas Mensagens do telemóvel já com o número e o texto.
  const SMS_POR_OMISSAO = 'Olá {nome}! Lembramos a sua marcação na {barbearia}: {data} às {hora}, com {barbeiro}. Se não puder vir, avise por favor. Obrigado!';
  function textoSms(m) {
    const b = barbeiro(m.barbeiroId) || {}, s = servico(m.servicoId) || {};
    const modelo = (E().definicoes.sms || '').trim() || SMS_POR_OMISSAO;
    const campos = { nome: nomeCliente(m), data: `${diaSemana(m.data)}, ${dataBonita(m.data)}`, hora: hm(m.inicio), barbeiro: b.nome || '', servico: s.nome || '', barbearia: E().definicoes.nome || '' };
    return modelo.replace(/\{(\w+)\}/g, (t, k) => (k in campos ? campos[k] : t));
  }
  function ligacaoSms(numero, texto) {
    const n = String(numero || '').replace(/[^\d+]/g, '');
    // o iPhone quer "&body=", o Android "?body="
    const sep = /iPhone|iPad|iPod/.test(navigator.userAgent) ? '&' : '?';
    return `sms:${n}${sep}body=${encodeURIComponent(texto)}`;
  }
  function abrirMarcacao(id) {
    const m = porId(E().marcacoes, id); if (!m) return;
    const b = barbeiro(m.barbeiroId) || {}, s = servico(m.servicoId) || {}, c = cliente(m.clienteId);
    // "chegou" já não se usa; uma marcação antiga nesse estado mostra-se como Marcado
    const estadoAtual = m.estado === 'chegou' ? 'marcado' : m.estado;
    const est = (v, t) => `<button class="botao ${estadoAtual === v ? 'sel' : ''}" data-acao="estado" data-id="${m.id}" data-v="${v}">${t}</button>`;
    abrirFolha(nomeCliente(m), `
      <dl class="detalhe-grelha">
        <dt>Quando</dt><dd>${diaSemana(m.data)}, ${dataBonita(m.data)} às ${hm(m.inicio)} (${m.duracao} min)</dd>
        <dt>Barbeiro</dt><dd><span class="ponto" style="background:${b.cor || 'var(--linha)'}"></span>${esc(b.nome || 'sem barbeiro')}</dd>
        <dt>Serviço</dt><dd>${esc(s.nome || '—')}${s.preco != null ? ` · ${euros(s.preco)}` : ''}</dd>
        <dt>Telefone</dt><dd>${c && c.telefone ? `<a href="tel:${esc(c.telefone.replace(/\s/g, ''))}">${esc(c.telefone)}</a>` : '—'}</dd>
        ${m.nota ? `<dt>Nota</dt><dd>${esc(m.nota)}</dd>` : ''}
        ${m.serieId ? `<dt>Repete</dt><dd style="font-weight:400">faz parte de uma série de ${E().marcacoes.filter((x) => x.serieId === m.serieId).length}</dd>` : ''}
        ${c && c.notas ? `<dt>Cliente</dt><dd style="font-weight:400">${esc(c.notas)}</dd>` : ''}
      </dl>
      <div class="estado-botoes">${est('marcado', 'Marcado')}${est('faltou', 'Faltou')}${est('feito', 'Feito ✓')}</div>
      <div class="acoes">
        <button class="botao perigo" data-acao="apagar-marcacao" data-id="${m.id}" aria-label="Apagar">${I.lixo}</button>
        ${c && c.telefone ? `<a class="botao sms" href="${esc(ligacaoSms(c.telefone, textoSms(m)))}" aria-label="Enviar mensagem ao cliente">SMS</a>` : ''}
        ${c ? `<button class="botao" data-acao="abrir-cliente" data-id="${c.id}">Ficha</button>` : ''}
        <button class="botao primario" data-acao="editar-marcacao" data-id="${m.id}">Editar</button>
      </div>`);
  }
  async function apagarMarcacao(id) {
    const m = porId(E().marcacoes, id); if (!m) return;
    const seguintes = m.serieId ? E().marcacoes.filter((x) => x.serieId === m.serieId && x.data >= m.data) : [];
    if (seguintes.length > 1) {
      const esc = await dialogo({ titulo: 'Apagar marcação?', texto: `${nomeCliente(m)} repete-se: há ${seguintes.length} marcações desta e para a frente.`, botoes: [{ texto: 'Cancelar', valor: 'nao' }, { texto: 'Só esta', valor: 'uma', classe: 'perigo' }, { texto: `Esta e as seguintes (${seguintes.length})`, valor: 'todas', classe: 'perigo' }] });
      if (esc === 'nao' || !esc) return;
      const ids = new Set(esc === 'todas' ? seguintes.map((x) => x.id) : [id]);
      E().marcacoes = E().marcacoes.filter((x) => !ids.has(x.id)); Dados.guardar(); fecharFolha(); desenhar(); return;
    }
    if (!await confirmar('Apagar marcação?', `${nomeCliente(m)}, ${dataBonita(m.data)} às ${hm(m.inicio)}.`, 'Apagar', true)) return;
    E().marcacoes = E().marcacoes.filter((x) => x.id !== id); Dados.guardar(); fecharFolha(); desenhar();
  }

  // --- exportar / importar / logo --------------------------------------------
  function exportar() {
    const txt = Dados.exportar();
    abrirFolha('Exportar dados', `
      <p style="margin:0 0 10px;color:var(--texto-2);font-size:14px">Copia este texto ou descarrega o ficheiro. Para passar para outro telemóvel: Definições → Importar.</p>
      <textarea class="textarea-exportar" id="exp-txt" readonly>${esc(txt)}</textarea>
      <div class="acoes"><button class="botao" id="exp-copiar">Copiar</button><a class="botao primario" id="exp-desc" download="barbearia-${Dados.hoje()}.json">Descarregar</a></div>`, (f) => {
      try { $('#exp-desc', f).href = URL.createObjectURL(new Blob([txt], { type: 'application/json' })); } catch (e) { /* ignora */ }
      $('#exp-copiar', f).onclick = async () => {
        try { await navigator.clipboard.writeText(txt); toast('Copiado'); }
        catch (e) { $('#exp-txt', f).select(); toast('Seleciona e copia o texto'); }
      };
    });
  }
  function importarFicheiro(ficheiro) {
    const r = new FileReader();
    r.onload = async () => {
      if (!await confirmar('Importar dados?', 'Substitui tudo o que está neste telemóvel.', 'Importar', true)) return;
      try { Dados.importar(String(r.result)); toast('Dados importados'); desenhar(); } catch (e) { toast('Ficheiro inválido'); }
    };
    r.readAsText(ficheiro);
  }

  // ------------------------------------------- 5) arranque e eventos
  document.addEventListener('click', async (ev) => {
    if (ui.ignorarCliqueAte && Date.now() < ui.ignorarCliqueAte) { ev.preventDefault(); return; }   // o toque que saiu do modo scroll
    const el = ev.target.closest('[data-acao]'); if (!el) return;
    const a = el.dataset.acao, id = el.dataset.id;
    switch (a) {
      case 'nav': ir(el.dataset.pagina); break;
      case 'ir': ir(el.dataset.pagina); break;
      case 'mais': abrirMais(); break;
      case 'fat-periodo': (ui.fat || (ui.fat = { periodo: 'mes', ref: Dados.hoje() })).periodo = el.dataset.v; desenhar(); break;
      case 'fat-nav': moverFat(Number(el.dataset.n)); desenhar(); break;
      case 'push-ligar': ligarPush(); break;
      case 'push-desligar': desligarPush(); break;
      case 'push-testar': testarPush(); break;
      case 'desp-nav': ui.mesDesp = mesDe(somaMes(mesDesp()) + Number(el.dataset.n)); desenhar(); break;
      case 'desp-hoje': ui.mesDesp = Dados.hoje().slice(0, 7); desenhar(); break;
      case 'desp-mes': ui.mesDesp = el.dataset.mes; desenhar(); ecra.scrollTop = 0; break;
      case 'editar-despesa': formDespesa(porId(despesas(), id)); break;
      case 'apagar-despesa': { const d = porId(despesas(), id); if (!d) break; if (!await confirmar('Apagar?', `${d.nome}${temValor(d) ? ` · ${euros(d.valor)}` : ''}`, 'Apagar', true)) break; E().despesas = despesas().filter((x) => x.id !== id); Dados.guardar(); fecharFolha(); desenhar(); break; }
      case 'fat-hoje': (ui.fat || (ui.fat = { periodo: 'mes', ref: Dados.hoje() })).ref = Dados.hoje(); desenhar(); break;
      case 'fechar-folha': if (el.classList.contains('fundo') && ultimoAlvo && ultimoAlvo !== el && folha.contains(ultimoAlvo) && Date.now() - ultimoToque < 1500) break; fecharFolha(); break;
      case 'dia': ui.data = Dados.somaDias(ui.data, Number(el.dataset.n)); ui.jaRolou = true; desenhar(); break;
      case 'hoje': ui.data = Dados.hoje(); ui.jaRolou = false; desenhar(); break;
      case 'escolher-data': if (ui.arrastouAte && Date.now() - ui.arrastouAte < 700) break; ui.vista = 'mes'; desenhar(); ecra.scrollTop = 0; break;
      case 'vista': ui.vista = el.dataset.v; ui.jaRolou = false; desenhar(); break;
      case 'ir-dia': ui.data = el.dataset.data; ui.vista = 'dia'; ui.jaRolou = false; desenhar(); break;
      case 'mes': { const b = dataObj(ui.data); const alvo = new Date(b.getFullYear(), b.getMonth() + Number(el.dataset.n), 1); const ult = new Date(alvo.getFullYear(), alvo.getMonth() + 1, 0).getDate(); alvo.setDate(Math.min(b.getDate(), ult)); ui.data = Dados.dataISO(alvo); desenhar(); break; }
      case 'filtro': ui.filtro = el.dataset.id; ui.jaRolou = true; desenhar(); break;
      case 'coluna': {
        if (ev.target.closest('.marc')) return;
        const r = el.getBoundingClientRect(); const slot = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--alt-slot')) || 22;
        const min = E().definicoes.abertura + Math.floor((ev.clientY - r.top) / slot) * 15;
        formMarcacao({ barbeiroId: id, inicio: min, data: ui.data }); break;
      }
      case 'marcar': formMarcacao({ clienteId: el.dataset.cliente }); break;
      case 'abrir-marcacao': if (ui.arrastouAte && Date.now() - ui.arrastouAte < 700) break; abrirMarcacao(id); break;
      case 'editar-marcacao': formMarcacao({ id }); break;
      case 'apagar-marcacao': apagarMarcacao(id); break;
      case 'estado': {
        const m = porId(E().marcacoes, id); if (!m) break;
        m.estado = el.dataset.v;
        // ao dar como feito fica guardado o preço do momento (a faturação não muda se o preçário mudar depois)
        if (m.estado === 'feito' && m.preco == null) { const s = servico(m.servicoId); if (s && s.preco != null) m.preco = Number(s.preco); }
        Dados.guardar();
        if (m.estado === 'feito') { fecharFolha(); toast(`${nomeCliente(m)}: feito ✓`); } else abrirMarcacao(id);
        desenhar(); break;
      }
      case 'abrir-cliente': abrirCliente(id); break;
      case 'novo-cliente': ui.pesquisa = el.dataset.nome || ''; formCliente(null); break;
      case 'editar-cliente': formCliente(cliente(id)); break;
      case 'apagar-cliente': apagarCliente(id); break;
      case 'editar-servico': formServico(id ? servico(id) : null); break;
      case 'apagar-servico': apagarServico(id); break;
      case 'compra-toggle': { const c = porId(E().compras, id); if (c) { c.feito = !c.feito; Dados.guardar(); desenhar(); } break; }
      case 'compra-apagar': E().compras = E().compras.filter((c) => c.id !== id); Dados.guardar(); desenhar(); break;
      case 'compras-limpar': E().compras = E().compras.filter((c) => !c.feito); Dados.guardar(); desenhar(); break;
      case 'editar-produto': formProduto(id ? porId(E().stock, id) : null); break;
      case 'apagar-produto': if (await confirmar('Apagar produto?', '', 'Apagar', true)) { E().stock = E().stock.filter((p) => p.id !== id); Dados.guardar(); fecharFolha(); desenhar(); } break;
      case 'stock-mais': { const p = porId(E().stock, id); if (p) { p.quantidade = Math.max(0, p.quantidade + Number(el.dataset.n)); Dados.guardar(); desenhar(); } break; }
      case 'falta-para-compras': E().compras.unshift({ id: Dados.id(), nome: el.dataset.nome, nota: el.dataset.nota || '', feito: false, criadoEm: Dados.hoje() }); Dados.guardar(); toast('Posto na lista de compras'); desenhar(); break;
      case 'falta-tirar-compras': { const n = normal(el.dataset.nome); E().compras = E().compras.filter((c) => c.feito || normal(c.nome) !== n); Dados.guardar(); toast('Tirado das compras'); desenhar(); break; }
      case 'falta-resolvida': E().faltas = E().faltas.filter((f) => f.id !== id); Dados.guardar(); desenhar(); break;
      case 'editar-barbeiro': formBarbeiro(id ? barbeiro(id) : null); break;
      case 'apagar-barbeiro': apagarBarbeiro(id); break;
      case 'dia-toggle': { const i = Number(el.dataset.i); const df = E().definicoes.diasFechados; const k = df.indexOf(i); if (k >= 0) df.splice(k, 1); else df.push(i); Dados.guardar(); desenhar(); break; }
      case 'exportar': exportar(); break;
      case 'apagar-tudo': if (await confirmar('Apagar tudo?', 'Fica vazio: sem barbeiros, clientes nem marcações.', 'Apagar tudo', true)) { Dados.apagarTudo(); ui.filtro = 'todos'; desenhar(); } break;
      case 'mudar-espaco': {
        if (id === Sinc.espaco) { fecharFolha(); break; }
        fecharFolha(); toast('A mudar de agenda…');
        try { const como = await Sinc.mudarEspaco(id); ui.pagina = 'agenda'; ui.vista = 'dia'; ui.data = Dados.hoje(); ui.jaRolou = false; desenhar(); toast(como === 'sem-rede' ? `Agenda: ${E().definicoes.nome} (sem rede: a última cópia; atualiza quando houver)` : `Agenda: ${E().definicoes.nome}`); }
        catch (e) { toast(e.message || 'Sem rede: não dá para mudar de agenda agora.'); desenhar(); }
        break;
      }
      case 'sair': if (await confirmar('Sair desta conta?', 'A agenda deixa de aparecer neste telemóvel até voltares a entrar.', 'Sair', true)) { await Sinc.sair(); ui.pagina = 'entrar'; desenhar(); } break;
      case 'instalar': if (ui.promptInstalar) { ui.promptInstalar.prompt(); ui.promptInstalar = null; } break;
      default: break;
    }
  });
  document.addEventListener('input', (ev) => {
    const t = ev.target;
    if (t.id === 'pesq-clientes') { ui.pesquisa = t.value; const pos = t.selectionStart; desenhar(); const n = $('#pesq-clientes'); n.focus(); n.setSelectionRange(pos, pos); }
    if (t.id === 'pesq-stock') { ui.pesquisaStock = t.value; const pos = t.selectionStart; desenhar(); const n = $('#pesq-stock'); n.focus(); n.setSelectionRange(pos, pos); }
  });
  document.addEventListener('change', (ev) => {
    const t = ev.target;
    if (t.dataset.def) {
      const v = ['abertura', 'fecho'].includes(t.dataset.def) ? Number(t.value) : t.value;
      E().definicoes[t.dataset.def] = v;
      if (E().definicoes.fecho <= E().definicoes.abertura) E().definicoes.fecho = E().definicoes.abertura + 60;
      Dados.guardar(); if (t.tagName === 'SELECT') desenhar(); else desenharTopo();
    }
    if (t.dataset.mostrar !== undefined) { ui.filtro = t.value; ui.jaRolou = true; desenhar(); }
    if (t.dataset.luz) { E().definicoes.luzes = { ...(E().definicoes.luzes || {}), [t.dataset.luz]: t.value }; Dados.guardar(); aplicarLuzes(); }
    if (t.id === 'd-importar' && t.files[0]) importarFicheiro(t.files[0]);
  });
  document.addEventListener('submit', (ev) => {
    if (ev.target.id === 'f-entrar') { ev.preventDefault(); ui.emailEntrar = $('#e-email').value.trim(); entrar(ui.emailEntrar, $('#e-pass').value); }
    if (ev.target.id === 'f-compra') {
      ev.preventDefault(); const v = $('#compra-nome').value.trim(); if (!v) return;
      const [nome, ...resto] = v.split(','); E().compras.unshift({ id: Dados.id(), nome: nome.trim(), nota: resto.join(',').trim(), feito: false, criadoEm: Dados.hoje() });
      Dados.guardar(); desenhar();
    }
    if (ev.target.id === 'f-despesa') {
      ev.preventDefault(); const nome = $('#desp-nome').value.trim(); const vTxt = $('#desp-valor').value.trim(); const valor = vTxt ? numeroPt(vTxt) : null;
      if (!nome) { $('#desp-nome').focus(); return; }
      if (vTxt && !Number.isFinite(valor)) { toast('Valor em euros, ex.: 12,50 (ou deixa vazio)'); $('#desp-valor').focus(); return; }
      // fica no mês que está à vista, sem data (a data e o valor são opcionais: é um bloco de notas)
      despesas().unshift({ id: Dados.id(), nome, valor, data: '', mes: mesDesp(), nota: '', criadoEm: new Date().toISOString() });
      Dados.guardar(); desenhar(); const n = $('#desp-nome'); if (n) n.focus();
    }
    if (ev.target.id === 'f-falta') {
      ev.preventDefault(); const v = $('#falta-nome').value.trim(); if (!v) return;
      const [nome, ...resto] = v.split(','); E().faltas.unshift({ id: Dados.id(), nome: nome.trim(), nota: resto.join(',').trim(), criadoEm: Dados.hoje() });
      Dados.guardar(); desenhar();
    }
  });
  document.addEventListener('keydown', (ev) => { if (ev.key === 'Escape') { fecharFolha(); } });

  function abrirMais() {
    if (ui.pagina === 'entrar') return;
    const falta = contarEmFalta();
    const op = (p, ic, t, cor, extra = '') => `<button class="item" data-acao="ir" data-pagina="${p}"><div class="avatar cor" style="background:${cor};--brilho:${cor}80">${ic}</div><div class="corpo"><div class="nome">${t}</div></div>${extra}${I.seta_d.replace('<svg', '<svg style="width:16px;height:16px;color:rgba(255,255,255,.5);flex:none"')}</button>`;
    const varias = Sinc.ativo && Sinc.espacos.length > 1;
    const nomeEsp = (x) => x.nome || (x.espaco === 'barbearia' ? 'Barbearia dos Redondos' : x.espaco);
    abrirFolha('Menu', `<div class="lista">
      ${varias ? Sinc.espacos.map((x) => `<button class="item ${x.espaco === Sinc.espaco ? 'atual' : ''}" data-acao="mudar-espaco" data-id="${esc(x.espaco)}"><div class="avatar cor simbolo" style="background:${x.espaco === 'barbearia' ? '#ff3b4a' : '#34c759'};--brilho:${x.espaco === 'barbearia' ? '#ff3b4a' : '#34c759'}80"><img src="${x.espaco === 'barbearia' ? './icones/logo.png' : `./icones/espaco-${encodeURIComponent(x.espaco)}.png`}" alt="" onerror="this.remove()">${I.agenda || I.clientes}</div><div class="corpo"><div class="nome">${esc(nomeEsp(x))}</div><div class="sub">${x.espaco === Sinc.espaco ? 'agenda em uso' : 'mudar de agenda'}</div></div>${x.espaco === Sinc.espaco ? '<span class="pilula num">✓</span>' : '<svg viewBox="7 4 10 16" style="width:70px;height:112px;flex:none;margin:6px 0" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m9 18 6-6-6-6"/></svg>'}</button>`).join('') + '<div class="separador"></div>' : ''}
      ${op('clientes', I.clientes, 'Clientes', '#0a84ff', `<span class="pilula num">${E().clientes.length}</span>`)}
      ${op('servicos', I.servicos, 'Serviços', '#5e5ce6')}
      ${op('compras', I.carrinho, 'Compras', '#30b0c7', `<span class="pilula num">${E().compras.filter((c) => !c.feito).length}</span>`)}
      ${op('stock', I.caixa, 'Stock', '#ff9f0a')}
      ${op('falta', I.alerta, 'Em falta', '#ff3b30', falta ? `<span class="pilula mau num">${falta}</span>` : '')}
      ${op('faturacao', I.euro, 'Faturação', '#34c759')}
      ${op('despesas', I.recibo, 'Despesas mensais', '#a2845e', (n => n ? `<span class="pilula num aviso">${I.sino} ${n}</span>` : '')(lembretesAtivos().length))}
      ${op('definicoes', I.def, 'Definições', '#8e8e93')}
    </div>`);
  }
  function escolherData() {
    abrirFolha('Ir para o dia', `<div class="campo"><label for="esc-data">Dia</label><input id="esc-data" type="date" value="${ui.data}"></div>
      <div class="acoes"><button class="botao" data-acao="hoje">Hoje</button><button class="botao primario" id="esc-ok">Ir</button></div>`, (f) => {
      $('#esc-ok', f).onclick = () => { const v = $('#esc-data', f).value; if (v) { ui.data = v; ui.jaRolou = true; } fecharFolha(); desenhar(); };
    });
  }

  // arranque
  Dados.carregar();
  // Horário por omissão passou a 06:00–22:00: agendas antigas (9–19) apanham o novo,
  // uma vez só, e o telemóvel que o aplicar envia-o para os outros.
  const atualizarHorario = () => {
    const d = E().definicoes;
    if ((d.horario || 1) >= 2) return;
    if (d.abertura === 9 * 60) d.abertura = 6 * 60;
    if (d.fecho === 19 * 60) d.fecho = 22 * 60;
    d.horario = 2; Dados.guardar();
  };
  const arrumar = () => { atualizarHorario(); if (Dados.limparExemplo()) toast('Dados de exemplo removidos'); };
  $('#fab').innerHTML = `${I.mais_}Marcar`;
  $('#fab').onclick = () => { if (ui.ignorarCliqueAte && Date.now() < ui.ignorarCliqueAte) return; formMarcacao({}); };
  $('#fab-lembretes').onclick = () => { if (ui.ignorarCliqueAte && Date.now() < ui.ignorarCliqueAte) return; verLembretes(true); };
  // a agenda partilhada: se houver ligação configurada, é preciso entrar
  const ligado = Sinc.iniciar({
    aoMudar: () => { if (!folha.classList.contains('aberta') || ui.pagina !== 'agenda') { ui.jaRolou = true; desenhar(); } else { ui.jaRolou = true; desenhar(); } },
    aoEstado: () => { if (ui.pagina === 'definicoes') desenhar(); },
    aoSair: () => { if (ui.pagina !== 'entrar') { ui.pagina = 'entrar'; fecharFolha(); desenhar(); } },
  });
  if (ligado) {
    ui.pagina = 'entrar'; desenhar();
    Sinc.sessaoAtual().then(async (s) => {
      if (!s) return;
      ui.pagina = 'agenda'; desenhar();
      try { await Sinc.arrancar(); arrumar(); } catch (e) { toast('Sem rede: a mostrar a última agenda guardada'); }
      ui.jaRolou = false; desenhar();
      setTimeout(() => verLembretes(), 500);
    });
  } else { arrumar(); desenhar(); setTimeout(() => verLembretes(), 500); }
  // a linha "agora" e o resumo mexem-se com o relógio
  // ---- arrastar marcações na agenda -----------------------------------------
  // Dedo parado meio segundo em cima de uma marcação: solta-se; depois arrasta-se para cima
  // e para baixo (passos de 15 min) e para a coluna de outro barbeiro. Largar grava.
  const slotPx = () => parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--alt-slot')) || 22;
  function cancelarArrasto() {
    if (!arr) return;
    clearTimeout(arr.timer);
    if (arr.ativo) { arr.el.classList.remove('a-arrastar'); const b = $('.bolha', arr.el); if (b) b.remove(); ui.jaRolou = true; arr = null; desenhar(); return; }
    arr = null;
  }
  function iniciarArrasto() {
    if (!arr || arr.ativo) return;
    const m = porId(E().marcacoes, arr.id); if (!m) { arr = null; return; }
    const col = arr.el.closest('.coluna'); if (!col) { arr = null; return; }
    const r = arr.el.getBoundingClientRect();
    Object.assign(arr, { ativo: true, m, pegaY: arr.y0 - r.top, altura: r.height, novoInicio: m.inicio, novoBarb: m.barbeiroId, ux: arr.x0, uy: arr.y0 });
    arr.el.classList.add('a-arrastar');
    arr.el.insertAdjacentHTML('beforeend', `<span class="bolha">${hm(m.inicio)}</span>`);
    if (navigator.vibrate) navigator.vibrate(10);
    const passo = () => { if (!arr || !arr.ativo) return; const re = ecra.getBoundingClientRect(); if (arr.uy < re.top + 90) ecra.scrollTop -= 8; else if (arr.uy > re.bottom - 110) ecra.scrollTop += 8; moverArrasto(arr.ux, arr.uy); requestAnimationFrame(passo); };
    requestAnimationFrame(passo);
  }
  function moverArrasto(x, y) {
    if (!arr || !arr.ativo) return;
    arr.ux = x; arr.uy = y;
    const d = E().definicoes, slot = slotPx();
    const cols = Array.from(document.querySelectorAll('.coluna'));
    let col = cols.find((c) => { const r = c.getBoundingClientRect(); return x >= r.left && x < r.right; }) || arr.el.closest('.coluna');
    if (col !== arr.el.parentElement) col.appendChild(arr.el);
    const rc = col.getBoundingClientRect();
    const maxTop = rc.height - arr.altura;
    let top = Math.round((y - rc.top - arr.pegaY) / slot) * slot;
    top = Math.max(0, Math.min(maxTop, top));
    arr.el.style.top = `${top}px`;
    arr.novoInicio = d.abertura + Math.round(top / slot) * 15;
    arr.novoBarb = col.dataset.id;
    const b = $('.bolha', arr.el); if (b) b.textContent = `${hm(arr.novoInicio)}–${hm(arr.novoInicio + arr.m.duracao)}`;
  }
  async function largarArrasto() {
    if (!arr) return;
    clearTimeout(arr.timer);
    if (!arr.ativo) { arr = null; return; }
    const { m, novoInicio, novoBarb } = arr;
    arr.el.classList.remove('a-arrastar');
    ui.arrastouAte = Date.now();
    arr = null;
    if (novoInicio === m.inicio && novoBarb === m.barbeiroId) { ui.jaRolou = true; desenhar(); return; }
    const fim = novoInicio + m.duracao;
    const outras = E().marcacoes.filter((x) => x.id !== m.id && x.data === m.data && x.barbeiroId === novoBarb && x.estado !== 'faltou');
    const emCima = outras.filter((x) => x.inicio < fim && x.inicio + x.duracao > novoInicio);
    let empurradas = 0;
    if (emCima.length) {
      const nomes = emCima.map((x) => nomeCliente(x)).join(', ');
      const esc = await dialogo({ titulo: `Bate com ${nomes}`, texto: 'Empurro as marcações seguintes para a frente, ou deixo ficar uma por cima da outra?', botoes: [{ texto: 'Cancelar', valor: 'nao' }, { texto: 'Sobrepor', valor: 'sobre' }, { texto: 'Empurrar as seguintes', valor: 'empurrar', classe: 'primario' }] });
      if (esc === 'nao' || !esc) { ui.jaRolou = true; desenhar(); return; }
      if (esc === 'empurrar') {
        // em cadeia: cada uma que fique em cima da anterior desce o necessário; as que já têm espaço não mexem
        let cursor = fim;
        outras.filter((x) => x.inicio >= novoInicio).sort((p, q) => p.inicio - q.inicio).forEach((x) => {
          if (x.inicio < cursor) { x.inicio = cursor; empurradas++; }
          cursor = x.inicio + x.duracao;
        });
      }
    }
    m.inicio = novoInicio; m.barbeiroId = novoBarb; Dados.guardar();
    const b = barbeiro(novoBarb);
    toast(`${nomeCliente(m)} movido para ${hm(novoInicio)}${b ? ' · ' + b.nome : ''}${empurradas ? ` · ${empurradas} empurrada${empurradas > 1 ? 's' : ''}` : ''}`);
    ui.jaRolou = true; desenhar();
  }
  document.addEventListener('touchstart', (ev) => {
    if (ui.pagina !== 'agenda' || folha.classList.contains('aberta') || ev.touches.length !== 1 || modoScrub) return;
    const el = ev.target.closest('.marc'); if (!el) return;
    const t = ev.touches[0];
    if (arr) cancelarArrasto();
    arr = { el, id: el.dataset.id, x0: t.clientX, y0: t.clientY, ativo: false, timer: setTimeout(iniciarArrasto, 450) };
  }, { passive: true });
  document.addEventListener('touchmove', (ev) => {
    if (!arr) return;
    const t = ev.touches[0];
    if (!arr.ativo) { if (Math.hypot(t.clientX - arr.x0, t.clientY - arr.y0) > 8) { clearTimeout(arr.timer); arr = null; } return; }
    ev.preventDefault();
    moverArrasto(t.clientX, t.clientY);
  }, { passive: false });
  document.addEventListener('touchend', largarArrasto);
  document.addEventListener('touchcancel', cancelarArrasto);

  // ---- scrubber ("modo scroll"): dedo em cima da data e arrastar para os lados anda nos dias,
  // para cima/baixo rola a agenda. Ao largar o dedo o modo FICA ligado: pode-se voltar a pousar o
  // dedo em qualquer sítio da agenda e continuar. Sai-se com um toque simples no ecrã, e a agenda
  // fica exatamente onde está. -----------------------------------------------------------------
  let scrub = null;
  function entrarModoScrub() {
    modoScrub = true; document.documentElement.classList.add('modo-scrub');
    const d = $('.dia-nav .data'); if (d) d.classList.add('a-esfregar');
    pilulaScrub();
  }
  function sairModoScrub() {
    modoScrub = false; document.documentElement.classList.remove('modo-scrub');
    const d = $('.dia-nav .data'); if (d) d.classList.remove('a-esfregar');
    pilulaScrub();
  }
  document.addEventListener('touchstart', (ev) => {
    if (!naAgenda() || ui.vista !== 'dia' || ev.touches.length !== 1) return;
    if (!modoScrub && !ev.target.closest('.dia-nav .data')) return;
    if (ev.target.closest('.topo, #fab, #fab-lembretes')) return;
    scrub = { x0: ev.touches[0].clientX, y0: ev.touches[0].clientY, scroll0: ecra.scrollTop, data0: ui.data, dias: 0, mexeu: false, emModo: modoScrub, alvo: ev.target };
  }, { passive: true });
  // No modo scroll há sempre uma pílula fixa em cima com o dia (a data pode sair do ecrã ao rolar).
  function pilulaScrub() {
    let p = $('#scrub-pilula');
    const topo = $('.topo');
    if (!modoScrub || !topo) { if (p) p.remove(); return; }
    if (!p) { p = document.createElement('div'); p.id = 'scrub-pilula'; document.body.appendChild(p); }
    // a data está sempre à vista (a barra é fixa); a pílula é só a dica, por baixo da barra
    p.innerHTML = `<small>modo scroll · ↔ dias · ↕ agenda · toca para sair</small>`;
    const nav = $('.dia-nav');
    p.style.top = `${Math.round((nav ? nav.getBoundingClientRect().bottom : topo.getBoundingClientRect().bottom) + 6)}px`;
  }
  document.addEventListener('touchmove', (ev) => {
    if (!scrub || ev.touches.length !== 1) return;
    const dx = ev.touches[0].clientX - scrub.x0, dy = ev.touches[0].clientY - scrub.y0;
    if (ev.cancelable) ev.preventDefault();   // desde o primeiro movimento, para o iOS não começar um scroll
    if (!scrub.mexeu && Math.abs(dx) < 6 && Math.abs(dy) < 6) return;
    // Cada arrasto fica preso a um eixo, decidido nos primeiros píxeis: para os lados anda nos dias,
    // para cima/baixo rola a agenda. Assim um pequeno desvio da mão não muda de dia a meio do scroll
    // (o que redesenhava a agenda e dava a sensação de prender), nem rola a meio da escolha do dia.
    if (!scrub.mexeu) { scrub.mexeu = true; scrub.eixo = Math.abs(dx) * 1.3 >= Math.abs(dy) ? 'x' : 'y'; if (!modoScrub) entrarModoScrub(); }
    if (scrub.eixo === 'x') {
      // para os lados anda nos dias: um dia por cada 16 px, igual em cima da data e no modo scroll
      const dias = Math.round(dx / 16);
      if (dias !== scrub.dias) { scrub.dias = dias; ui.data = Dados.somaDias(scrub.data0, dias); ui.jaRolou = true; atualizarDiaNoSitio(); }
    } else {
      // sentido natural e contínuo, a seguir o dedo: para baixo traz a agenda para baixo (horas mais cedo)
      ecra.scrollTop = Math.max(0, scrub.scroll0 - dy * 1.3);
    }
    pilulaScrub();
  }, { passive: false });
  const fimScrub = () => {
    if (!scrub) return;
    if (scrub.fantasma) { scrub.fantasma.remove(); scrub.fantasma = null; }
    if (modoScrub) {
      if (!scrub.mexeu) {
        // um toque simples (sem arrastar) sai do modo. Em cima de uma marcação, o mesmo toque
        // também a abre (o clique segue); noutro sítio qualquer, o clique que o iOS gera é ignorado.
        sairModoScrub();
        if (scrub.alvo && scrub.alvo.closest && scrub.alvo.closest('.marc')) { ui.arrastouAte = 0; ui.ignorarCliqueAte = 0; }
        else ui.ignorarCliqueAte = Date.now() + 700;
      } else ui.arrastouAte = Date.now();
    }
    scrub = null;
  };
  document.addEventListener('touchend', fimScrub); document.addEventListener('touchcancel', fimScrub);

  // ---- pinçar (dia <-> mês) e deslizar (dia anterior / seguinte) -----------------
  let pinca = null, deslize = null;
  const dist = (t) => Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY);
  const naAgenda = () => ui.pagina === 'agenda' && !folha.classList.contains('aberta') && !$('#dialogo').classList.contains('aberto');
  document.addEventListener('touchstart', (ev) => {
    if (!naAgenda()) return;
    // a pinça (escala) funciona também no modo scroll; o deslize de dia só fora dele
    if (ev.touches.length === 2) {
      if (arr) { clearTimeout(arr.timer); if (arr.ativo) cancelarArrasto(); else arr = null; }
      scrub = null;
      const grelha = $('#dia-corpo .grelha'); const re = ecra.getBoundingClientRect();
      // o ponto (hora) entre os dois dedos fica no sítio enquanto a escala muda
      const meioY = (ev.touches[0].clientY + ev.touches[1].clientY) / 2;
      pinca = { d0: dist(ev.touches), feito: false, escala0: escala, scroll0: ecra.scrollTop, meioY, grelhaTopo: grelha ? grelha.getBoundingClientRect().top - re.top + ecra.scrollTop : 0, ecraTopo: re.top };
      deslize = null; return;
    }
    if (modoScrub) return;
    if (ev.touches.length === 1 && !ev.target.closest('select, input, button.voltar-hoje, .dia-nav .data')) deslize = { x: ev.touches[0].clientX, y: ev.touches[0].clientY, t: Date.now() };
  }, { passive: true });
  document.addEventListener('touchmove', (ev) => {
    if (!pinca || ev.touches.length !== 2) return;
    ev.preventDefault();
    if (pinca.feito) return;
    const r = dist(ev.touches) / pinca.d0;
    if (ui.vista === 'dia') {
      // chegou ao mínimo e continua a fechar os dedos (ou já estava no mínimo): abre o mês
      if (r < (ESCALA_MIN / pinca.escala0) * 0.72) { pinca.feito = true; if (modoScrub) sairModoScrub(); ui.vista = 'mes'; desenhar(); ecra.scrollTop = 0; return; }
      const antes = escala; aplicarEscala(pinca.escala0 * r);
      if (escala !== antes) {
        // manter a hora que está entre os dedos no mesmo sítio do ecrã
        const yDedos = pinca.meioY - pinca.ecraTopo;                 // posição dos dedos dentro do ecrã
        const yGrelha = pinca.scroll0 + yDedos - pinca.grelhaTopo;   // a que altura da grelha (na escala inicial) estavam
        ecra.scrollTop = Math.max(0, pinca.grelhaTopo + yGrelha * (escala / pinca.escala0) - yDedos);
      }
    }
    else if (ui.vista === 'mes' && r > 1.35) { pinca.feito = true; ui.vista = 'dia'; ui.jaRolou = false; desenhar(); }
  }, { passive: false });
  document.addEventListener('touchend', (ev) => {
    if (pinca) { if (ev.touches.length < 2) { pinca = null; try { localStorage.setItem(ESCALA_LOCAL, String(escala)); } catch (e) { /* ignora */ } } deslize = null; return; }
    if (!deslize || !naAgenda() || (arr && arr.ativo)) { deslize = null; return; }
    const t = ev.changedTouches[0]; const dx = t.clientX - deslize.x, dy = t.clientY - deslize.y, dt = Date.now() - deslize.t; deslize = null;
    if (Math.abs(dx) < 70 || Math.abs(dy) > 50 || dt > 600) return;
    if (ui.vista === 'mes') { const b = dataObj(ui.data); const alvo = new Date(b.getFullYear(), b.getMonth() + (dx < 0 ? 1 : -1), 1); const ult = new Date(alvo.getFullYear(), alvo.getMonth() + 1, 0).getDate(); alvo.setDate(Math.min(b.getDate(), ult)); ui.data = Dados.dataISO(alvo); }
    else ui.data = Dados.somaDias(ui.data, dx < 0 ? 1 : -1);
    ui.jaRolou = true; desenhar();
  });
  setInterval(() => { if (ui.pagina === 'agenda' && !folha.classList.contains('aberta') && !(arr && arr.ativo)) { ui.jaRolou = true; desenhar(); } }, 60000);
  // se abrirem a app no dia seguinte, salta para hoje
  document.addEventListener('visibilitychange', () => { if (!document.hidden) setTimeout(() => verLembretes(), 800); if (!document.hidden && Sinc.ativo && Sinc.temSessao) Sinc.recarregar(); if (!document.hidden && ui.pagina === 'agenda') { const h = Dados.hoje(); if (ui.data !== h && ui.ultimaHoje !== h) { ui.data = h; ui.jaRolou = false; } ui.ultimaHoje = h; desenhar(); } });
  ui.ultimaHoje = Dados.hoje();
  // ocupar o ecrã todo: a altura vem da própria janela, e volta a medir-se quando muda
  if (navigator.standalone || window.matchMedia('(display-mode: standalone)').matches) document.documentElement.classList.add('instalada');
  // Teclado. Duas defesas: (1) quando um campo da folha ganha foco, a folha encosta-se ao
  // topo do ecrã (acima do teclado, seja ele do tamanho que for) e o campo é rolado para
  // ficar à vista; (2) se o iOS disser qual é a parte visível do ecrã, a folha fica com
  // exatamente essa altura.
  // só campos que abrem o teclado (texto, números); interruptores, seletores e calendários não
  let ultimoToque = 0, ultimoAlvo = null;
  // o toque que deu o foco foi mesmo no campo (e não, por exemplo, na agenda que abriu a folha)
  const tocouNoCampo = (el) => Date.now() - ultimoToque < 1500 && !!ultimoAlvo && (ultimoAlvo === el || el.contains(ultimoAlvo));
  const campoDeTexto = (el) => !!el && folha.contains(el) && (el.tagName === 'TEXTAREA' || (el.tagName === 'INPUT' && /^(text|search|tel|email|number|password|url)$/.test(el.type || 'text')));
  const seguirTeclado = () => {
    const vv = window.visualViewport;
    const ativo = document.activeElement;
    const aEscrever = campoDeTexto(ativo) && (tocouNoCampo(ativo) || folha.classList.contains('com-teclado'));
    const encolhido = vv && (window.innerHeight - vv.height > 80);
    folha.classList.toggle('com-teclado', aEscrever || !!encolhido);
    [folha, $('#dialogo')].forEach((el) => {
      if (!el) return;
      if (encolhido) { el.style.top = `${Math.round(vv.offsetTop)}px`; el.style.height = `${Math.round(vv.height)}px`; el.style.setProperty('--alt-visivel', `${Math.round(vv.height)}px`); }
      else { el.style.top = ''; el.style.height = ''; el.style.removeProperty('--alt-visivel'); }
    });
    if (aEscrever) setTimeout(() => { if (document.activeElement === ativo) mostrarCampo(ativo); }, 60);
    // O iOS por vezes rola o documento inteiro para pôr o campo à vista (sobretudo campos em baixo
    // na folha, como a duração). Com o teclado aberto isso empurra a folha, que é fixa, para fora
    // do ecrã. O documento fica sempre no 0: quem segue o teclado é a folha, por cima.
    if (window.scrollY || (document.scrollingElement && document.scrollingElement.scrollTop)) window.scrollTo(0, 0);
  };
  // Rola só o conteúdo da folha para centrar o campo (nunca o documento, que é o que o
  // scrollIntoView também rolava e deixava a folha meia fora do ecrã).
  const mostrarCampo = (el) => {
    let p = el.parentElement;
    while (p && p !== folha) { const cs = getComputedStyle(p); if (/(auto|scroll)/.test(cs.overflowY) && p.scrollHeight > p.clientHeight) break; p = p.parentElement; }
    if (!p || p === folha) return;
    const r = el.getBoundingClientRect(), pr = p.getBoundingClientRect();
    const alvo = p.scrollTop + (r.top - pr.top) - (pr.height - r.height) / 2;
    try { p.scrollTo({ top: Math.max(0, alvo), behavior: 'smooth' }); } catch (e) { p.scrollTop = Math.max(0, alvo); }
  };
  if (window.visualViewport) { window.visualViewport.addEventListener('resize', seguirTeclado); window.visualViewport.addEventListener('scroll', seguirTeclado); }
  window.addEventListener('orientationchange', () => setTimeout(seguirTeclado, 300));
  // Só conta como "a escrever" quando o foco vem de um toque do utilizador: o foco automático
  // (ao abrir uma folha) não abre o teclado no iPhone e não deve fazer a folha subir.
  // Atenção: a folha só pode subir DEPOIS de o dedo largar. Se subisse ainda com o dedo no ecrã,
  // o toque acabava no fundo escuro (que fecha a folha) em vez de no campo.
  ['touchstart', 'pointerdown', 'mousedown'].forEach((n) => document.addEventListener(n, (ev) => { ultimoToque = Date.now(); ultimoAlvo = ev.target; }, { passive: true, capture: true }));
  document.addEventListener('focusin', (ev) => { if (campoDeTexto(ev.target) && tocouNoCampo(ev.target)) setTimeout(seguirTeclado, 0); });
  // o campo já tinha o foco (foco automático) e toca-se nele outra vez: não há focusin, há click
  document.addEventListener('click', (ev) => { if (campoDeTexto(ev.target) && tocouNoCampo(ev.target)) setTimeout(seguirTeclado, 0); }, true);
  document.addEventListener('focusout', () => setTimeout(seguirTeclado, 200));
  // sem zoom por pinça (o iPhone ignora o user-scalable do viewport); o duplo toque trata-o o touch-action do CSS
  ['gesturestart', 'gesturechange', 'gestureend'].forEach((n) => document.addEventListener(n, (ev) => ev.preventDefault(), { passive: false }));
  document.addEventListener('contextmenu', (ev) => { if (!ev.target.closest('input, textarea')) ev.preventDefault(); });
  // instalação como app (Android/Chrome)
  window.addEventListener('beforeinstallprompt', (ev) => { ev.preventDefault(); ui.promptInstalar = ev; const b = $('#btn-instalar'); if (b) b.classList.remove('oculto'); });
  if ('serviceWorker' in navigator) { try { navigator.serviceWorker.register('./sw.js').catch(() => {}); } catch (e) { /* sem SW (ex.: pré-visualização) */ } }
})();
