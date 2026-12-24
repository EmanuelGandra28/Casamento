// Lista de presentes: cotas, presentes comuns, escolha entre loja e Pix e contribuição livre.
import {
  $, G, PIX_KEY_TYPES, W, cash, dialog, esc, friendly, giftImageUrl, giftLeft, inBand, invite, loadInvite, multiline, pixPayload,
  pixReady, priceBands, qrCanvas, quotaMode, safeUrl, sb, set, storeName,
} from './base.js'

let root = null
let band = null

const many = () => !invite || invite.guests.length > 1
const you = (plural, single) => (many() ? plural : single)
const mineOf = (g) => (invite?.reservations || []).filter((r) => r.gift_id === g.id)
const count = (n) => `${n} ${n === 1 ? 'cota' : 'cotas'}`

export function renderGifts(el) {
  root = el
  const quotas = G.filter((g) => g.kind === 'quota')
  const items = G.filter((g) => g.kind !== 'quota')
  const bands = priceBands(items)
  if (!bands.some((b) => b.label === band)) band = null
  const shown = band ? items.filter((g) => inBand(g.price, bands.find((b) => b.label === band))) : items
  const filter = bands.length
    ? `<div class="bands" role="group" aria-label="Filtrar por valor">${[null, ...bands.map((b) => b.label)]
        .map((label) => `<button type="button" aria-pressed="${band === label}" data-band="${esc(label ?? '')}">${esc(label ?? 'Todos')}</button>`)
        .join('')}</div>`
    : ''
  root.innerHTML = `<h2>Presentes</h2>
    ${!G.length ? '<p class="lead">A lista ainda não foi publicada.</p>' : ''}
    ${G.length && !invite ? '<p class="lead">Para escolher um presente, abra o site pelo link do seu convite. Assim ninguém dá a mesma coisa.</p>' : ''}
    ${quotas.map(quotaHtml).join('')}
    ${filter}
    ${shown.length ? `<div class="gifts">${shown.map(itemHtml).join('')}</div>` : ''}
    ${pixReady() ? freeHtml() : ''}`
  bind(bands)
}

export async function refreshGifts() {
  const [g, found] = await Promise.all([sb.from('gifts').select('*').eq('wedding_id', W.id).order('created_at'), loadInvite(invite.token)])
  if (g.error) throw g.error
  set({ G: g.data, invite: found || invite })
  renderGifts(root)
}

// ---------- Cotas ----------

const quotaPicture = (g) => ({
  src: g.image_path ? giftImageUrl(g.image_path) : 'fotos/lago-1280.webp',
  alt: g.image_path ? '' : 'Gramado do rancho, com o lago ao fundo',
})

function quotaHtml(g) {
  const { src } = quotaPicture(g)
  const left = giftLeft(g)
  const open = !!invite && pixReady() && left > 0
  const strips = quotaMode(g.quota_total) === 'strips'
  const how = strips ? ` ${you('Toquem nas que quiserem', 'Toque nas que quiser')} dar.` : ''
  const picture = strips
    ? `<div class="strips" style="--n: ${g.quota_total}">${Array.from({ length: g.quota_total }, (_, i) => {
        const taken = i < g.taken
        const label = `Cota ${i + 1}${taken ? ', já dada' : ''}`
        return `<button type="button" style="--i: ${i}" class="${taken ? 'taken' : ''}" ${taken || !open ? 'disabled' : ''} aria-pressed="false" aria-label="${label}"><img alt="" loading="lazy" src="${esc(src)}"></button>`
      }).join('')}</div>`
    : `<div class="fill" style="--part: ${g.taken / g.quota_total}"><img alt="" loading="lazy" src="${esc(src)}"><img alt="" loading="lazy" src="${esc(src)}"></div>`
  const stepper =
    !strips && open
      ? `<div class="stepper" role="group" aria-label="Quantidade de cotas"><button type="button" data-step="-1" aria-label="Uma cota a menos">−</button><output>0</output><button type="button" data-step="1" aria-label="Uma cota a mais">+</button></div>`
      : ''
  return `<article class="quota" data-quota="${g.id}">
    <h3>${esc(g.name)}</h3>
    ${g.description ? `<p>${multiline(g.description)}</p>` : ''}
    <p>Cada cota de ${cash(g.price)} devolve a cor a um pedaço da foto.${open ? how : ''}</p>
    ${picture}
    <div class="row"><p class="total"></p>${stepper}${open ? '<button type="button" class="btn" data-give disabled></button>' : ''}</div>
    ${mineOf(g).map((r) => reservationHtml(g, r)).join('')}
  </article>`
}

