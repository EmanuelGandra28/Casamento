# Página do convidado: plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** trocar a página do convidado pelo visual aprovado (etapas 1 e 2 do resumo), sem mexer no visual do painel e sem publicar.

**Architecture:** o `app.js` vira módulos ES sem etapa de build. A página do convidado e o painel têm folhas de estilo separadas, e só uma fica ativa por vez. O painel é baixado com `import()` depois do login. Um banco falso, usado só nos testes, permite abrir todas as situações sem gravar nada no Supabase.

**Tech Stack:** HTML, CSS e JavaScript puro; supabase-js 2.45.4 e qrcode-generator 1.4.4 pelo jsDelivr; `node --test`; Chrome headless pelo protocolo de depuração.

**Spec:** `docs/superpowers/specs/2026-12-24-novo-visual-design.md`

## Global Constraints

- Nada de commit, push ou alteração no Supabase sem o Emanuel pedir. A migration é escrita e só é aplicada com o ok dele.
- O formato do link (`#c=<código>`) não muda. Só a chave pública do Supabase aparece no site.
- Cores: neblina `#f0f2f3`, mata `#16281f`, flor `#862a7c`, noite `#141a27`. Fontes: Gloock, Albert Sans, Pinyon Script.
- Texto de no mínimo 16 px na página do convidado (créditos das fotos: 14 px). Contraste mínimo de 4,5:1.
- Movimento só no envelope, no Portal, na luz da confirmação, nas cotas e no céu do final. Com "reduzir movimento", o envelope abre com transição curta.
- Texto vindo do banco passa por `esc()`; link vindo do banco passa por `safeUrl()`.
- Só fotos reais. Quatro downloads autorizados: `Pedra_Azul_Milky_Way.jpg` (Wikimedia Commons) e três fotos da Diana Light (Unsplash).
- Envelope pronto em até 3 s e até 1,5 MB antes dele, em 4G simulado. Rolagem a 50 quadros por segundo ou mais com processador 4 vezes mais lento.

## Review Focus

1. Família de uma pessoa só: os textos falam no singular e o envelope não repete o nome.
2. Nome de família comprido ou com muitas pessoas: cabe no envelope em 390 px.
3. Banco lento ou fora do ar: o envelope espera pelo nome e, em 10 s, aparece "Tentar de novo".
4. Outra família escolhe o mesmo presente antes: a mensagem do banco aparece e a lista é atualizada.
5. Segundo link aberto na mesma aba: a página troca para a família do link novo.

## Arquivos

| Arquivo | Responsabilidade |
| --- | --- |
| `index.html` | Estrutura mínima, Open Graph, pré-carregamento |
| `js/base.js` | Conexão, estado compartilhado, textos, datas, Pix, QR Code |
| `js/convidado.js` | Início do site, seções, confirmação, login |
| `js/cena.js` | Fotos fixas ao fundo, passagem pelo Portal, relógio |
| `js/envelope.js` | Abertura |
| `js/presentes.js` | Lista, cotas, reserva e Pix |
| `js/noivos.js` | Painel atual, com o mesmo comportamento |
| `css/convidado.css`, `css/noivos.css` | Uma por área; `noivos.css` é o `styles.css` atual |
| `fotos/` | WebP em duas larguras e as peças do envelope já recortadas |
| `testes/` | Testes, banco falso e servidor de demonstração (não são publicados) |

O resumo previa três arquivos em `js/`. A abertura, a cena e os presentes ganharam arquivos próprios porque cada um muda por um motivo diferente.

---

### Task 1: Fotos

**Files:** Create: `fotos/*`

**Produces:** `fotos/portal-{1400,2000}.webp`, `corredor-{900,1280}.webp`, `noite-{900,1280}.webp`, `ceu-{1600,2560}.webp`, `vista|cerimonia|salao|gramado|lago-{800,1280}.webp`, `whatsapp.jpg` (1200×630), `envelope/{frente,dentro,aba,aba-aberta,bolso,flores,mesa}.webp`.

- [x] Baixar as quatro fotos para uma pasta temporária, fora do projeto.
- [x] Recortar as peças do envelope com o código do protótipo, em Chrome headless, e salvar em WebP com transparência, 1400 px de largura.
- [x] Gerar as duas larguras das outras fotos com ffmpeg.
- [x] Conferir: folha de contato vista a olho; envelope + mesa + Portal de celular somam menos de 900 KB.

### Task 2: Separar o código sem mudar comportamento

**Files:** Create: `js/base.js`, `js/noivos.js`, `css/noivos.css`. Modify: `server.mjs` (tipo `.webp`). Test: `testes/base.test.mjs`

