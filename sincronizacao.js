// ============================================================================
// FICHEIRO: sincronizacao.js — A AGENDA PARTILHADA ("o carteiro")
// ============================================================================
// Liga os dados do telemóvel (dados.js) à tabela `itens` do Supabase, para os
// três telemóveis verem a mesma agenda:
//   - ao entrar, descarrega tudo e substitui o que está no telemóvel;
//   - cada vez que a app guarda, envia só o que mudou (item a item, não o
//     documento inteiro: duas pessoas a marcar ao mesmo tempo não se pisam);
//   - ouve a tabela em tempo real: o que os outros mudam aparece sozinho;
//   - sem rede, guarda no telemóvel e envia quando a rede voltar.
// A tabela tem uma linha por item: (colecao, id, dados). Ver supabase.sql.
// ============================================================================

const Sinc = (() => {
  const cfg = window.CONFIG_SUPABASE || {};
  const ativo = !!(cfg.url && cfg.chave && window.supabase);
  const COLECOES = ['barbeiros', 'clientes', 'servicos', 'marcacoes', 'stock', 'compras', 'faltas'];
  const COM_ORDEM = ['barbeiros', 'servicos'];      // a ordem destas listas importa
  const LOCAIS = ['euSou', 'luzes'];                 // definições que ficam só neste telemóvel
  const PENDENTES = 'barbearia.pendentes.v1';

  let cliente = null, sessao = null, canal = null, cb = {};
  let instantaneo = {};                              // "colecao/id" -> JSON do último estado conhecido no servidor
  let aEnviar = false, estadoLigacao = 'desligado';

  const chave = (c, id) => `${c}/${id}`;
  const avisar = (e) => { estadoLigacao = e; if (cb.aoEstado) cb.aoEstado(e); };

  function iniciar(callbacks) {
    cb = callbacks || {};
    if (!ativo) return false;
    cliente = window.supabase.createClient(cfg.url, cfg.chave);
    cliente.auth.onAuthStateChange((evento, s) => {
      sessao = s;
      if (evento === 'SIGNED_OUT') { pararTempoReal(); avisar('desligado'); if (cb.aoSair) cb.aoSair(); }
    });
    window.addEventListener('online', () => { enviarPendentes(); });
    return true;
  }
  async function sessaoAtual() {
    const { data } = await cliente.auth.getSession();
    sessao = data ? data.session : null;
    return sessao;
  }
  async function entrar(email, password) {
    const { error } = await cliente.auth.signInWithPassword({ email, password });
    if (error) throw error;
    await sessaoAtual();
  }
  async function sair() { pararTempoReal(); await cliente.auth.signOut(); sessao = null; }
  const emailSessao = () => (sessao && sessao.user && sessao.user.email) || '';

  // --- traduzir estado <-> linhas -----------------------------------------
  function linhasDe(estado) {
    const linhas = [];
    COLECOES.forEach((c) => (estado[c] || []).forEach((item, i) => {
      const dados = { ...item }; if (COM_ORDEM.includes(c)) dados.ordem = i;
      linhas.push({ colecao: c, id: String(item.id), dados });
    }));
    const def = { ...estado.definicoes }; LOCAIS.forEach((k) => delete def[k]);
    linhas.push({ colecao: 'definicoes', id: 'geral', dados: def });
    return linhas;
  }
  function estadoDeLinhas(linhas, estadoLocal) {
    const novo = { ...estadoLocal, definicoes: { ...estadoLocal.definicoes } };
    COLECOES.forEach((c) => { novo[c] = []; });
    linhas.forEach((l) => {
      // as definições partilhadas são as do servidor, tal e qual; só o que é local fica deste telemóvel
      if (l.colecao === 'definicoes') { const def = { ...l.dados }; LOCAIS.forEach((k) => { def[k] = estadoLocal.definicoes[k]; }); novo.definicoes = def; }
      else if (COLECOES.includes(l.colecao)) novo[l.colecao].push({ ...l.dados });
    });
    COM_ORDEM.forEach((c) => novo[c].sort((a, b) => (a.ordem ?? 0) - (b.ordem ?? 0)));
    return novo;
  }
  const mapaDe = (linhas) => { const m = {}; linhas.forEach((l) => { m[chave(l.colecao, l.id)] = JSON.stringify(l.dados); }); return m; };

  // --- arranque: descarregar tudo e ficar à escuta -------------------------
  async function arrancar() {
    if (!ativo || !sessao) return;
    await carregarRemoto();
    ouvirTempoReal();
    enviarPendentes();
  }
  async function carregarRemoto() {
    const { data, error } = await cliente.from('itens').select('colecao,id,dados');
    if (error) { avisar('sem-rede'); throw error; }
    if (data.length === 0) {
      // base vazia: o primeiro telemóvel a entrar envia o que tem
      instantaneo = {};
      await aoGuardar(Dados.estado);
      return;
    }
    instantaneo = mapaDe(data);
    Dados.substituir(estadoDeLinhas(data, Dados.estado));
    avisar('ao-vivo');
  }
  async function recarregar() {
    if (!ativo || !sessao) return;
    try { await carregarRemoto(); if (cb.aoMudar) cb.aoMudar(); } catch (e) { /* fica com o que tem */ }
    if (!canal || canal.state === 'closed' || canal.state === 'errored') ouvirTempoReal();
    enviarPendentes();
  }

  // --- guardar: enviar só o que mudou ----------------------------------------
  function lerPendentes() { try { return JSON.parse(localStorage.getItem(PENDENTES)) || { upserts: {}, apagar: {} }; } catch (e) { return { upserts: {}, apagar: {} }; } }
  function escreverPendentes(p) { try { localStorage.setItem(PENDENTES, JSON.stringify(p)); } catch (e) { /* ignora */ } }

  async function aoGuardar(estado) {
    if (!ativo || !sessao) return;
    const linhas = linhasDe(estado);
    const novoMapa = mapaDe(linhas);
    const p = lerPendentes();
    linhas.forEach((l) => {
      const k = chave(l.colecao, l.id);
      if (instantaneo[k] !== novoMapa[k]) { p.upserts[k] = l; delete p.apagar[k]; }
    });
    Object.keys(instantaneo).forEach((k) => {
      if (!(k in novoMapa)) { const [colecao, ...resto] = k.split('/'); p.apagar[k] = { colecao, id: resto.join('/') }; delete p.upserts[k]; }
    });
    instantaneo = novoMapa;   // otimista: assumimos que vai chegar
    escreverPendentes(p);
    enviarPendentes();
  }
  async function enviarPendentes() {
    if (!ativo || !sessao || aEnviar) return;
    const p = lerPendentes();
    const ups = Object.values(p.upserts), dels = Object.values(p.apagar);
    if (!ups.length && !dels.length) return;
    aEnviar = true; avisar('a-enviar');
    try {
      if (ups.length) { const { error } = await cliente.from('itens').upsert(ups, { onConflict: 'colecao,id' }); if (error) throw error; }
      for (const d of dels) { const { error } = await cliente.from('itens').delete().eq('colecao', d.colecao).eq('id', d.id); if (error) throw error; }
      // só limpamos o que enviámos (pode ter entrado mais entretanto)
      const q = lerPendentes(); ups.forEach((l) => { if (JSON.stringify(q.upserts[chave(l.colecao, l.id)]) === JSON.stringify(l)) delete q.upserts[chave(l.colecao, l.id)]; });
      dels.forEach((d) => delete q.apagar[chave(d.colecao, d.id)]);
      escreverPendentes(q);
      avisar('ao-vivo');
      aEnviar = false;
      if (Object.keys(q.upserts).length || Object.keys(q.apagar).length) enviarPendentes();
    } catch (e) {
      aEnviar = false; avisar('sem-rede');
      setTimeout(enviarPendentes, 15000);   // tenta outra vez daqui a bocado
    }
  }

  // --- tempo real: o que os outros mudam -------------------------------------
  function ouvirTempoReal() {
    pararTempoReal();
    canal = cliente.channel('itens-' + Math.random().toString(36).slice(2))
      .on('postgres_changes', { event: '*', schema: 'public', table: 'itens' }, aplicarEvento)
      .subscribe((estado) => { if (estado === 'SUBSCRIBED') avisar('ao-vivo'); else if (estado === 'CHANNEL_ERROR' || estado === 'TIMED_OUT') avisar('sem-rede'); });
  }
  function pararTempoReal() { if (canal) { try { cliente.removeChannel(canal); } catch (e) { /* ignora */ } canal = null; } }
  function aplicarEvento(p) {
    const linha = p.eventType === 'DELETE' ? p.old : p.new;
    if (!linha || !linha.colecao) return;
    const k = chave(linha.colecao, linha.id);
    const estado = Dados.estado;
    if (p.eventType === 'DELETE') {
      if (!(k in instantaneo)) return;              // já não o tínhamos (fomos nós)
      delete instantaneo[k];
      if (COLECOES.includes(linha.colecao)) estado[linha.colecao] = (estado[linha.colecao] || []).filter((x) => String(x.id) !== String(linha.id));
    } else {
      const json = JSON.stringify(linha.dados);
      if (instantaneo[k] === json) return;          // mudança nossa, a voltar
      instantaneo[k] = json;
      if (linha.colecao === 'definicoes') { const def = { ...linha.dados }; LOCAIS.forEach((x) => { def[x] = estado.definicoes[x]; }); estado.definicoes = def; }
      else if (COLECOES.includes(linha.colecao)) {
        const lista = estado[linha.colecao] || (estado[linha.colecao] = []);
        const i = lista.findIndex((x) => String(x.id) === String(linha.id));
        if (i >= 0) lista[i] = { ...linha.dados }; else lista.push({ ...linha.dados });
        if (COM_ORDEM.includes(linha.colecao)) lista.sort((a, b) => (a.ordem ?? 0) - (b.ordem ?? 0));
      }
    }
    Dados.guardarLocal();
    if (cb.aoMudar) cb.aoMudar();
  }

  return { ativo, iniciar, sessaoAtual, entrar, sair, emailSessao, arrancar, recarregar, aoGuardar, get estado() { return estadoLigacao; }, get temSessao() { return !!sessao; } };
})();
window.Sinc = Sinc;   // dados.js procura-o em window
