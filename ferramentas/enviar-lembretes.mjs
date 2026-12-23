// ============================================================================
// ferramentas/enviar-lembretes.mjs — O ENVIO DIÁRIO DAS NOTIFICAÇÕES
// Corre no GitHub Actions todos os dias de manhã (.github/workflows/lembretes-push.yml).
// Lê no Supabase as despesas com lembrete à porta ou atrasado e manda uma notificação
// a cada telemóvel registado (tabela push_subs). Precisa de:
//   SUPABASE_SERVICE_ROLE  (a chave de servidor do Supabase; NUNCA vai para a app)
//   VAPID_PRIVATE_KEY      (o par da chavePublica que está no config.js)
// A lógica dos lembretes é a mesma do app.js (ocorrência ativa, "avisar X dias antes", mensal).
// ============================================================================
import webpush from 'web-push';
import { readFileSync } from 'fs';

const URL_SB = process.env.SUPABASE_URL || 'https://aajjhfzwmsgcfdflielx.supabase.co', CHAVE = process.env.SUPABASE_SERVICE_ROLE;
// a chave pública é a que está no config.js da app (se não vier no ambiente, lê-se de lá)
const pubDoConfig = () => { try { return (readFileSync(new URL('../config.js', import.meta.url), 'utf8').match(/chavePublica:\s*'([^']+)'/) || [])[1]; } catch (e) { return ''; } };
const VAPID_PUB = process.env.VAPID_PUBLIC_KEY || pubDoConfig(), VAPID_PRIV = process.env.VAPID_PRIVATE_KEY, VAPID_SUBJ = process.env.VAPID_SUBJECT || 'https://phiilk299.github.io/Barbearia-dos-redondos-/';
const SECO = process.argv.includes('--seco');   // só mostra o que enviaria

if (!CHAVE) { console.error('Falta o segredo SUPABASE_SERVICE_ROLE (Settings → Secrets and variables → Actions).'); process.exit(1); }
if (!VAPID_PRIV) { console.error('Falta o segredo VAPID_PRIVATE_KEY (Settings → Secrets and variables → Actions).'); process.exit(1); }
if (!VAPID_PUB) { console.error('Não encontrei a chavePublica no config.js.'); process.exit(1); }
webpush.setVapidDetails(VAPID_SUBJ, VAPID_PUB, VAPID_PRIV);

// --- datas (hora de Portugal) --------------------------------------------------
const hoje = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Lisbon', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
const dataObj = (iso) => { const [a, m, d] = iso.split('-').map(Number); return new Date(Date.UTC(a, m - 1, d)); };
const dataISO = (d) => d.toISOString().slice(0, 10);
const diasEntre = (a, b) => Math.round((dataObj(b) - dataObj(a)) / 86400000);
const mesmoDiaNoMes = (iso, meses) => { const d = dataObj(iso); const dia = d.getUTCDate(); const alvo = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + meses, 1)); const ult = new Date(Date.UTC(alvo.getUTCFullYear(), alvo.getUTCMonth() + 1, 0)).getUTCDate(); alvo.setUTCDate(Math.min(dia, ult)); return dataISO(alvo); };
const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
const dataBonita = (iso) => { const d = dataObj(iso); return `${d.getUTCDate()} ${MESES[d.getUTCMonth()]}`; };
const euros = (n) => (Number(n) || 0).toLocaleString('pt-PT', { style: 'currency', currency: 'EUR' });
const temValor = (d) => d.valor !== null && d.valor !== undefined && d.valor !== '' && Number.isFinite(Number(d.valor));

