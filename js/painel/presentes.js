// Presentes: a lista, quem escolheu cada um e a edição.
import {
  $, G, GIFT_BUCKET, W, bad, cash, esc, giftImageUrl, pixReady, quotaMode, safeUrl, sb, storeName, toast,
} from '../base.js'
import { ask, formWindow, icon, must, onSave, refresh } from './casca.js'
import { R, count, log } from './dados.js'

const quotas = (n) => count(n, 'cota', 'cotas')
const familyOf = (r) => r.families?.name || 'Convidado'
const chosenOf = (g) => R.filter((r) => r.gift_id === g.id)

// ---------- Lista ----------

function picture(g) {
  const src = g.image_path ? giftImageUrl(g.image_path) : g.kind === 'quota' ? 'fotos/lago-800.webp' : ''
  if (!src) return '<div class="foto vazia">Sem foto</div>'
  const img = `<img alt="" loading="lazy" src="${esc(src)}">`
  if (g.kind !== 'quota') return `<div class="foto">${img}</div>`
  const label = `role="img" aria-label="${g.taken || 0} de ${g.quota_total} cotas em cores"`
  if (quotaMode(g.quota_total) === 'strips')
    return `<div class="foto faixas" style="--n: ${g.quota_total}" ${label}>${Array.from({ length: g.quota_total }, (_, i) => `<i style="--i: ${i}" class="${i < g.taken ? 'ok' : ''}">${img}</i>`).join('')}</div>`
  return `<div class="foto parte" style="--parte: ${(g.taken || 0) / g.quota_total}" ${label}>${img}${img}</div>`
}

function who(g) {
  const list = chosenOf(g)
  const total = list.reduce((n, r) => n + r.quantity, 0)
  if (!list.length) return '<p class="quem nota">Ninguém escolheu ainda.</p>'
  const row = (r) => {
    const how = g.kind === 'quota' ? `${familyOf(r)}, ${quotas(r.quantity)}` : r.method === 'pix' ? `${familyOf(r)}, por Pix` : `${familyOf(r)}, pela loja`
    return `<li>${icon(r.method === 'pix' ? 'qr-code' : 'storefront')}<span>${esc(how)}${r.message ? `<small>“${esc(r.message)}”</small>` : ''}</span>
      <button type="button" class="link" data-free="${r.id}">Liberar<span class="hidden"> a escolha de ${esc(familyOf(r))}</span></button></li>`
  }
  return `<div class="quem">${g.kind === 'quota' ? `<p>${quotas(total)} por Pix, ${cash(total * g.price)}</p>` : ''}<ul>${list.map(row).join('')}</ul></div>`
}

function giftCard(g) {
  const price = g.kind === 'quota' ? `${quotas(g.quota_total)} de ${cash(g.price)}` : cash(g.price)
  const links = (g.links || []).map(safeUrl).filter(Boolean)
  return `<article>
    ${picture(g)}
    <h2>${esc(g.name)}</h2>
    <p class="valor">${price}</p>
    ${g.description ? `<p class="nota">${esc(g.description)}</p>` : ''}
    ${links.length ? `<p class="lojas">${links.map((u) => `<a href="${esc(u)}" target="_blank" rel="noopener">${esc(storeName(u))}</a>`).join('')}</p>` : ''}
    ${who(g)}
    <button type="button" class="link" data-edit="${g.id}">Editar<span class="hidden"> ${esc(g.name)}</span></button>
  </article>`
}

function summary() {
  if (!G.length) return 'Cada presente pode ter links de lojas, ser dado por Pix ou ser dividido em cotas.'
  const taken = G.filter((g) => g.kind !== 'quota' && chosenOf(g).length).length
  const single = G.filter((g) => g.kind !== 'quota').length
  const pix = R.filter((r) => r.method === 'pix').reduce((n, r) => n + r.quantity * +(G.find((g) => g.id === r.gift_id)?.price || 0), 0)
  return [
    single && `${taken} de ${count(single, 'presente escolhido', 'presentes escolhidos')}.`,
    pix && `${cash(pix)} por Pix, para vocês conferirem no banco.`,
  ]
    .filter(Boolean)
    .join(' ')
}

