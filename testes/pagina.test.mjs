// Abre a página do convidado no Chrome e percorre cada situação. Rode com: npm run test:pagina
import { describe, test } from 'node:test'
import assert from 'node:assert/strict'
import { chrome, PHONE, DESKTOP, address, text, click, photo, show, enter, finish, contrastOver, sleep } from './apoio.mjs'

const OLIVEIRA = 'oliveira-exemplo-0001'

describe('página do convidado', { concurrency: 5 }, () => {
  for (const [name, size] of [['celular', PHONE], ['computador', DESKTOP]]) {
    test(`convite comum, do envelope ao Pix (${name})`, async () => {
      const page = await chrome.newPage(size)
      await page.goto(address(OLIVEIRA))
      await page.until(`document.querySelector('#env') && !document.querySelector('#env').disabled`)
      assert.equal(await text(page, '.who'), 'Família Oliveira')
      assert.equal(await text(page, '.names'), 'Marina, Rodrigo e Dona Célia')
      assert.equal(await page.eval(`return document.querySelector('#main').inert`), true)
      await click(page, '#env')
      await page.until(`!document.querySelector('#open')`, 12000)
      await sleep(900)
      await photo(page, `${name}-01-portal`)
      assert.match(await text(page, '.hero .a'), /Família Oliveira, vocês estão convidados para o nosso casamento: sábado, 12 de outubro de 2030, às 16h, no Rancho Mineiro, em Domingos Martins\./)
      await contrastOver(page, '.hero .a p, .hero .a a:not(.btn)')

      // Confirmação
      await show(page, '#presenca')
      await click(page, '#send')
      assert.match(await text(page, '#msg'), /Falta responder por Marina, Rodrigo e Dona Célia\./)
      await page.eval(`document.querySelectorAll('input[value=confirmed]').forEach((i) => i.click()); document.querySelector('#rsvp textarea').value = 'Dona Célia usa cadeira de rodas.'`)
      await click(page, '#send')
      await page.until(`document.querySelector('#msg').innerText.includes('Resposta enviada')`)
      assert.match(await text(page, '#msg'), /Marina, Rodrigo e Dona Célia, esperamos vocês em 12 de outubro\./)
      await page.until(`!document.querySelector('#send').disabled`)
      assert.equal(await text(page, '#send'), 'Alterar resposta')
      await sleep(1300)
      await photo(page, `${name}-02-presenca`)
      await contrastOver(page, '.answer h2, .answer > p, #rsvp legend, .opt label, #rsvp .field, #msg')

      // Presente comum por Pix
      await show(page, '.gifts', `${name}-03-presente`)
      await click(page, '[data-item]')
      await sleep(200)
      await photo(page, `${name}-04-escolha`)
      await page.eval(`document.querySelector('dialog input[value=pix]').click()`)
      await click(page, 'dialog .btn')
      await page.until(`document.querySelector('dialog .code')`)
      assert.match(await page.eval(`return document.querySelector('dialog .code').value`), /54071200\.00/)
      await sleep(200)
      await photo(page, `${name}-05-pix`)
      await click(page, 'dialog .close')
      assert.match(await text(page, '.gift'), /Vocês escolheram este presente, por Pix\./)
      await click(page, '.gift [data-cancel]')
      await click(page, 'dialog .btn')
      await page.until(`document.querySelector('[data-item]')`)
      await page.until(`!document.querySelector('dialog')`)

      // Cotas
      await show(page, '.quota')
      await page.eval(`[...document.querySelectorAll('.strips button:not(:disabled)')].slice(0, 3).forEach((b) => b.click())`)
      assert.equal(await text(page, '[data-give]'), 'Dar R$ 666,00')
      await sleep(700)
      await photo(page, `${name}-06-cotas`)
      await click(page, '[data-give]')
      await click(page, 'dialog .btn')
      await page.until(`document.querySelector('dialog .code')`)
      assert.match(await page.eval(`return document.querySelector('dialog .code').value`), /5406666\.00/)
      await click(page, 'dialog .close')
      assert.equal(await page.eval(`return document.querySelectorAll('.strips .taken').length`), 5)

      await page.eval(`scrollTo(0, 1e9)`)
      await sleep(900)
      await photo(page, `${name}-07-fim`)
      await contrastOver(page, '.end h2, .end p, .end nav button, .end small')

      // Nada do painel chega ao convidado.
      assert.ok(!page.requests.some((u) => u.includes('noivos')), 'baixou arquivo do painel')
      const asked = new Set(await page.eval('return consultas'))
      for (const t of ['families', 'guests', 'budget_items', 'wedding_private', 'wedding_party_info', 'activity_log', 'gift_reservations'])
        assert.ok(!asked.has(t), 'consultou ' + t)
      assert.equal(await page.eval(`return !!document.querySelector('#padrinhos')`), false)
      await finish(page)
    })
  }

  test('segunda visita vai direto para a página e o envelope pode ser aberto de novo', async () => {
    const page = await enter(OLIVEIRA, { calm: false })
    await page.goto('about:blank')
    await page.goto(address(''))
    await page.until(`document.querySelector('#presentes')?.innerText`)
    assert.equal(await page.eval(`return !!document.querySelector('#open')`), false)
    assert.match(await text(page, '.hero .a'), /Família Oliveira/)
    await click(page, '#reopen')
    await page.until(`document.querySelector('#env') && !document.querySelector('#env').disabled`)
    assert.equal(await page.eval(`return scrollY`), 0)
    await click(page, '#env')
    await page.until(`!document.querySelector('#open')`, 12000)
    assert.equal(await page.eval(`return document.querySelector('#main').inert`), false)
    await finish(page)
  })

  test('convite para uma pessoa fala no singular', async () => {
    const page = await chrome.newPage({ ...PHONE, calm: true })
    await page.goto(address('bruna-exemplo-000002'))
    await page.until(`document.querySelector('#env') && !document.querySelector('#env').disabled`)
    assert.equal(await text(page, '.names'), '')
    assert.equal(await text(page, '#hint'), 'Toque no envelope para abrir')
    await click(page, '#env')
    await page.until(`!document.querySelector('#open')`)
    assert.match(await text(page, '.hero .a'), /Bruna, queremos você no nosso casamento/)
    const all = await page.eval(`return document.querySelector('.hero').innerText + document.querySelector('#presenca').innerText + document.querySelector('#presentes').innerText`)
    assert.doesNotMatch(all, /\b(vocês|toquem|escolham|respondam|levem|mandem)\b/i)
    await finish(page)
  })

  test('família grande e nome comprido cabem no envelope e na confirmação', async () => {
    const page = await chrome.newPage({ ...PHONE, calm: true })
    await page.goto(address('grande-exemplo-00004'))
    await page.until(`document.querySelector('#env') && !document.querySelector('#env').disabled`)
    await sleep(700)
    await photo(page, 'grande-envelope')
    const fits = await page.eval(`const box = document.querySelector('#paper').getBoundingClientRect(); return ['.who', '.names'].map((s) => { const r = document.querySelector(s).getBoundingClientRect(); return r.left >= box.left && r.right <= box.right && r.bottom <= box.bottom })`)
    assert.deepEqual(fits, [true, true])
    await click(page, '#env')
    await page.until(`!document.querySelector('#open')`)
    await show(page, '#presenca', 'grande-presenca')
    const apart = await page.eval(`return [...document.querySelectorAll('#rsvp fieldset')].every((f) => { const l = f.querySelector('legend').getBoundingClientRect(), o = f.querySelector('.opt').getBoundingClientRect(); return l.right <= o.left + 1 || l.bottom <= o.top + 1 })`)
    assert.ok(apart, 'nome encosta nos botões')
    const broken = await page.eval(`
      const words = []
      for (const l of document.querySelectorAll('#rsvp legend')) {
        const node = [...l.childNodes].find((n) => n.nodeType === 3), range = document.createRange()
        for (const m of node.data.matchAll(/\\S+/g)) { range.setStart(node, m.index); range.setEnd(node, m.index + m[0].length); if (range.getClientRects().length > 1) words.push(m[0]) }
      }
      return words`)
    assert.deepEqual(broken, [], 'nome quebrado no meio da palavra')
    await finish(page)
  })

  for (const [name, size] of [['celular', PHONE], ['computador', DESKTOP]])
    test(`padrinhos veem a parte deles (${name})`, async () => {
      const page = await enter('padrinhos-exemplo-03', { size })
      await show(page, '#padrinhos', `padrinhos-${name}`)
      assert.match(await text(page, '#padrinhos'), /Que bom ter vocês do nosso lado\.[\s\S]*Traje[\s\S]*Chegada/)
      assert.doesNotMatch(await text(page, '#padrinhos'), /Ensaio/)
      await finish(page)
    })

  test('sem convite: página geral, sem envelope, sem confirmação e sem escolher presente', async () => {
    const page = await enter('')
    await photo(page, 'sem-convite')
    assert.equal(await page.eval(`return !!document.querySelector('#rsvp, [data-item], [data-give], #reopen')`), false)
    assert.match(await text(page, '#presenca'), /link que mandamos para cada família/)
    assert.ok(!page.requests.some((u) => u.includes('envelope/')), 'baixou o envelope à toa')
    await contrastOver(page, '.hero .a p')
    await finish(page)
  })

  test('link inválido avisa, abre a página geral e não fica guardado', async () => {
    const page = await chrome.newPage({ ...PHONE, calm: true })
    await page.goto(address('codigo-que-nao-existe'))
    await page.until(`document.querySelector('#toast.show')`)
    await page.until(`!document.querySelector('#open')`)
    assert.match(await text(page, '#toast'), /Convite não encontrado/)
    assert.equal(await page.eval(`return localStorage.getItem('casamento:convite')`), null)
    await finish(page)
  })

  test('outro convite na mesma aba troca de família', async () => {
    const page = await enter(OLIVEIRA)
    await page.goto(address('padrinhos-exemplo-03'))
    await page.until(`document.querySelector('.who')?.innerText === 'Júlia e Caio'`)
    await finish(page)
  })

  test('âncoras não apagam o código do convite do endereço', async () => {
    const page = await enter(OLIVEIRA)
    await click(page, '#toRsvp')
    await sleep(300)
    assert.equal(await page.eval(`return location.hash`), '#c=' + OLIVEIRA)
    assert.ok((await page.eval(`return scrollY`)) > 1000)
    await finish(page)
  })

  test('prazo encerrado bloqueia a resposta', async () => {
    const page = await enter(OLIVEIRA, { scene: 'prazo' })
    assert.match(await text(page, '#presenca'), /O prazo para confirmar presença terminou/)
    assert.equal(await page.eval(`return !!document.querySelector('#send, #rsvp input:not(:disabled)')`), false)
    await finish(page)
  })

  test('presente escolhido antes por outra família', async () => {
    const page = await enter(OLIVEIRA, { scene: 'disputado' })
    await click(page, '[data-item]')
    await click(page, 'dialog .btn')
    await page.until(`document.querySelector('dialog .error').innerText`)
    assert.match(await text(page, 'dialog .error'), /já foi escolhido por outro convidado/)
    assert.match(await text(page, '.gift'), /Já escolhido/)
    await finish(page)
  })

  test('sem chave Pix: cotas paradas, sem contribuição livre e presente só pela loja', async () => {
    const page = await enter(OLIVEIRA, { scene: 'sem-pix' })
    assert.equal(await page.eval(`return !!document.querySelector('.strips button:not(:disabled), [data-give], #free')`), false)
    await click(page, '[data-item]')
    assert.equal(await page.eval(`return !!document.querySelector('dialog input[type=radio]')`), false)
    await click(page, 'dialog .btn')
    await page.until(`document.querySelector('dialog').innerText.includes('Obrigado!')`)
    assert.match(await text(page, 'dialog'), /Amazon[\s\S]*Mercado Livre/)
    await finish(page)
  })

  for (const [name, size] of [['celular', PHONE], ['computador', DESKTOP]])
    test(`muitos presentes: filtro por valor (${name})`, async () => {
      const page = await enter(OLIVEIRA, { scene: 'muitos', size })
      await show(page, '.bands', `muitos-${name}`)
      const count = () => page.eval(`return document.querySelectorAll('.gift').length`)
      const total = await count()
      let sum = 0
      const bands = await page.eval(`return [...document.querySelectorAll('[data-band]')].slice(1).map((b) => b.dataset.band)`)
      assert.ok(bands.length >= 2)
      for (const b of bands) {
        await page.eval(`[...document.querySelectorAll('[data-band]')].find((x) => x.dataset.band === ${JSON.stringify(b)}).click()`)
        sum += await count()
      }
      assert.equal(sum, total)
      await finish(page)
    })

  test('mais de 12 cotas usa menos e mais', async () => {
    const page = await enter(OLIVEIRA, { scene: 'contador' })
    await page.eval(`const more = document.querySelector('[data-step="1"]'); for (let i = 0; i < 40; i++) more.click()`)
    assert.equal(await text(page, '.stepper output'), '28')
    assert.equal(await text(page, '[data-give]'), 'Dar R$ 6.216,00')
    await show(page, '.quota', 'contador')
    await finish(page)
  })

  test('campos vazios somem da página', async () => {
    const page = await enter(OLIVEIRA, { scene: 'vazio' })
    assert.equal(await text(page, '#dia'), '')
    assert.doesNotMatch(await text(page, '#info'), /O que vestir|Dúvidas/)
    assert.match(await text(page, '#info'), /Como chegar[\s\S]*Salvar na agenda/)
    await show(page, '#info', 'vazio')
    await finish(page)
  })

  test('banco fora do ar: em dez segundos aparece "Tentar de novo"', async () => {
    const page = await chrome.newPage(PHONE)
    await page.goto(address(OLIVEIRA, 'fora'))
    await page.until(`document.querySelector('#open.ready')`)
    assert.equal(await page.eval(`return document.querySelector('#env').disabled`), true)
    await page.until(`document.querySelector('.failed')`, 14000)
    await photo(page, 'fora-do-ar')
    assert.equal(await text(page, '#again'), 'Tentar de novo')
    await finish(page)
  })

  test('se as fotos do envelope falharem, a página abre sem ele', async () => {
    const page = await chrome.newPage(PHONE)
    await page.call('Network.setBlockedURLs', { urls: ['*envelope/aba.webp*'] })
    await page.goto(address(OLIVEIRA))
    await page.until(`document.querySelector('#main')?.innerText.includes('Família Oliveira') && !document.querySelector('#open')`)
    assert.equal(await page.eval(`return document.querySelector('#main').inert`), false)
    page.errors = page.errors.filter((e) => !e.includes('ERR_BLOCKED_BY_CLIENT'))
    await finish(page)
  })

  test("a marca d'água do casamentos.com.br fica inteira e visível em toda largura", async () => {
    // Onde a marca está em cada foto, em fração da largura e da altura: esquerda, topo, direita, base.
    const marks = { cerimonia: [0.43, 0.49, 0.57, 0.51], gramado: [0.43, 0.48, 0.57, 0.525], lago: [0.43, 0.48, 0.57, 0.52] }
    for (const scene of ['', 'contador'])
      await Promise.all([320, 390, 768, 1440, 1920].map(async (width) => {
        const page = await enter(OLIVEIRA, { scene, size: { width, height: 900 } })
        const seen = await page.eval(`
          const marks = ${JSON.stringify(marks)}, seen = []
          for (const img of document.querySelectorAll('#main img')) {
            const name = Object.keys(marks).find((k) => img.src.includes('fotos/' + k + '-'))
            if (!name) continue
            img.loading = 'eager'
            await img.decode()
            const frame = (img.closest('.strips, .fill') || img).getBoundingClientRect(), box = img.getBoundingClientRect()
            const k = Math.max(box.width / img.naturalWidth, box.height / img.naturalHeight), w = img.naturalWidth * k, h = img.naturalHeight * k
            const [px, py] = getComputedStyle(img).objectPosition.split(' ').map((v) => parseFloat(v) / 100)
            const x = box.x + (box.width - w) * px, y = box.y + (box.height - h) * py, [l, t, r, b] = marks[name]
            const light = [img, img.parentElement].map((e) => /brightness\\(([\\d.]+)/.exec(getComputedStyle(e).filter)?.[1] ?? 1)
            seen.push({ name, inside: x + l * w >= frame.left && x + r * w <= frame.right && y + t * h >= frame.top && y + b * h <= frame.bottom, light: Math.min(...light) })
          }
          return seen`)
        const where = `${width}px ${scene}`
        assert.deepEqual([...new Set(seen.map((s) => s.name))].sort(), ['cerimonia', 'gramado', 'lago'], where)
        for (const s of seen) assert.ok(s.inside && s.light >= 0.9, `${where}: marca cortada ou escura em ${s.name} ${JSON.stringify(s)}`)
        await page.close()
      }))
  })
})
