// Convidados: lista com busca, ficha da família, edição, convite e lembretes.
import { $, AGE_GROUPS, W, bad, coupleName, dayMonth, dialog, esc, inviteLink, multiline, qrCanvas, sb, toast } from '../base.js'
import { ask, formWindow, icon, must, onSave, refresh, remember, wide } from './casca.js'
import {
  F, FILTERS, ORIGINS, RSVP, contactLine, count, daysUntil, findFamilies, isPending, log, notInvited, whatsappNumber,
} from './dados.js'
import { exportAll, importGuests } from './planilha.js'

const STATUS_ICON = { confirmed: 'check', pending: 'clock', declined: 'x' }
const STATUS_CLASS = { confirmed: '', pending: 'p', declined: 'd' }

let text = ''
let filter = 'todas'
let chosen = null

const byId = (id) => F.find((f) => f.id === id)

function personTag(g) {
  const name = g.rsvp_status === 'declined' ? `<s>${esc(g.name)}</s>` : esc(g.name)
  return `<span class="${STATUS_CLASS[g.rsvp_status]}">${icon(STATUS_ICON[g.rsvp_status])}${name}<span class="hidden">: ${RSVP[g.rsvp_status]}</span></span>`
}

const familyRow = (f) => `<button type="button" class="fam" data-id="${f.id}" aria-pressed="false">
  <span><b>${esc(f.name)}</b>${f.is_wedding_party ? ' <small>Padrinhos</small>' : ''}</span>
  <span><span class="gente">${f.guests.map(personTag).join('')}</span>
    ${f.rsvp_note ? `<small>“${esc(f.rsvp_note)}”</small>` : ''}<small>${contactLine(f)}</small></span>
</button>`

// ---------- Ficha da família ----------

function card(f) {
  const contacted = f.invite_sent_at || f.reminder_count
  const pending = isPending(f)
  const main = !pending
    ? `<button type="button" class="btn calmo" data-do="invite">${icon('whatsapp-logo')}Enviar o link de novo</button>`
    : notInvited(f)
      ? `<button type="button" class="btn" data-do="invite">${icon('whatsapp-logo')}Enviar convite pelo WhatsApp</button>`
      : `<button type="button" class="btn" data-do="remind">${icon('whatsapp-logo')}Lembrar pelo WhatsApp</button>`
  return `<button type="button" class="voltar">${icon('arrow-left')}Convidados</button>
    <h2>${esc(f.name)}</h2>
    <p class="quando">${[f.origin && esc(f.origin), f.is_wedding_party && 'Padrinhos'].filter(Boolean).join('. ')}</p>
    <ul>${f.guests
      .map((g) => {
        const age = g.age_group !== 'adult' ? ` <small>${AGE_GROUPS[g.age_group] || ''}</small>` : ''
        return `<li><span>${esc(g.name)}${age}</span><span class="${g.rsvp_status === 'pending' ? 'p' : ''}">${icon(STATUS_ICON[g.rsvp_status])}${RSVP[g.rsvp_status]}</span></li>`
      })
      .join('')}</ul>
    ${f.rsvp_note ? `<p class="recado">“${multiline(f.rsvp_note)}”</p>` : ''}
    <div class="convite"><div class="qr" role="img" aria-label="QR Code do convite"></div><div>
      <span class="quando">${contactLine(f)}</span>
      <button type="button" class="link" data-do="qr">Baixar QR Code</button>
      <button type="button" class="link" data-do="copy">Copiar link</button>
      ${contacted ? '' : '<button type="button" class="link" data-do="handed">Marcar como entregue</button>'}
      ${pending && !notInvited(f) ? '<button type="button" class="link" data-do="invite">Enviar o convite de novo</button>' : ''}
      <button type="button" class="link" data-do="edit">Editar família</button>
    </div></div>
    ${main}
    ${whatsappNumber(f.phone) ? '' : '<p class="quando">Sem número cadastrado. O WhatsApp vai pedir para escolher o contato.</p>'}`
}

const actions = {
  qr(f) {
    const a = document.createElement('a')
    a.href = qrCanvas(inviteLink(f), 24).toDataURL('image/png')
    a.download = `convite-${f.name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^\w]+/g, '-').toLowerCase()}.png`
    a.click()
  },
  async copy(f) {
    try {
      await navigator.clipboard.writeText(inviteLink(f))
      toast('Link copiado.')
    } catch {
      dialog(`<h2>Link do convite</h2><label>Selecione e copie<input value="${esc(inviteLink(f))}" readonly onfocus="this.select()"></label>`)
    }
  },
  async handed(f) {
    if (await markContact(f, 'handed')) refresh()
  },
  edit: (f) => editFamily(f),
  invite: async (f) => (await sendInvite(f)) && refresh(),
  remind: async (f) => (await sendReminder(f)) && refresh(),
}