async function release(id) {
  const r = R.find((x) => x.id === id)
  if (!(await ask(`Liberar a escolha de ${familyOf(r)}?`, 'Liberar', 'O presente volta a ficar disponível para os outros convidados.'))) return
  const done = await sb.from('gift_reservations').delete().eq('id', r.id)
  if (done.error) return bad(done.error)
  await log('gift', `A escolha de ${familyOf(r)} foi liberada.`)
  toast('Presente liberado.')
  refresh()
}

// ---------- Edição ----------

// Reduz a foto para no máximo `max` px e JPEG, para carregar rápido no celular.
async function shrinkImage(file, max = 1200) {
  const bitmap = await createImageBitmap(file).catch(() => {
    throw new Error('Este arquivo não abriu como imagem. Usem JPG ou PNG.')
  })
  const scale = Math.min(1, max / Math.max(bitmap.width, bitmap.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(bitmap.width * scale)
  canvas.height = Math.round(bitmap.height * scale)
  const ctx = canvas.getContext('2d')
  ctx.fillStyle = '#fff'
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
  return new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.85))
}

async function removeImage(path) {
  if (!path) return
  const r = await sb.storage.from(GIFT_BUCKET).remove([path])
  if (r.error) console.warn('Imagem antiga não removida:', r.error.message)
}

const linkRow = (url = '') => `<div class="linha">
  <input type="url" name="link" value="${esc(url)}" aria-label="Endereço do presente na loja" placeholder="https://..." required>
  <span class="loja">${url ? esc(storeName(url)) : ''}</span>
  <button type="button" class="tira" aria-label="Remover link">${icon('trash')}</button>
</div>`