**Produces (`js/base.js`):** variáveis vivas `W, G, U, invite` e `set({ W, G, U, invite })`; `sb, on, $, esc, safeUrl, cash, localDate, dt, multiline, isHex, storeName, PIX_KEY_TYPES, pixReady(), pixPayload(amount), qrCanvas(text, size), giftImageUrl(path), GIFT_BUCKET, siteUrl(), inviteLink(f), calendarEvent(), googleCalendarUrl(ev), downloadIcs(ev), countdownText(), AGE_GROUPS, toast, bad`; novas: `listNames(names: string[]): string`, `envelopeNames(names: string[]): string`, `place(location: string): string`, `cityOf(address: string): string`, `hourText(time: string): string`, `clockAt(ceremonyMinutes: number, fraction: number): string`, `rsvpClosed(deadline: string|null): boolean`, `quotaMode(total: number): 'strips'|'stepper'`, `priceBands(gifts): { label, min, max }[]`.

**Produces (`js/noivos.js`):** `owner()`, `setup()`, `connect()`.

- [x] Escrever os testes:

```js
listNames(['Marina', 'Rodrigo', 'Dona Célia']) // 'Marina, Rodrigo e Dona Célia'
envelopeNames(oito nomes completos)            // só os primeiros nomes; "Dona Célia Prates" vira "Dona Célia"
place('Rancho Mineiro')                        // 'no Rancho Mineiro'
place('Igreja Matriz')                         // 'na Igreja Matriz'
cityOf('Estr. do Chapéu, Domingos Martins - ES, 29260-000') // 'Domingos Martins'
hourText('16:00:00')                           // '16h'
hourText('17:30')                              // '17h30'
clockAt(960, 0) // '15h00'
clockAt(960, 1) // '22h00'
quotaMode(12)   // 'strips'
quotaMode(13)   // 'stepper'
priceBands(menos de 9 presentes) // []
pixPayload(222) // termina com o CRC de 4 dígitos que confere e contém '5406222.00'
```

- [x] Rodar `node --test testes/` e ver falhar por falta do módulo.
- [x] Mover o código. O painel leva `pop`, `closeModal`, `paint`, `giftCard` só na versão dos noivos e tudo a partir de `admin()`. A confirmação e a lista do convidado não vão para o painel.
- [x] Rodar `node --test testes/` e ver passar.

### Task 3: Banco

**Files:** Create: `supabase/migrations/008_novo_visual.sql`

- [x] Escrever a migration conforme a seção "Banco" do resumo: `weddings.schedule`, `gift_reservations.method`, `reserve_gift` com `p_method`, `guest_invite` com `method`.
- [x] A página aceita o banco antes e depois da migration: sem `schedule`, a seção "O dia" não aparece; `p_method` só é enviado quando a pessoa escolhe Pix em um presente comum.
- [x] Aplicação: feita em 24/12/2026, com o ok do Emanuel.

### Task 4: Página, cena e envelope

**Files:** Create: `js/convidado.js`, `js/cena.js`, `js/envelope.js`, `css/convidado.css`. Modify: `index.html`, `.github/workflows/deploy-pages.yml`. Delete: `app.js`, `styles.css`

**Produces:** `cena.js`: `mountScene({ ceremony: number|null }): { paint(), place(), layout, stop() }`. `envelope.js`: `showEnvelope(): { address(family, names), open(): Promise, close(), failed: Promise }`. `convidado.js`: `boot()`, `guestPage()`, `login()`.

- [x] Seções na ordem do resumo: Portal, chegada ao altar, O dia, Padrinhos, Informações, Quem vem?, Presentes, fim.
- [x] Fotos de baixo só carregam quando a pessoa se aproxima. O céu recebe o endereço quando "Quem vem?" chega perto da tela.
- [x] O código do convite só é guardado depois que o banco confirma que ele existe.
- [x] `deploy-pages.yml` copia `index.html config.js .nojekyll` e as pastas `js css fotos`.

### Task 5: Quem vem? e presentes

**Files:** Create: `js/presentes.js`. Modify: `js/convidado.js`

**Produces:** `renderGifts(el: Element): void`, `refreshGifts(): Promise<void>`.

- [x] Confirmação dentro da página, com resposta atual marcada, recado e prazo.
- [x] Presentes, cotas (faixas até 12, menos e mais acima disso), escolha entre loja e Pix, "Ver Pix", desistir, contribuição livre e filtro a partir de nove presentes.

### Task 6: Conferência

**Files:** Create: `testes/banco-falso.js`, `testes/demo.mjs`, `testes/pagina.test.mjs`

- [x] `testes/demo.mjs` serve o site em `http://localhost:4174` com o banco falso no lugar do supabase-js.
- [x] `testes/pagina.test.mjs` abre em 390×844 e 1440×900: convite comum, uma pessoa, padrinhos, sem link, link inválido, prazo encerrado, presente disputado, Pix sem chave, muitos presentes, banco fora do ar, "reduzir movimento" e painel. Em cada um: zero exceções, zero sobra lateral, nenhum texto menor que o mínimo.
- [x] Como convidado, `js/noivos.js` não é baixado e nenhuma consulta vai a `families`, `guests`, `budget_items`, `wedding_private`, `wedding_party_info` ou `activity_log`.
- [x] Medir peso, tempo até o envelope e quadros por segundo contra as metas.
- [x] Abrir com o banco de verdade em `http://localhost:4173`, só leitura.
- [x] Atualizar o `README.md` e o resumo.