function bindQuota(el) {
  const g = G.find((x) => x.id === el.dataset.quota)
  const left = giftLeft(g)
  const give = $('[data-give]', el)
  const total = $('.total', el)
  let chosen = 0
  const show = () => {
    total.textContent = chosen
      ? `${count(chosen)}: ${cash(chosen * g.price)}`
      : left
        ? `${g.taken || 0} de ${g.quota_total} cotas já foram dadas.`
        : 'Todas as cotas já foram dadas.'
    if (!give) return
    give.disabled = !chosen
    give.textContent = chosen ? `Dar ${cash(chosen * g.price)}` : you('Escolham uma cota', 'Escolha uma cota')
  }
  const strips = $('.strips', el)
  if (strips)
    strips.onclick = (e) => {
      const b = e.target.closest('button:not(:disabled)')
      if (!b) return
      b.setAttribute('aria-pressed', b.classList.toggle('on'))
      chosen = strips.querySelectorAll('.on').length
      show()
    }
  const stepper = $('.stepper', el)
  if (stepper)
    stepper.onclick = (e) => {
      const step = +e.target.dataset.step
      if (!step) return
      chosen = Math.min(left, Math.max(0, chosen + step))
      $('output', stepper).textContent = chosen
      $('.fill', el).style.setProperty('--part', (g.taken + chosen) / g.quota_total)
      show()
    }
  if (give) give.onclick = () => giveQuota(g, chosen)
  show()
}

// ---------- Presentes comuns ----------

const stores = (g) => (g.links || []).map(safeUrl).filter(Boolean)
const storeLinks = (g) =>
  stores(g).length
    ? `<p class="links">${stores(g)
        .map((u) => `<a href="${esc(u)}" target="_blank" rel="noopener">${esc(storeName(u))}</a>`)
        .join('')}</p>`
    : ''

function itemHtml(g) {
  const mine = mineOf(g)
  const gone = !giftLeft(g)
  const picture = g.image_path
    ? `<div class="pic"><img loading="lazy" alt="" src="${esc(giftImageUrl(g.image_path))}"></div><div class="about"><h3>${esc(g.name)}</h3>`
    : `<h3 class="pic name">${esc(g.name)}</h3><div class="about">`
  return `<article class="gift ${gone && !mine.length ? 'gone' : ''}">
    ${picture}
    ${g.description ? `<p>${multiline(g.description)}</p>` : ''}
    ${+g.price > 0 ? `<p class="price">${cash(g.price)}</p>` : ''}
    ${gone ? '' : storeLinks(g)}
    ${mine.map((r) => reservationHtml(g, r)).join('')}
    ${gone && !mine.length ? '<p class="status">Já escolhido</p>' : ''}
    ${!gone && invite ? `<button type="button" class="btn" data-item="${g.id}">Dar este presente</button>` : ''}
  </div></article>`
}

// O que a família já escolheu, com o Pix à mão e a opção de desistir.
function reservationHtml(g, r) {
  const quota = g.kind === 'quota'
  const pix = quota || r.method === 'pix'
  const text = quota
    ? `${you('Vocês escolheram', 'Você escolheu')} ${count(r.quantity)}: ${cash(r.quantity * g.price)}.`
    : `${you('Vocês escolheram', 'Você escolheu')} este presente${pix ? ', por Pix' : ''}.`
  return `<div class="mine"><p>${text}</p>
    ${pix ? '' : storeLinks(g)}
    <p class="links">${pix && pixReady() ? `<button type="button" class="link" data-pix="${r.id}">Ver o Pix</button>` : ''}<button type="button" class="link" data-cancel="${r.id}">Desistir</button></p></div>`
}

// ---------- Escolha ----------

const SAVED = 'Obrigado! O Pix também fica guardado na página, em “Ver o Pix”.'
const NOTE = '<label class="field">Recado para os noivos (opcional)<textarea name="message" maxlength="500" rows="3"></textarea></label>'

async function reserve(g, form, extra) {
  const button = $('.btn', form)
  const error = $('.error', form)
  button.disabled = true
  error.textContent = ''
  const r = await sb.rpc('reserve_gift', { p_token: invite.token, p_gift: g.id, p_message: form.message.value, ...extra })
  if (r.error) console.warn(r.error)
  // Mesmo quando outra família chegou antes, a lista precisa mostrar a situação atual.
  await refreshGifts().catch(console.warn)
  if (!r.error) return true
  error.textContent = friendly(r.error)
  button.disabled = false
  return false
}

function giveQuota(g, quantity) {
  const total = quantity * g.price
  const d = dialog(`<h2>${esc(g.name)}</h2>
    <p>${count(quantity)}, no total de ${cash(total)}. As cotas ficam reservadas e o Pix aparece em seguida.</p>
    <form>${NOTE}<p class="error" role="alert"></p><button class="btn">Reservar e ver o Pix</button></form>`)
  $('form', d).onsubmit = async (e) => {
    e.preventDefault()
    if (!(await reserve(g, e.target, { p_quantity: quantity }))) return
    showPix($('.body', d), total, SAVED)
  }
}

