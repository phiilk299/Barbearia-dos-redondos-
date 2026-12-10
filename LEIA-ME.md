# Agenda — Barbearia dos Redondos

App de marcações para os barbeiros, feita para o telemóvel e instalável como
app (PWA). Não precisa de servidor nem de instalar nada: são ficheiros simples
servidos pelo GitHub Pages.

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
- **Clientes** — pesquisa por nome ou telefone, ficha com histórico de cortes,
  notas ("gosta do degradê baixo"), ligar com um toque.
- **Serviços** — nome, duração e preço. A duração preenche a marcação.
- **Mais** → **Compras** (lista do que falta comprar), **Stock** (quantidades com
  +/−), **Em falta** (o stock abaixo do mínimo entra sozinho; dá para anotar
  avarias e passar para as compras), **Definições**.
- **Definições** — nome e logótipo da barbearia, **adicionar / editar / remover
  barbeiros** (com cor própria; ao remover, passa as marcações dele para outro),
  quem usa este telemóvel, horário e dias abertos, exportar / importar dados.

## Instalar no telemóvel

- **iPhone** (Safari): abrir o endereço → botão Partilhar → "Adicionar ao ecrã
  principal".
- **Android** (Chrome): abrir o endereço → menu ⋮ → "Instalar aplicação".

## Importante: onde ficam os dados

Nesta **amostra** os dados ficam guardados **no próprio telemóvel** (localStorage).
Ou seja, cada telemóvel tem a sua agenda; o que o Rui marca não aparece no do
Miguel. Para os três verem a mesma agenda em tempo real falta ligar uma base de
dados pequena (por exemplo Supabase, a mesma que a app da oficina usa). Está
preparado para isso: só se troca `carregar` e `guardar` em `dados.js`; o resto
da app não muda.

Até lá, "Definições → Exportar / Importar" serve para copiar a agenda de um
telemóvel para outro.

## Ficheiros

| Ficheiro | O que é |
|---|---|
| `index.html` | A página (a moldura da app). |
| `estilos.css` | O aspeto. |
| `app.js` | Os ecrãs e o que acontece ao tocar. |
| `dados.js` | Os dados, os dados de exemplo e o guardar/carregar. |
| `manifest.webmanifest` | O que torna a página instalável (nome, ícone, cores). |
| `sw.js` | O "porteiro" que guarda a app no telemóvel para abrir sem rede. Ao publicar uma versão nova, muda-se o número `VERSAO`. |
| `icones/` | Ícones da app. Para pôr o logótipo da barbearia, substituir `icone.svg` e os PNG pelos deles (mesmas medidas). |

## Publicar alterações

Qualquer `git push` para o ramo `main` publica sozinho no GitHub Pages
(demora cerca de um minuto). O logótipo também pode ser trocado dentro da app,
em Definições, mas esse fica só nesse telemóvel.