function showCard(f) {
  const box = $('.ficha')
  if (!box) return
  chosen = f?.id || null
  box.hidden = !f
  box.innerHTML = f ? card(f) : ''
  for (const b of document.querySelectorAll('.fam')) b.setAttribute('aria-pressed', b.dataset.id === chosen)
  if (!f) return
  $('.qr', box).append(qrCanvas(inviteLink(f), 6))
  $('.voltar', box).onclick = () => history.back()
  box.onclick = (e) => {
    const b = e.target.closest('[data-do]')
    if (b) actions[b.dataset.do](f)
  }
}

// No celular a ficha ocupa a tela, e o botão voltar do aparelho a fecha.
function openCard(id) {
  const box = $('.ficha')
  const open = !!id && !wide.matches
  box.classList.toggle('aberta', open)
  document.documentElement.classList.toggle('parado', open)
  for (const e of [$('#topo'), $('.lado')]) e.inert = open
  if (open) {
    box.scrollTop = 0
    $('.voltar', box).focus()
  }
}

function list() {
  const shown = findFamilies(F, filter, text)
  $('#fams').innerHTML =
    shown.map(familyRow).join('') ||
    `<p class="nota">${!F.length ? 'Cadastrem a primeira família ou importem a planilha que vocês já têm.' : text ? 'Ninguém encontrado com esse nome.' : 'Nenhuma família neste filtro.'}</p>`
  showCard(shown.find((f) => f.id === chosen) || (wide.matches ? shown[0] : null))
}

// ---------- WhatsApp ----------

function openWhatsApp(f, message) {
  window.open(`https://wa.me/${whatsappNumber(f.phone)}?text=${encodeURIComponent(message)}`, '_blank')
}

const LOGS = {
  invite: (f) => `Convite enviado para ${f.name}.`,
  handed: (f) => `Convite entregue para ${f.name}.`,
  reminder: (f) => `Lembrete enviado para ${f.name}.`,
}

async function markContact(f, kind) {
  const now = new Date().toISOString()
  const change = kind === 'reminder' ? { reminded_at: now, reminder_count: (f.reminder_count || 0) + 1 } : { invite_sent_at: now }
  const r = await sb.from('families').update(change).eq('id', f.id)
  if (r.error) {
    bad(r.error)
    return false
  }
  Object.assign(f, change)
  await log('guest', LOGS[kind](f))
  return true
}

async function sendInvite(f) {
  if (f.invite_sent_at && !(await ask('Enviar o convite de novo?', 'Enviar de novo', `${contactLine(f)}.`))) return false
  const many = f.guests.length > 1
  openWhatsApp(
    f,
    `Olá, ${f.head_name}! Com muita alegria, convidamos ${many ? 'vocês' : 'você'} para o casamento de ${coupleName()}.\n\n${many ? 'Confirmem' : 'Confirme'} a presença pelo link do convite:\n${inviteLink(f)}`,
  )
  return markContact(f, 'invite')
}

// Aviso quando a família já foi lembrada há pouco tempo.
function recentReminder(f) {
  if (!f.reminded_at) return ''
  const days = -daysUntil(new Date(f.reminded_at).toLocaleDateString('sv-SE'))
  return days < 3 ? (days === 0 ? 'hoje' : days === 1 ? 'ontem' : `há ${days} dias`) : ''
}

async function sendReminder(f) {
  const recent = recentReminder(f)
  if (recent && !(await ask('Enviar outro lembrete?', 'Enviar lembrete', `${f.name} já recebeu um lembrete ${recent}.`))) return false
  const deadline = W.rsvp_deadline ? ` até ${dayMonth(W.rsvp_deadline)}` : ''
  openWhatsApp(
    f,
    `Olá, ${f.head_name}! Passando para lembrar de confirmar a presença no casamento de ${coupleName()}${deadline}. É rapidinho, pelo link do convite:\n${inviteLink(f)}\n\nObrigado!`,
  )
  return markContact(f, 'reminder')
}