// --- a mesma lógica do app.js --------------------------------------------------
export function ocorrenciaLembrete(d) {
  const l = d.lembrete; if (!l || !l.data) return null;
  if (!l.mensal) return d.lembreteVisto >= l.data ? null : l.data;
  for (let i = 0; i < 240; i++) { const occ = mesmoDiaNoMes(l.data, i); if (!d.lembreteVisto || occ > d.lembreteVisto) return occ; }
  return null;
}
export function lembretesAtivos(despesas, dia = hoje) {
  return despesas.map((d) => {
    const occ = ocorrenciaLembrete(d); if (!occ) return null;
    const antes = Number(d.lembrete.antes) || 0;
    if (diasEntre(dia, occ) > antes) return null;
    return { d, occ, dias: diasEntre(dia, occ) };
  }).filter(Boolean).sort((a, b) => a.dias - b.dias);
}
const quando = (x) => x.dias === 0 ? 'é hoje' : x.dias === 1 ? 'é amanhã' : x.dias > 1 ? `daqui a ${x.dias} dias (${dataBonita(x.occ)})` : x.dias === -1 ? 'era ontem' : `era há ${-x.dias} dias (${dataBonita(x.occ)})`;
export function mensagem(ativos, nomeAgenda) {
  const n = ativos.length;
  const titulo = `${n} lembrete${n === 1 ? '' : 's'} por tratar${nomeAgenda ? ` · ${nomeAgenda}` : ''}`;
  const corpo = ativos.slice(0, 6).map((x) => `${x.d.nome}${temValor(x.d) ? ` · ${euros(x.d.valor)}` : ''} · ${quando(x)}`).join('\n') + (n > 6 ? `\n… e mais ${n - 6}` : '');
  return { titulo, corpo, url: './', tag: 'lembretes' };
}

// --- Supabase (REST, com a chave de servidor) ----------------------------------
const cab = { apikey: CHAVE, Authorization: `Bearer ${CHAVE}`, 'Content-Type': 'application/json' };
async function ler(caminho) {
  const r = await fetch(`${URL_SB}/rest/v1/${caminho}`, { headers: cab });
  if (!r.ok) throw new Error(`${caminho}: ${r.status} ${await r.text()}`);
  return r.json();
}
async function apagarSub(espaco, endpoint) {
  const r = await fetch(`${URL_SB}/rest/v1/push_subs?espaco=eq.${encodeURIComponent(espaco)}&endpoint=eq.${encodeURIComponent(endpoint)}`, { method: 'DELETE', headers: cab });
  if (!r.ok) console.warn('não apagou', espaco, r.status);
}

async function principal() {
  const subs = await ler('push_subs?select=espaco,endpoint,sub,aparelho');
  if (!subs.length) { console.log(`${hoje}: nenhum telemóvel registado para notificações.`); return; }
  const despesas = await ler('itens?colecao=eq.despesas&select=espaco,id,dados');
  const defs = await ler('itens?colecao=eq.definicoes&select=espaco,dados');
  const nomes = Object.fromEntries(defs.map((l) => [l.espaco, (l.dados && l.dados.nome) || '']));
  const porEspaco = {}; despesas.forEach((l) => { (porEspaco[l.espaco] = porEspaco[l.espaco] || []).push(l.dados || {}); });
  let enviadas = 0, falhadas = 0, apagadas = 0;
  for (const esp of [...new Set(subs.map((s) => s.espaco))]) {
    const ativos = lembretesAtivos(porEspaco[esp] || []);
    const destinos = subs.filter((s) => s.espaco === esp);
    console.log(`${hoje} · ${esp}: ${ativos.length} lembrete(s) ativo(s), ${destinos.length} telemóvel(is)`);
    if (!ativos.length) continue;
    const msg = mensagem(ativos, nomes[esp]);
    console.log('  →', msg.titulo, '|', msg.corpo.replace(/\n/g, ' / '));
    if (SECO) continue;
    for (const s of destinos) {
      try { await webpush.sendNotification(s.sub, JSON.stringify(msg), { TTL: 12 * 3600, urgency: 'normal' }); enviadas++; }
      catch (e) {
        const cod = e && e.statusCode;
        if (cod === 404 || cod === 410) { await apagarSub(esp, s.endpoint); apagadas++; console.log('  registo caducado apagado:', s.aparelho || s.endpoint.slice(0, 40)); }
        else { falhadas++; console.warn('  falhou', s.aparelho || '', cod, e && e.body ? String(e.body).slice(0, 120) : e && e.message); }
      }
    }
  }
  console.log(`enviadas ${enviadas} · falhadas ${falhadas} · registos apagados ${apagadas}`);
  if (falhadas && !enviadas) process.exit(1);
}

if (process.argv[1] && import.meta.url.endsWith(process.argv[1].split('/').pop())) principal().catch((e) => { console.error(e); process.exit(1); });
