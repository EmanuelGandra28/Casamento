# Painel dos noivos: plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** dar ao painel o visual aprovado (etapa 3 do resumo), com a edição da programação do dia, sem perder nenhuma função atual e sem publicar.

**Architecture:** `js/noivos.js` vira só a entrada do painel. Cada tela tem um módulo em `js/painel/`, com `html()` e `bind()`. Os dados e as contas ficam em `js/painel/dados.js`, que não toca na tela e roda no Node. Nenhum arquivo do painel é baixado pelo convidado.

**Tech Stack:** HTML, CSS e JavaScript puro; Phosphor 2.1.1 pelo jsDelivr; SheetJS 0.18.5, já em uso; `node --test`; Chrome headless com o banco falso.

**Spec:** `docs/superpowers/specs/2026-12-24-novo-visual-design.md`. Modelo visual: `docs/prototipo/painel/index.html`.

## Global Constraints

- Nada de commit, push ou alteração no Supabase sem o Emanuel pedir. Esta etapa não precisa de migration.
- Orçamento, famílias, telefones e orientações dos padrinhos só para os noivos autenticados. O convidado não baixa `js/noivos.js` nem `js/painel/`.
- Só fotos reais, as que já estão em `fotos/`. Sem emoji no lugar de foto de presente.
- Cores: neblina `#f0f2f3`, mata `#16281f`, flor `#862a7c`, noite `#141a27`. O roxo marca o que pede ação. Fontes: Gloock e Albert Sans.
- Texto de no mínimo 14 px, campos de 16 px, contraste mínimo de 4,5:1.
- No celular o menu fica embaixo e a ficha da família ocupa a tela.
- Texto vindo do banco passa por `esc()`; link vindo do banco passa por `safeUrl()`.
- `primary_color`, `secondary_color`, `title_font`, `background_url` e `gifts.icon` ficam no banco, sem uso e sem serem apagados.

## Review Focus

1. Mudanças digitadas e não salvas: fechar a janela, trocar de tela ou tocar em voltar pergunta antes de perder.
2. Banco fora do ar: aparece "Tentar de novo", e nunca um painel vazio que pareça ter perdido os dados.
3. Casamento recém-criado, sem família, presente, conta nem data: todas as telas abrem e dizem o que fazer.
4. Orçamento acima do teto ou sem teto: a barra e os números continuam certos.
5. Nomes com `<`, aspas ou muito compridos em qualquer lista: aparecem como texto e cabem em 390 px.

## Arquivos

| Arquivo | Responsabilidade |
| --- | --- |
| `js/noivos.js` | Conectar, criar o casamento e abrir o painel |
| `js/painel/dados.js` | Carregar os dados, histórico, buscas e contas |
| `js/painel/casca.js` | Menu, troca de tela, botão voltar, janelas e perguntas |
| `js/painel/inicio.js` | Foto do rancho, "Para resolver", novidades e origem |
| `js/painel/convidados.js` | Lista, busca, ficha, edição, convite e lembretes |
| `js/painel/planilha.js` | Importação e exportação |
| `js/painel/presentes.js` | Lista, quem escolheu e edição |
| `js/painel/orcamento.js` | Barra, contas, categorias e teto |
| `js/painel/site.js` | "O site" e suas cinco abas |
| `css/noivos.css` | Reescrito a partir do protótipo |
| `js/base.js` | Recebe `DAY_PHOTOS` e as opções novas de `dialog()` |
| `js/convidado.js`, `css/convidado.css` | Entrada dos noivos em tela cheia, com a foto do Portal |

---

### Task 1: Dados e contas

**Files:** Create: `js/painel/dados.js`, `testes/painel-dados.test.mjs`

**Produces:** `F, B, A, P, R, V`, `load()`, `log(kind, message)`, `plain(v)`, `people()`, `isPending(f)`, `notInvited(f)`, `awaiting(f)`, `FILTERS`, `findFamilies(families, filter, text)`, `contactLine(f)`, `originStats(families)`, `budgetRef(b)`, `budgetLeft(b)`, `budgetStatus(b)`, `daysUntil(date, today)`, `dueText(b, today) → { text, urgent }`, `budgetTotals(items, cap) → { paid, left, committed, free }`, `sortBudget(items)`, `categoryTotals(items)`, `whenText(iso, now)`.

- [x] Testes: a busca ignora acento e acha pessoa, família e responsável; `free` fica negativo acima do teto e `null` sem teto; quitados vão para o fim e sem vencimento ficam antes deles; "Atrasado há 1 dia" no singular; "Hoje, 9h05", "Ontem, 20h40"; origem fora da lista padrão e "Sem origem" no fim.
- [x] Rodar e ver falhar, implementar, rodar e ver passar: `node --test testes/painel-dados.test.mjs`.

### Task 2: Moldura, entrada e Início

**Files:** Create: `js/painel/casca.js`, `js/painel/inicio.js`; Modify: `js/noivos.js`, `js/base.js`, `js/convidado.js`, `css/noivos.css`, `css/convidado.css`

**Produces:** `openShell(views)`, `go(view, options)`, `refresh()`, `ask(question, yes, detail) → Promise<boolean>`, `formWindow(html, name) → HTMLDialogElement`. Cada tela é `{ html(state), bind(el, state), sync?(state), dirty?() → boolean }`.

- [x] A tela atual fica em `history.state`, então voltar e recarregar mantêm o lugar.
- [x] Teste: entrar com senha errada e certa, abrir cada tela, voltar, recarregar, "Ver o site" e sair.
- [x] Teste: `?cena=noivos,painel-fora` mostra "Tentar de novo".

### Task 3: Convidados e planilha

**Files:** Create: `js/painel/convidados.js`, `js/painel/planilha.js`

- [x] Manter: criar, editar e excluir família, link, QR Code, convite e lembrete pelo WhatsApp com registro e aviso de repetido, importação e exportação.
- [x] Novo: busca, ficha ao lado (tela cheia no celular) e "Marcar como entregue" para convites entregues em mãos, usando `invite_sent_at`.
- [x] Testes: buscar por pessoa, abrir a ficha no celular e voltar, editar sem apagar a resposta de quem já respondeu, importar um CSV.

### Task 4: Presentes

**Files:** Create: `js/painel/presentes.js`

- [x] Manter: criar, editar e excluir, links de lojas, imagem, cotas e liberar a escolha.
- [x] Novo: loja ou Pix em cada escolha e a foto das cotas em cores no que já foi dado.
- [x] Testes: presente da loja, presente por Pix e cotas aparecem com o nome da família; liberar devolve o presente.

### Task 5: Orçamento

**Files:** Create: `js/painel/orcamento.js`

- [x] Manter: itens, teto, avisos, resumo por categoria e exportação. Novo: barra de pago, a pagar e livre.
- [x] Testes: valores da barra, teto estourado, sem teto, criar item.

### Task 6: O site

**Files:** Create: `js/painel/site.js`

- [x] Abas: Programação, Casamento, Informações, Presentes e Pix, Padrinhos. Cada aba salva só os próprios campos.
- [x] Programação: horário, título, texto, foto, ordem, remover e adicionar.
- [x] Testes: mudar a programação e ver a mudança na página do convidado; salvar uma aba não altera as outras; sair com mudança não salva pergunta antes.

### Task 7: Conferência

- [x] `npm test`, `npm run test:pagina` e as fotos de cada tela em 390×844 e 1440×900, vistas uma a uma.
- [x] Contraste do texto sobre a foto com o rancho todo aceso.
- [x] Convidado não baixa arquivos do painel nem consulta tabelas privadas.
- [x] Atualizar README e resumo.
