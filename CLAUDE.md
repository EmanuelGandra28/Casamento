# App do Casamento

## Papel e objetivo

Cuidar do site do casamento, usado pelos noivos e pelos convidados: convites com link e QR Code por família, confirmação de presença (RSVP), presentes com Pix e cotas, agenda, dress code, orçamento e atualizações.

## Stack e arquitetura

- HTML, CSS e JavaScript puro, sem framework nem etapa de build.
- Dados no Supabase (Postgres e autenticação).
- Publicação no GitHub Pages pelo GitHub Actions, a cada push na `main`.
- Para testar no computador: `npm start` e `http://localhost:4173`.

## Estrutura de pastas

- `index.html`: a página única que carrega tudo.
- `js/`: a página do convidado (`convidado.js`, `envelope.js`, `cena.js`, `presentes.js`), as funções comuns (`base.js`) e a entrada do painel (`noivos.js`).
- `js/painel/`: as telas dos noivos, baixadas só depois do login.
- `css/`: `convidado.css` e `noivos.css`.
- `fotos/`: as fotos publicadas no site.
- `testes/`: testes automáticos (`npm test` e `npm run test:pagina`) e o site com dados inventados (`npm run demo`).
- `config.example.js` e `config.js`: endereço e chave pública do Supabase.
- `server.mjs`: servidor local de teste.
- `supabase/`: `schema.sql` e as migrations, executadas em ordem.
- `.github/`: publicação automática.
- `ESCOPO_APP_CASAMENTO.md`: escopo e decisões dos noivos.
- `docs/superpowers/`: resumo e planos do visual novo.
- `Fotos para Site/` e `docs/prototipo/`: só no computador, fora do repositório.

## Restrições

- Push na `main` publica o site. Só fazer com aprovação do Emanuel.
- Nunca usar a chave `service_role` no site. Só a chave pública do Supabase.
- Orçamento, famílias, telefones e orientações dos padrinhos só podem aparecer para os noivos autenticados.
- O convidado só vê e altera a própria família, pelas funções `guest_invite` e `guest_rsvp`.
- Mudança no banco entra como nova migration em `supabase/migrations/`.
- Responder em português do Brasil.

## Integrações

- Supabase, GitHub Pages e GitHub Actions.
- WhatsApp: envio da mensagem de convite pelo botão Convite.

## Critério de entrega

- Testado em `http://localhost:4173`, também em largura de celular.
- Conferido como convidado e como noivos, sem dado privado visível para o convidado.
- Resumo do que mudou e aprovação do Emanuel antes de publicar.