// O WhatsApp abre um contato por vez, então cada família tem o próprio botão.
function oneByOne() {
  const families = findFamilies(F, filter, text)
  const inviting = filter === 'convite'
  const d = dialog(
    `<h2>${inviting ? 'Enviar convites' : 'Lembrar quem falta'}</h2>
    <p>Cada botão abre o WhatsApp com a mensagem pronta. O envio fica registrado aqui.</p>
    <ul class="lista">${families
      .map((f) => `<li><span>${esc(f.name)}<small>${contactLine(f)}</small></span><button type="button" class="link" data-send="${f.id}">${inviting ? 'Enviar' : 'Lembrar'}<span class="hidden"> ${esc(f.name)}</span></button></li>`)
      .join('')}</ul>`,
  )
  d.addEventListener('close', refresh)
  d.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-send]')
    if (!b || b.disabled) return
    const f = byId(b.dataset.send)
    if (!(await (inviting ? sendInvite(f) : sendReminder(f)))) return
    b.textContent = 'Enviado'
    b.disabled = true
    $('small', b.closest('li')).textContent = contactLine(f)
  })
}

// ---------- Edição ----------

function personRow(g = {}) {
  const ages = Object.entries(AGE_GROUPS)
    .map(([k, label]) => `<option value="${k}" ${g.age_group === k ? 'selected' : ''}>${label}</option>`)
    .join('')
  return `<div class="linha" data-id="${g.id || ''}">
    <input name="person" value="${esc(g.name)}" aria-label="Nome da pessoa" placeholder="Nome" required>
    <select name="age" aria-label="Faixa etária">${ages}</select>
    <button type="button" class="tira" aria-label="Remover ${esc(g.name || 'pessoa')}">${icon('trash')}</button>
  </div>`
}

function editFamily(f = { guests: [] }) {
  const d = formWindow(`<h2>${f.id ? 'Editar família' : 'Nova família'}</h2>
    <form class="campos" id="family">
      <label class="todo">Nome da família<input name="name" value="${esc(f.name)}" placeholder="Família Silva" required></label>
      <fieldset class="todo"><legend>Pessoas convidadas</legend>
        <div id="people">${(f.guests.length ? f.guests : [{}]).map(personRow).join('')}</div>
        <button type="button" class="link" id="addPerson">Adicionar pessoa</button>
      </fieldset>
      <label>Responsável<input name="head_name" value="${esc(f.head_name)}" placeholder="Se ficar vazio, a primeira pessoa"></label>
      <label>WhatsApp, com DDD<input name="phone" type="tel" value="${esc(f.phone)}" placeholder="27 99999-0000"></label>
      <label class="todo">Origem<input name="origin" value="${esc(f.origin)}" list="origins"></label>
      <datalist id="origins">${ORIGINS.map((o) => `<option value="${esc(o)}">`).join('')}</datalist>
      <label class="todo marca"><input type="checkbox" name="is_wedding_party" ${f.is_wedding_party ? 'checked' : ''}>São padrinhos ou madrinhas</label>
      <div class="acts todo"><button type="submit" class="btn">Salvar família</button>${f.id ? '<button type="button" class="link" id="remove">Excluir família</button>' : ''}</div>
    </form>`)
  const rows = $('#people', d)
  rows.onclick = (e) => {
    if (!e.target.closest('.tira')) return
    if (rows.children.length === 1) return toast('A família precisa de pelo menos uma pessoa.')
    e.target.closest('.linha').remove()
  }
  $('#addPerson', d).onclick = () => {
    rows.insertAdjacentHTML('beforeend', personRow())
    $('input', rows.lastElementChild).focus()
  }
  if (f.id) $('#remove', d).onclick = () => removeFamily(f)

  let id = f.id
  onSave($('#family', d), async (form) => {
    const guests = [...rows.children].map((row, position) => ({
      id: row.dataset.id || null,
      name: $('[name=person]', row).value.trim(),
      age_group: $('[name=age]', row).value,
      position,
    }))
    const data = {
      name: form.get('name').trim(),
      head_name: form.get('head_name').trim() || guests[0].name,
      phone: whatsappNumber(form.get('phone')),
      origin: form.get('origin').trim(),
      is_wedding_party: form.has('is_wedding_party'),
      people_count: guests.length,
      wedding_id: W.id,
    }
    // Se a gravação das pessoas falhar, tentar de novo não cria a família duas vezes.
    id = must(await sb.from('families').upsert(id ? { ...data, id } : data).select().single()).id

    // A resposta (rsvp_status) não é enviada, então quem já respondeu mantém a resposta.
    const kept = guests.filter((g) => g.id)
    const removed = f.guests.filter((g) => !kept.some((k) => k.id === g.id)).map((g) => g.id)
    const added = guests.filter((g) => !g.id).map(({ id: _, ...g }) => ({ ...g, family_id: id }))
    const steps = []
    if (removed.length) steps.push(sb.from('guests').delete().in('id', removed))
    if (kept.length) steps.push(sb.from('guests').upsert(kept.map((g) => ({ ...g, family_id: id }))))
    if (added.length) steps.push(sb.from('guests').insert(added))
    ;(await Promise.all(steps)).forEach(must)

    await log('guest', `${data.name}: convite ${f.id ? 'atualizado' : 'cadastrado'}.`)
    d.close()
    toast('Família salva.')
    chosen = id
    refresh()
  })
}

