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
  const CHAVE = 'barbearia.dados.v2';
  const VERSAO = 2;

  // Cores à escolha para os barbeiros (ver Definições → Barbeiros)
  const CORES = ['#d2a95a', '#5aa9d2', '#7fbf6a', '#d27a5a', '#b07ad2', '#5ad2b8', '#d25a95', '#9aa0a6'];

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
        abertura: 9 * 60,       // 09:00
        fecho: 19 * 60,         // 19:00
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
  function carregar() {
    try {
      const txt = localStorage.getItem(CHAVE);
      if (txt) {
        const obj = JSON.parse(txt);
        if (obj && obj.versao === VERSAO) { estado = obj; return estado; }
      }
    } catch (e) { /* sem localStorage ou dados estragados: começa do exemplo */ }
    estado = exemplo();
    guardar();
    return estado;
  }

  function guardar() {
    try { localStorage.setItem(CHAVE, JSON.stringify(estado)); } catch (e) { /* ignora */ }
    ouvintes.forEach((f) => f(estado));
  }

  function reporExemplo() { estado = exemplo(); guardar(); }
  function apagarTudo() {
    const ex = exemplo();
    estado = { ...ex, barbeiros: [], clientes: [], marcacoes: [], stock: [], compras: [], faltas: [] };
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
    CORES, carregar, guardar, reporExemplo, apagarTudo, importar, exportar, ouvir,
    hoje, somaDias, dataISO, id, pad,
  };
})();