function giveItem(g) {
  const byPix = pixReady() && +g.price > 0
  const byStore = stores(g).length > 0
  const choice = byPix && byStore
  const names = stores(g).map(storeName)
  const option = (value, title, text, checked) =>
    `<label class="choice"><input type="radio" name="method" value="${value}" ${checked ? 'checked' : ''}><span><b>${title}</b>${esc(text)}</span></label>`
  const d = dialog(`<h2>${esc(g.name)}</h2>
    <p>O presente fica reservado para ${you('vocês', 'você')} e aparece como escolhido para os outros convidados.</p>
    <form>
      ${
        choice
          ? `<fieldset class="choices"><legend>Como ${you('vocês preferem', 'você prefere')} dar?</legend>
              ${option('store', 'Comprar na loja', [...new Set(names)].join(', '), true)}${option('pix', 'Dar o valor por Pix', cash(g.price))}</fieldset>`
          : `<input type="hidden" name="method" value="${byPix ? 'pix' : 'store'}">${byPix ? `<p>O presente é dado por Pix, no valor de ${cash(g.price)}.</p>` : ''}`
      }
      ${NOTE}<p class="error" role="alert"></p><button class="btn">Reservar presente</button>
    </form>`)
  $('form', d).onsubmit = async (e) => {
    e.preventDefault()
    const method = new FormData(e.target).get('method')
    if (!(await reserve(g, e.target, method === 'pix' ? { p_method: 'pix' } : {}))) return
    if (method === 'pix') return showPix($('.body', d), +g.price, SAVED)
    $('.body', d).innerHTML = `<h2>Obrigado!</h2><p>${esc(g.name)} ficou reservado para ${you('vocês', 'você')}.${
      byStore ? ` Agora é só comprar na loja que ${you('preferirem', 'preferir')}:` : ''
    }</p>${storeLinks(g)}`
  }
}

function cancel(id) {
  const r = invite.reservations.find((x) => x.id === id)
  const g = G.find((x) => x.id === r.gift_id)
  const d = dialog(`<h2>Desistir de ${esc(g.name)}?</h2>
    <p>O presente volta para a lista e outra família pode escolher.</p>
    <form><p class="error" role="alert"></p><button class="btn">Desistir do presente</button></form>`)
  $('form', d).onsubmit = async (e) => {
    e.preventDefault()
    $('.btn', d).disabled = true
    const done = await sb.rpc('cancel_gift_reservation', { p_token: invite.token, p_reservation: id })
    await refreshGifts().catch(console.warn)
    if (!done.error) return d.close()
    $('.error', d).textContent = friendly(done.error)
    $('.btn', d).disabled = false
  }
}

// ---------- Pix ----------

function showPix(target, amount, note = '') {
  const code = pixPayload(amount)
  target.innerHTML = `<h2>${amount > 0 ? cash(amount) : 'Pix de valor livre'}</h2>
    ${note ? `<p>${note}</p>` : ''}
    <p>No celular, copie o código e cole no aplicativo do banco, em Pix copia e cola. No computador, leia o QR Code.</p>
    <div class="pix"><div class="qr"></div>
      <div><label class="field">Código Pix<input class="code" readonly value="${esc(code)}"></label>
      <button type="button" class="btn copy">Copiar código</button>
      <p>Quem recebe: ${esc(W.pix_name)} (${esc((PIX_KEY_TYPES[W.pix_key_type] || 'chave').toLowerCase().replace('cpf', 'CPF').replace('cnpj', 'CNPJ'))})</p></div></div>`
  $('.qr', target).append(qrCanvas(code, 5))
  $('.copy', target).onclick = async (e) => {
    try {
      await navigator.clipboard.writeText(code)
    } catch {
      $('.code', target).select()
      document.execCommand('copy')
    }
    e.target.textContent = 'Código copiado'
  }
}

function freeHtml() {
  return `<article class="free"><div><h3>Contribuição livre</h3><p>Se ${you('preferirem', 'preferir')} dar outro valor, ${you('mandem', 'mande')} por Pix.</p></div>
    <form id="free"><label class="field">Valor em reais (opcional)<input name="amount" type="number" inputmode="decimal" min="1" step="0.01"></label><button class="btn">Ver o Pix</button></form></article>`
}

function bind(bands) {
  root.querySelectorAll('[data-quota]').forEach(bindQuota)
  root.onclick = (e) => {
    const b = e.target.closest('button')
    if (!b) return
    const { item, pix, cancel: drop } = b.dataset
    if (item) giveItem(G.find((g) => g.id === item))
    if (drop) cancel(drop)
    if (pix) {
      const r = invite.reservations.find((x) => x.id === pix)
      showPix($('.body', dialog('')), r.quantity * G.find((g) => g.id === r.gift_id).price)
    }
    if ('band' in b.dataset) {
      band = bands.find((x) => x.label === b.dataset.band)?.label ?? null
      renderGifts(root)
      ;[...root.querySelectorAll('[data-band]')].find((x) => x.dataset.band === (band ?? ''))?.focus()
    }
  }
  const free = $('#free')
  if (free)
    free.onsubmit = (e) => {
      e.preventDefault()
      showPix($('.body', dialog('')), +new FormData(free).get('amount') || 0)
    }
}