async function removeFamily(f) {
  const detail = `Saem ${count(f.guests.length, 'pessoa', 'pessoas')}, as respostas e os presentes que a família escolheu. O link do convite para de funcionar.`
  if (!(await ask(`Excluir ${f.name}?`, 'Excluir família', detail))) return
  const r = await sb.from('families').delete().eq('id', f.id)
  if (r.error) return bad(r.error)
  await log('guest', `${f.name}: convite excluído.`)
  for (const d of document.querySelectorAll('dialog')) d.remove()
  toast('Família excluída.')
  chosen = null
  if (history.state?.familia) remember({ familia: undefined })
  refresh()
}

// ---------- Tela ----------

function filters() {
  return Object.entries(FILTERS)
    .map(([key, [label, test]]) => [key, label, F.filter(test).length])
    .filter(([key, , n]) => n || key === 'todas' || key === filter)
    .map(([key, label, n]) => `<button type="button" data-f="${key}" aria-pressed="${filter === key}">${label} (${n})</button>`)
    .join('')
}

function bulkButton() {
  const n = filter === 'falta' || filter === 'convite' ? findFamilies(F, filter).length : 0
  return n > 1 ? `<button type="button" class="link" id="bulk">${filter === 'convite' ? 'Enviar' : 'Lembrar'} uma por uma</button>` : ''
}

export const convidados = {
  title: 'Convidados',
  icon: 'users',
  html(state) {
    filter = FILTERS[state.filtro] ? state.filtro : 'todas'
    return `<main>
      <div class="cab"><h1>Convidados</h1>
        <button type="button" class="link" id="importar">Importar planilha</button>
        <button type="button" class="link" id="exportar">Exportar Excel</button>
        <button type="button" class="btn" id="nova">${icon('plus')}Nova família</button></div>
      <div class="filtros"><div class="escolhas" role="group" aria-label="Filtrar famílias">${filters()}</div><span id="bulkPlace">${bulkButton()}</span>
        <div class="busca">${icon('magnifying-glass')}<input type="search" value="${esc(text)}" aria-label="Buscar família ou pessoa" placeholder="Buscar família ou pessoa"></div></div>
      <div class="mesa"><div class="lado" id="fams"></div><aside class="ficha" aria-label="Ficha da família"></aside></div>
    </main>`
  },
  bind(el, state) {
    const bulk = () => $('#bulk', el) && ($('#bulk', el).onclick = oneByOne)
    list()
    bulk()
    this.sync(state)
    $('#nova', el).onclick = () => editFamily()
    $('#importar', el).onclick = importGuests
    $('#exportar', el).onclick = () => exportAll().catch(bad)
    $('.busca input', el).oninput = (e) => {
      text = e.target.value
      list()
    }
    $('.escolhas', el).onclick = (e) => {
      const b = e.target.closest('[data-f]')
      if (!b) return
      filter = b.dataset.f
      remember({ filtro: filter })
      $('.escolhas', el).innerHTML = filters()
      $(`[data-f=${filter}]`, el).focus()
      $('#bulkPlace', el).innerHTML = bulkButton()
      bulk()
      list()
    }
    $('#fams', el).onclick = (e) => {
      const b = e.target.closest('.fam')
      if (!b) return
      showCard(byId(b.dataset.id))
      if (wide.matches) return
      remember({ familia: chosen }, { push: true })
      openCard(chosen)
    }
  },
  sync(state) {
    // Depois de um envio, a família aberta pode ter saído do filtro da lista.
    const f = byId(state.familia)
    if (f) showCard(f)
    openCard(f?.id)
  },
}
