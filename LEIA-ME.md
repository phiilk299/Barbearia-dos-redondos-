# Agenda — Barbearia dos Redondos

App de marcações para os barbeiros, feita para o telemóvel e instalável como
app (PWA). São ficheiros simples servidos pelo GitHub Pages; a agenda partilhada
vive numa base de dados Supabase.

**Endereço:** https://phiilk299.github.io/Barbearia-dos-redondos-/

## O que faz

- **Agenda** — o dia a correr, uma coluna por barbeiro, com o nome dos clientes
  e as horas. Linha vermelha na hora atual. Toca num espaço livre para marcar
  àquela hora com aquele barbeiro; toca numa marcação para ver, editar, dar
  como **Chegou / Feito / Faltou** ou apagar. Setas para mudar de dia, botão
  HOJE, filtro por barbeiro.
- **Marcar** (botão dourado) — escreve o nome: se o cliente já existe aparece
  na lista; se não, cria-se na hora com o telefone. Avisa se o barbeiro já tem
  alguém àquela hora (mas deixa marcar na mesma).
- **Menu** → **Clientes** (por ordem da última vez que lá estiveram; pesquisa
  por nome ou telefone, ficha com histórico, notas, ligar com um toque),
  **Serviços** (nome, duração e preço; a duração preenche a marcação),
  **Compras** (lista do que falta comprar), **Stock** (quantidades com +/−),
  **Em falta** (o stock abaixo do mínimo entra sozinho; dá para anotar avarias e
  passar para as compras), **Definições**.
- **Definições** — **adicionar / editar / remover
  barbeiros** (com cor própria; ao remover, passa as marcações dele para outro),
  quem usa este telemóvel, horário e dias abertos, exportar / importar dados.

## Instalar no telemóvel

- **iPhone** (Safari): abrir o endereço → botão Partilhar → "Adicionar ao ecrã
  principal".
- **Android** (Chrome): abrir o endereço → menu ⋮ → "Instalar aplicação".

## Agenda partilhada (Supabase)

Os três telemóveis veem a mesma agenda: a app guarda tudo numa base de dados
pequena no **Supabase** (projeto próprio da barbearia, separado da oficina) e
recebe as alterações dos outros em tempo real. Sem rede continua a funcionar com
a última agenda guardada e envia o que ficou pendente quando a rede voltar.

Para pôr a funcionar (uma vez só, no painel do Supabase):

1. **SQL Editor** → New query → colar o conteúdo de `supabase.sql` → **Run**.
   Cria a tabela `itens` e as regras de acesso (só quem entrou lê e escreve).
2. **Authentication → Users → Add user** → Create new user: um email e uma
   password para a equipa, com **Auto Confirm User** marcado. É com esse email e
   password que cada barbeiro entra na app, no primeiro arranque.
3. **Authentication → Sign In / Providers → Email** → desligar **Allow new users
   to sign up** → Save. Assim ninguém de fora cria conta.

O endereço do projeto e a chave *publishable* ficam em `config.js`. Essa chave
pode ser pública: sem login não dá acesso a nada. A chave `service_role`
**nunca** vai para a app.

Em Definições → **Agenda partilhada** vê-se o estado da ligação (ao vivo, a
enviar, sem rede) e dá para sair da conta. "Quem usa este telemóvel" e as luzes
de fundo ficam só no telemóvel; o resto é partilhado.

## Ficheiros

| Ficheiro | O que é |
|---|---|
| `index.html` | A página (a moldura da app). |
| `estilos.css` | O aspeto. |
| `app.js` | Os ecrãs e o que acontece ao tocar. |
| `dados.js` | Os dados, os dados de exemplo e o guardar/carregar. |
| `config.js` | Endereço e chave pública do projeto Supabase. |
| `sincronizacao.js` | A ligação ao Supabase: login, envio item a item, tempo real. |
| `supabase.sql` | O SQL que cria a tabela e as regras de acesso (correr uma vez). |
| `manifest.webmanifest` | O que torna a página instalável (nome, ícone, cores). |
| `sw.js` | O "porteiro" que guarda a app no telemóvel para abrir sem rede. Ao publicar uma versão nova, muda-se o número `VERSAO`. |
| `icones/` | O logótipo da barbearia (`logo.png`) e os ícones da app gerados a partir dele. |

## Publicar alterações

Qualquer `git push` para o ramo `main` publica sozinho no GitHub Pages
(demora cerca de um minuto).
