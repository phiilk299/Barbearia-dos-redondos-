// ============================================================================
// FICHEIRO: barbearia/dados.js — OS DADOS DA AGENDA ("a gaveta")
// ============================================================================
// O QUE É: tudo o que a app guarda vive aqui: barbeiros, clientes, serviços,
// marcações, compras, stock e as definições. Nesta amostra fica guardado no
// próprio telemóvel (localStorage). Para os 3 telemóveis partilharem a mesma
// agenda, troca-se SÓ as funções `carregar` e `guardar` por uma ligação a uma
// base de dados (ex.: Supabase) — o resto da app não muda.
// ============================================================================

const Dados = (() => {
  const CHAVE_BASE = 'barbearia.dados.v2';
  const ESPACO_LOCAL = 'barbearia.espaco.v1';     // a última agenda usada (escrito por sincronizacao.js)
  // Cada agenda (espaço) tem a sua cópia no telemóvel: a barbearia na chave de sempre,
  // as agendas pessoais em "chave.<espaco>". Assim muda-se de agenda mesmo sem rede.
  const chaveDe = (esp) => (!esp || esp === 'barbearia') ? CHAVE_BASE : `${CHAVE_BASE}.${esp}`;
  let espacoAtual = 'barbearia';
  let CHAVE = CHAVE_BASE;
  const VERSAO = 2;

  // Cores à escolha para os barbeiros (ver Definições → Barbeiros)
  const CORES = ['#c9a84c', '#6b9bd1', '#7fb27a', '#d9864a', '#a98bd1', '#5fb8b0', '#d1605f', '#9aa0a6'];

  let estado = null;
  const ouvintes = new Set();

  // --- ajudas de datas -------------------------------------------------------
  const pad = (n) => String(n).padStart(2, '0');
  const dataISO = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const hoje = () => dataISO(new Date());
  const somaDias = (iso, n) => {
    const [a, m, d] = iso.split('-').map(Number);
    const dt = new Date(a, m - 1, d + n);
    return dataISO(dt);
  };
  const id = () => Math.random().toString(36).slice(2, 8) + Date.now().toString(36).slice(-4);

  // --- feriados nacionais (Portugal) ----------------------------------------
  // Os fixos são sempre no mesmo dia; os móveis andam com a Páscoa, por isso
  // calculam-se (algoritmo de Gauss/Meeus). Funciona para qualquer ano.
  function domingoDePascoa(ano) {
    const a = ano % 19, b = Math.floor(ano / 100), c = ano % 100, d = Math.floor(b / 4), e = b % 4;
    const f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30;
    const i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
    const mes = Math.floor((h + l - 7 * m + 114) / 31), dia = ((h + l - 7 * m + 114) % 31) + 1;
    return new Date(ano, mes - 1, dia);
  }
  const cacheFeriados = {};
  function feriadosDoAno(ano) {
    if (cacheFeriados[ano]) return cacheFeriados[ano];
    const m = new Map();
    [['01-01', 'Ano Novo'], ['04-25', 'Dia da Liberdade'], ['05-01', 'Dia do Trabalhador'], ['06-10', 'Dia de Portugal'],
      ['08-15', 'Assunção de Nossa Senhora'], ['10-05', 'Implantação da República'], ['11-01', 'Todos os Santos'],
      ['12-01', 'Restauração da Independência'], ['12-08', 'Imaculada Conceição'], ['12-25', 'Natal'],
    ].forEach(([md, nome]) => m.set(`${ano}-${md}`, nome));
    const pascoa = domingoDePascoa(ano);
    const mais = (n) => { const d = new Date(pascoa); d.setDate(d.getDate() + n); return dataISO(d); };
    m.set(mais(-47), 'Carnaval'); m.set(mais(-2), 'Sexta-feira Santa'); m.set(mais(0), 'Páscoa'); m.set(mais(60), 'Corpo de Deus');
    cacheFeriados[ano] = m; return m;
  }
  // Devolve o nome do feriado nesse dia, ou '' se não for feriado.
  const feriado = (iso) => feriadosDoAno(Number(iso.slice(0, 4))).get(iso) || '';

  // --- dados de exemplo (aparecem na primeira abertura) ---------------------
  function exemplo() {
    const b1 = 'b-rui', b2 = 'b-miguel', b3 = 'b-tiago';
    const s = {
      corte: 's-corte-simples', fade: 's-degrade', barba: 's-barba', toalha: 's-barba-toalha',
      cb: 's-corte-barba', fb: 's-degrade-barba', crianca: 's-crianca', desfrise: 's-desfrise', desenhos: 's-desenhos',
    };
    const nomes = [
      ['João Ferreira', '912 345 671'], ['Pedro Santos', '913 222 110'], ['André Costa', '916 400 321'],
      ['Ricardo Lopes', '919 811 002'], ['Tomás Pinto', '962 144 870'], ['Bruno Alves', '934 561 230'],
      ['Diogo Martins', '927 890 441'], ['Rafael Nunes', '911 020 334'], ['Hugo Carvalho', '965 778 120'],
      ['Gonçalo Sousa', '938 123 987'], ['Vasco Teixeira', '917 654 300'], ['Daniel Rocha', '961 333 212'],
      ['Francisco Dias', '925 410 088'], ['Luís Moreira', '914 777 650'], ['Nuno Gomes', '969 202 515'],
    ];
    const clientes = nomes.map(([nome, tel], i) => ({
      id: 'c-' + (i + 1), nome, telefone: tel, notas: i === 2 ? 'Gosta do degradê baixo, nunca máquina 0.' : '',
      criadoEm: somaDias(hoje(), -200 + i * 9),
    }));

    const H = hoje();
    const ontem = somaDias(H, -1), amanha = somaDias(H, 1), depois = somaDias(H, 2);
    const m = (data, barbeiroId, hora, min, servicoId, clienteId, estado = 'marcado', nota = '') => ({
      id: id(), data, barbeiroId, inicio: hora * 60 + min, servicoId, clienteId, estado, nota,
      duracao: { [s.corte]: 30, [s.fade]: 30, [s.barba]: 15, [s.toalha]: 20, [s.cb]: 45, [s.fb]: 45, [s.crianca]: 20, [s.desfrise]: 15, [s.desenhos]: 15 }[servicoId],
    });
    const marcacoes = [
      // ontem (já feitas)
      m(ontem, b1, 10, 0, s.corte, 'c-1', 'feito'), m(ontem, b2, 10, 30, s.cb, 'c-4', 'feito'),
      m(ontem, b3, 11, 0, s.barba, 'c-7', 'feito'), m(ontem, b1, 15, 0, s.cb, 'c-10', 'faltou'),
      // hoje
      m(H, b1, 9, 30, s.corte, 'c-1', 'feito'), m(H, b1, 10, 0, s.cb, 'c-3', 'feito', 'Degradê baixo'),
      m(H, b1, 11, 0, s.fade, 'c-5'), m(H, b1, 11, 30, s.desfrise, 'c-8'), m(H, b1, 14, 30, s.cb, 'c-11'),
      m(H, b1, 16, 0, s.corte, 'c-13'), m(H, b1, 17, 30, s.barba, 'c-2'),
      m(H, b2, 10, 0, s.corte, 'c-2', 'feito'), m(H, b2, 10, 30, s.barba, 'c-6', 'feito'), m(H, b2, 11, 0, s.cb, 'c-9'),
      m(H, b2, 12, 0, s.corte, 'c-12'), m(H, b2, 15, 0, s.crianca, 'c-14', 'marcado', 'Filho do Luís'),
      m(H, b2, 15, 30, s.corte, 'c-14'), m(H, b2, 17, 0, s.fb, 'c-15'),
      m(H, b3, 9, 30, s.cb, 'c-4', 'feito'), m(H, b3, 10, 30, s.corte, 'c-7', 'feito'), m(H, b3, 11, 30, s.desenhos, 'c-7'),
      m(H, b3, 14, 0, s.fade, 'c-10'), m(H, b3, 14, 30, s.corte, 'c-1'), m(H, b3, 16, 30, s.cb, 'c-3'), m(H, b3, 18, 0, s.desfrise, 'c-6'),
      // amanhã e depois
      m(amanha, b1, 10, 0, s.cb, 'c-9'), m(amanha, b2, 10, 0, s.corte, 'c-13'), m(amanha, b3, 11, 0, s.corte, 'c-15'),
      m(amanha, b1, 15, 30, s.corte, 'c-6'), m(depois, b2, 9, 30, s.cb, 'c-5'),
    ];

    return {
      versao: VERSAO,
      definicoes: {
        nome: 'Barbearia dos Redondos',
        logo: '',               // imagem em data: URL, escolhida em Definições
        abertura: 6 * 60,       // 06:00
        fecho: 22 * 60,         // 22:00
        horario: 2,             // versão do horário por omissão (para atualizar agendas antigas)
        exemploLimpo: true,     // esta instalação nunca teve dados inventados
        diasFechados: [0],      // 0 = domingo
        passo: 15,              // minutos entre horas possíveis
        euSou: '',              // o barbeiro deste telemóvel (id)
      },
      barbeiros: [
        { id: b1, nome: 'Rui', cor: CORES[0], ativo: true },
        { id: b2, nome: 'Miguel', cor: CORES[1], ativo: true },
        { id: b3, nome: 'Tiago', cor: CORES[2], ativo: true },
      ],
      // Preçário em vigor desde 01-05-2026. As durações são estimativas: ajustam-se em Serviços.
      servicos: [
        { id: s.corte, nome: 'Corte Simples', duracao: 30, preco: 10, ativo: true },
        { id: s.fade, nome: 'Degradê / Fade', duracao: 30, preco: 12, ativo: true },
        { id: s.crianca, nome: 'Corte Criança (até 5 anos)', duracao: 20, preco: 9, ativo: true },
        { id: s.barba, nome: 'Barba Simples', duracao: 15, preco: 7, ativo: true },
        { id: s.toalha, nome: 'Barba Toalha Quente', duracao: 20, preco: 8, ativo: true },
        { id: s.cb, nome: 'Corte Simples + Barba', duracao: 45, preco: 15, ativo: true },
        { id: s.fb, nome: 'Corte Degradê + Barba', duracao: 45, preco: 17, ativo: true },
        { id: s.desfrise, nome: 'Desfrise', duracao: 15, preco: 5, ativo: true },
        { id: s.desenhos, nome: 'Desenhos', duracao: 15, preco: 6, ativo: true },
      ],
      clientes,
      marcacoes,
      stock: [
        { id: id(), nome: 'Lâminas (cx 100)', quantidade: 2, minimo: 1, unidade: 'cx' },
        { id: id(), nome: 'Pomada mate', quantidade: 1, minimo: 3, unidade: 'un' },
        { id: id(), nome: 'Óleo de barba', quantidade: 4, minimo: 2, unidade: 'un' },
        { id: id(), nome: 'Toalhas descartáveis', quantidade: 0, minimo: 2, unidade: 'rolo' },
        { id: id(), nome: 'Espuma de barbear', quantidade: 5, minimo: 2, unidade: 'un' },
        { id: id(), nome: 'Pó talco', quantidade: 1, minimo: 1, unidade: 'un' },
        { id: id(), nome: 'Desinfetante máquinas', quantidade: 2, minimo: 1, unidade: 'un' },
        { id: id(), nome: 'Papel pescoço', quantidade: 3, minimo: 2, unidade: 'rolo' },
      ],
      compras: [
        { id: id(), nome: 'Pomada mate', nota: '3 unidades', feito: false, criadoEm: H },
        { id: id(), nome: 'Toalhas descartáveis', nota: '2 rolos', feito: false, criadoEm: H },
        { id: id(), nome: 'Café para a máquina', nota: '', feito: true, criadoEm: ontem },
      ],
      faltas: [
        { id: id(), nome: 'Lâmpada do espelho 2', nota: 'fundiu', criadoEm: ontem },
      ],
    };
  }

  // --- carregar / guardar (o único sítio a trocar para uma base de dados) ----
  // O que a app tem ao arrancar: só o preçário e as definições. Barbeiros, clientes,
  // marcações e stock começam vazios, para não criar confusão com nomes inventados.
  function inicial() {
    const ex = exemplo();
    return { ...ex, barbeiros: [], clientes: [], marcacoes: [], stock: [], compras: [], faltas: [], despesas: [] };
  }
  // Limpa, uma vez só, os exemplos que ficaram de versões anteriores (também no servidor,
  // porque o resultado é guardado e enviado). Só mexe no que é reconhecidamente inventado.
  function limparExemplo() {
    const def = estado.definicoes;
    if (def.exemploLimpo) return false;
    const ex = exemplo();
    const ehClienteEx = (id) => /^c-\d+$/.test(String(id));
    const barbEx = ['b-rui', 'b-miguel', 'b-tiago'];
    const nomesEx = { 'b-rui': 'Rui', 'b-miguel': 'Miguel', 'b-tiago': 'Tiago' };
    const igual = (a, b, campos) => campos.every((c) => a[c] === b[c]);
    const antes = JSON.stringify(estado);
    estado.clientes = (estado.clientes || []).filter((c) => !ehClienteEx(c.id));
    estado.marcacoes = (estado.marcacoes || []).filter((m) => !ehClienteEx(m.clienteId));
    // barbeiros de exemplo só saem se ainda tiverem o nome inventado (se foram renomeados, são reais)
    estado.barbeiros = (estado.barbeiros || []).filter((b) => !(barbEx.includes(b.id) && b.nome === nomesEx[b.id]));
    const idsBarb = new Set(estado.barbeiros.map((b) => b.id));
    estado.marcacoes = estado.marcacoes.filter((m) => idsBarb.has(m.barbeiroId));
    estado.stock = (estado.stock || []).filter((s) => !ex.stock.some((e) => igual(e, s, ['nome', 'quantidade', 'minimo', 'unidade'])));
    estado.compras = (estado.compras || []).filter((c) => !ex.compras.some((e) => igual(e, c, ['nome', 'nota', 'feito'])));
    estado.faltas = (estado.faltas || []).filter((f) => !ex.faltas.some((e) => igual(e, f, ['nome', 'nota'])));
    def.exemploLimpo = true;
    guardar();
    return antes !== JSON.stringify(estado);
  }

  function lerDe(esp) {
    try {
      const txt = localStorage.getItem(chaveDe(esp));
      if (txt) { const obj = JSON.parse(txt); if (obj && obj.versao === VERSAO) return obj; }
    } catch (e) { /* sem localStorage ou dados estragados */ }
    return null;
  }
  // Versões antigas guardavam a agenda em uso (fosse qual fosse) na chave de sempre.
  // Se a última agenda usada não era a barbearia, passa-se essa cópia para a chave dela.
  function migrarChaves() {
    try {
      const esp = localStorage.getItem(ESPACO_LOCAL);
      if (!esp || esp === 'barbearia' || localStorage.getItem('barbearia.migrado.v3')) return;
      const txt = localStorage.getItem(CHAVE_BASE);
      if (txt && !localStorage.getItem(chaveDe(esp))) { localStorage.setItem(chaveDe(esp), txt); localStorage.removeItem(CHAVE_BASE); }
      const pend = localStorage.getItem('barbearia.pendentes.v1');
      if (pend && !localStorage.getItem(`barbearia.pendentes.v1.${esp}`)) { localStorage.setItem(`barbearia.pendentes.v1.${esp}`, pend); localStorage.removeItem('barbearia.pendentes.v1'); }
      localStorage.setItem('barbearia.migrado.v3', '1');
    } catch (e) { /* ignora */ }
  }
  // Passa a trabalhar com a cópia de outra agenda (ou começa-a vazia, se nunca foi aberta aqui).
  function usarEspaco(esp) {
    espacoAtual = (esp || 'barbearia'); CHAVE = chaveDe(espacoAtual);
    const guardado = lerDe(espacoAtual);
    estado = guardado || inicial();
    if (!guardado) guardarLocal();
    return !!guardado;
  }
  const temCopia = (esp) => !!lerDe(esp);
  function carregar() {
    migrarChaves();
    let esp = 'barbearia'; try { esp = localStorage.getItem(ESPACO_LOCAL) || 'barbearia'; } catch (e) { /* ignora */ }
    usarEspaco(esp);
    return estado;
  }

  function guardarLocal() {
    try { localStorage.setItem(CHAVE, JSON.stringify(estado)); } catch (e) { /* ignora */ }
    ouvintes.forEach((f) => f(estado));
  }
  // guardar = no telemóvel + enviar para a agenda partilhada (sincronizacao.js), se estiver ligada
  function guardar() {
    guardarLocal();
    if (window.Sinc && Sinc.ativo) Sinc.aoGuardar(estado);
  }
  // o carteiro traz o estado do servidor e substitui o do telemóvel
  function substituir(novo) { estado = { ...novo, versao: VERSAO }; guardarLocal(); }

  function apagarTudo() {
    estado = inicial();
    guardar();
  }
  function importar(txt) {
    const obj = JSON.parse(txt);
    if (!obj || !Array.isArray(obj.marcacoes) || !Array.isArray(obj.barbeiros)) throw new Error('Ficheiro inválido');
    obj.versao = VERSAO;
    estado = { ...exemplo(), ...obj };
    guardar();
  }
  function exportar() { return JSON.stringify(estado, null, 2); }
  function ouvir(f) { ouvintes.add(f); return () => ouvintes.delete(f); }

  return {
    get estado() { return estado; },
    CORES, carregar, guardar, guardarLocal, substituir, inicial, limparExemplo, apagarTudo, importar, exportar, ouvir, usarEspaco, temCopia, get espaco() { return espacoAtual; },
    hoje, somaDias, dataISO, id, pad, feriado,
  };
})();