function editGift(g = {}) {
  const current = giftImageUrl(g.image_path)
  const quota = g.kind === 'quota'
  // Depois que alguém escolheu, o tipo não muda mais: as contas da escolha deixariam de valer.
  const d = formWindow(`<h2>${g.id ? 'Editar presente' : 'Novo presente'}</h2>
    <form class="campos" id="gift">
      <label class="todo">Nome<input name="name" value="${esc(g.name)}" required></label>
      ${
        g.taken
          ? `<input type="hidden" name="kind" value="${g.kind}">`
          : `<label class="todo">Tipo<select name="kind">
        <option value="item">Presente único, da loja ou por Pix</option>
        <option value="quota" ${quota ? 'selected' : ''}>Dividido em cotas, só por Pix</option></select></label>`
      }
      <label><span id="priceLabel"></span><input name="price" type="number" inputmode="decimal" step="0.01" min="0" value="${g.price || ''}" required></label>
      <label id="quotaField">Quantidade de cotas<input name="quota_total" type="number" inputmode="numeric" step="1" min="${Math.max(g.taken || 0, 1)}" value="${quota ? g.quota_total : 10}"></label>
      <p class="alerta todo" id="pixWarn">Falta cadastrar a chave Pix em O site. Sem ela, ninguém consegue dar as cotas.</p>
      <label class="todo">Descrição<textarea name="description">${esc(g.description)}</textarea></label>
      <fieldset class="todo"><legend>Foto</legend>
        <div class="imagem"><img id="picture" alt="Foto do presente" ${current ? `src="${esc(current)}"` : 'hidden'}>
          <div class="acts"><label class="btn calmo">Escolher foto<input type="file" id="file" accept="image/*" class="hidden"></label>
            <button type="button" class="link" id="noPicture" ${current ? '' : 'hidden'}>Remover foto</button></div></div>
      </fieldset>
      <fieldset class="todo" id="stores"><legend>Links das lojas</legend>
        <div id="links">${(g.links || []).map(linkRow).join('')}</div>
        <button type="button" class="link" id="addLink">Adicionar link</button>
      </fieldset>
      <div class="acts todo"><button type="submit" class="btn">Salvar presente</button>${g.id ? '<button type="button" class="link" id="remove">Excluir presente</button>' : ''}</div>
    </form>`)
  const form = $('#gift', d)
  const setKind = () => {
    const isQuota = form.kind.value === 'quota'
    $('#priceLabel', d).textContent = isQuota ? 'Valor de cada cota' : 'Valor'
    $('#quotaField', d).hidden = !isQuota
    $('#pixWarn', d).hidden = !isQuota || pixReady()
    $('#stores', d).hidden = $('#stores', d).disabled = isQuota
  }
  form.kind.onchange = setKind
  setKind()

  let file = null
  let drop = false
  const picture = $('#picture', d)
  const show = (src) => {
    picture.hidden = $('#noPicture', d).hidden = !src
    if (src) picture.src = src
    else picture.removeAttribute('src')
  }
  $('#file', d).onchange = (e) => {
    if (!e.target.files[0]) return
    file = e.target.files[0]
    drop = false
    show(URL.createObjectURL(file))
  }
  $('#noPicture', d).onclick = () => {
    file = null
    drop = true
    $('#file', d).value = ''
    show('')
  }

  const links = $('#links', d)
  $('#addLink', d).onclick = () => {
    links.insertAdjacentHTML('beforeend', linkRow())
    $('input', links.lastElementChild).focus()
  }
  links.onclick = (e) => e.target.closest('.tira')?.closest('.linha').remove()
  links.oninput = (e) => {
    $('.loja', e.target.closest('.linha')).textContent = safeUrl(e.target.value) ? storeName(e.target.value) : ''
  }
  if (g.id) $('#remove', d).onclick = () => removeGift(g)

  onSave(form, async (data) => {
    let image_path = drop ? '' : g.image_path || ''
    if (file) {
      const path = `${W.id}/${crypto.randomUUID()}.jpg`
      must(await sb.storage.from(GIFT_BUCKET).upload(path, await shrinkImage(file), { contentType: 'image/jpeg' }))
      image_path = path
    }
    const kind = data.get('kind')
    const row = {
      name: data.get('name').trim(),
      price: +data.get('price'),
      description: data.get('description').trim(),
      // Ao virar cotas, os links ficam guardados para o caso de voltarem atrás.
      links: kind === 'quota' ? g.links || [] : data.getAll('link').map((u) => u.trim()).filter(Boolean),
      kind,
      quota_total: kind === 'quota' ? Math.max(Math.floor(+data.get('quota_total')) || 1, 1) : 1,
      image_path,
      wedding_id: W.id,
    }
    must(await sb.from('gifts').upsert(g.id ? { ...row, id: g.id } : row))
    if (g.image_path && g.image_path !== image_path) await removeImage(g.image_path)
    await log('gift', `${row.name}: presente ${g.id ? 'atualizado' : 'incluído na lista'}.`)
    d.close()
    toast('Presente salvo.')
    refresh()
  })
}

async function removeGift(g) {
  const list = chosenOf(g)
  const detail = list.length ? `Já foi escolhido por ${list.map(familyOf).join(', ')}. A escolha também será apagada.` : ''
  if (!(await ask(`Excluir ${g.name}?`, 'Excluir presente', detail))) return
  const r = await sb.from('gifts').delete().eq('id', g.id)
  if (r.error) return bad(r.error)
  await removeImage(g.image_path)
  await log('gift', `${g.name}: presente excluído da lista.`)
  for (const d of document.querySelectorAll('dialog')) d.remove()
  toast('Presente excluído.')
  refresh()
}

// ---------- Tela ----------

export const presentes = {
  title: 'Presentes',
  icon: 'gift',
  html: () => `<main>
    <div class="cab"><h1>Presentes</h1><button type="button" class="btn" id="novo">${icon('plus')}Novo presente</button></div>
    <p class="nota">${summary()}</p>
    ${pixReady() ? '' : '<p class="alerta">Falta cadastrar a chave Pix em <button type="button" class="link" data-ir="site" data-filtro="pix">O site</button>. Sem ela, os convidados só veem os links das lojas.</p>'}
    <div class="presentes">${G.map(giftCard).join('')}</div>
  </main>`,
  bind(el) {
    $('#novo', el).onclick = () => editGift()
    $('.presentes', el).onclick = (e) => {
      const edit = e.target.closest('[data-edit]')
      const free = e.target.closest('[data-free]')
      if (edit) editGift(G.find((g) => g.id === edit.dataset.edit))
      if (free) release(free.dataset.free)
    }
  },
}
