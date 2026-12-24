// Página do convidado: início do site, seções e confirmação de presença.
import {
  $, AGE_GROUPS, DAY_PHOTOS, U, W, calendarEvent, cityOf, countdownText, coupleName, dayMonth, destination, dialog, downloadIcs, envelopeNames,
  esc, firstName, friendly, fullDate, googleCalendarUrl, hourText, invite, isHex, listNames, loadInvite, minutesOf, multiline, on,
  place, rsvpClosed, savedToken, sb, set, shortFullDate, toast, tokenFromLink, useStyle,
} from './base.js'
import { mountScene, sceneHtml } from './cena.js'
import { showEnvelope } from './envelope.js'
import { renderGifts } from './presentes.js'

const SLOW = 10000
let scene = null

const photo = (name, sizes) => {
  const [alt, position] = DAY_PHOTOS[name]
  return `<img loading="lazy" alt="${alt}" src="fotos/${name}-1280.webp" srcset="fotos/${name}-800.webp 800w, fotos/${name}-1280.webp 1280w" sizes="${sizes}" style="object-position: ${position}">`
}

// "vocês" para famílias e "você" para quem foi convidado sozinho.
const many = () => !invite || invite.guests.length > 1
const you = (plural, single) => (many() ? plural : single)

// ---------- Início ----------

export async function boot() {
  if (!on) return (await import('./noivos.js')).connect()
  const link = tokenFromLink()
  const { data } = await sb.auth.getSession()
  set({ U: data.session?.user || null })
  if (U && !link) {
    const r = await sb.from('weddings').select('*').order('created_at').limit(1).maybeSingle()
    set({ W: r.data })
    if (W && W.owner_id === U.id) return openPanel({ replace: true })
  }
  return openSite(link || savedToken(), !!link)
}

export const guestPage = () => openSite(invite?.token)

export async function openPanel(options) {
  const panel = await import('./noivos.js')
  scene?.stop()
  scene = null
  scrollTo(0, 0)
  return panel.owner(options)
}

const envelopeKey = (token) => 'casamento:envelope:' + token
function envelopeSeen(token) {
  try {
    return !!localStorage.getItem(envelopeKey(token))
  } catch {
    return false
  }
}
function rememberEnvelope(token) {
  try {
    localStorage.setItem(envelopeKey(token), '1')
  } catch {}
}

async function loadSite(token) {
  const slow = new Promise((_, reject) => setTimeout(() => reject(new Error('O banco demorou para responder.')), SLOW))
  const [w, g, found] = await Promise.race([
    Promise.all([
      sb.from('weddings').select('*').order('created_at').limit(1).maybeSingle(),
      sb.from('gifts').select('*').order('created_at'),
      loadInvite(token),
    ]),
    slow,
  ])
  if (w.error || g.error) throw w.error || g.error
  set({ W: w.data, G: w.data ? g.data.filter((x) => x.wedding_id === w.data.id) : [], invite: found })
}

async function openSite(token, fromLink = false) {
  useStyle('convidado')
  scene?.stop()
  document.body.classList.remove('locked')
  $('#app').innerHTML = sceneHtml + '<main id="main" tabindex="-1"></main>'
  scene = mountScene(null)

  // O envelope fechado aparece já; o nome é escrito quando o banco responde.
  const envelope = token && !envelopeSeen(token) ? showEnvelope(arrive) : null
  try {
    await loadSite(token)
  } catch (e) {
    console.warn(e)
    return failed()
  }
  if (!W) return (await import('./noivos.js')).setup()

  document.title = coupleName()
  $('#main').innerHTML = page()
  scene.stop()
  scene = mountScene(minutesOf(W.event_time))
  bind()
  scene.paint()
  if (fromLink && !invite) toast('Convite não encontrado. Confira o link que você recebeu.')
  if (!envelope) return arrive(false)
  if (!invite) return envelope.dismiss()
  $('#main').inert = true
  envelope.address(addressed())
}

// Chegada à página, com ou sem envelope antes.
function arrive(animated) {
  const main = $('#main')
  if (!main.innerHTML || !scene) return
  if (invite) rememberEnvelope(invite.token)
  main.inert = false
  scene.showClock(true)
  scene.paint()
  scene.loadRest()
  if (!animated) return
  main.focus({ preventScroll: true })
  for (const el of [$('.hero .a'), $('#shade')]) el.animate({ opacity: [0, 1] }, { duration: 700 })
}

function failed() {
  $('#open')?.remove()
  document.body.classList.remove('locked')
  $('#main').innerHTML = `<section class="failed" role="alert">
    <h1>O site não abriu.</h1>
    <p>Pode ser a internet. Confira a conexão e tente de novo.</p>
    <button class="btn" id="again">Tentar de novo</button>
  </section>`
  $('#again').onclick = () => location.reload()
}

function addressed() {
  const { family, guests } = invite
  const names = envelopeNames(guests.map((g) => g.name))
  return {
    family: family.name,
    // Convite para uma pessoa só: o nome já está na linha de cima.
    names: names === family.name ? '' : names,
    couple: coupleName(),
    date: W.event_date ? shortFullDate(W.event_date) : '',
    label: `Abrir o convite: ${family.name}`,
    hint: you('Toquem no envelope para abrir', 'Toque no envelope para abrir'),
    scene,
  }
}

function openAgain() {
  document.documentElement.style.scrollBehavior = 'auto'
  scrollTo(0, 0)
  document.documentElement.style.scrollBehavior = ''
  scene.showClock(false)
  $('#main').inert = true
  scene.paint()
  showEnvelope(arrive).address(addressed()).then(() => $('#env')?.focus())
}

// ---------- Seções ----------

// "sábado, 12 de outubro de 2030, às 16h, no Rancho Mineiro, em Domingos Martins"
function whenWhere(date) {
  const city = cityOf(W.address)
  return [date, W.event_time && `às ${hourText(W.event_time)}`, place(W.location), city && `em ${city}`].filter(Boolean).join(', ')
}

function page() {
  const names = coupleName()
  // O tamanho dos nomes acompanha o número de letras, para caber sempre em uma linha (ou duas, no celular).
  const line = Math.max(W.bride.length, W.groom.length + 2)
  return `<section class="hero"><div>
      <div class="a">
        <h1 style="--all: ${names.length}; --line: ${line}"><span>${esc(W.bride)}</span> <span>e ${esc(W.groom)}</span></h1>
        <div>${greeting()}</div>
      </div>
      <div class="b">
        <h2>${esc([W.event_time && `Às ${hourText(W.event_time)}`, place(W.location)].filter(Boolean).join(', ') || 'Nosso casamento')}.</h2>
        <p>${W.event_time && minutesOf(W.event_time) < 17 * 60 ? 'A cerimônia começa com a luz do dia. ' : ''}${you('Levem', 'Leve')} um casaco: à noite a serra esfria.</p>
      </div>
    </div></section>
    <section class="solid" id="dia">${daySection()}</section>
    ${invite?.family.is_wedding_party ? partySection(invite.party || {}) : ''}
    ${infoSection()}
    <section class="solid" id="presenca">
      <img class="bg" alt="Casa do rancho iluminada à noite, entre palmeiras" loading="lazy" src="fotos/noite-1280.webp" srcset="fotos/noite-900.webp 900w, fotos/noite-1280.webp 1280w" sizes="100vw">
      <div class="answer">${rsvpSection()}</div>
    </section>
    <section class="solid" id="presentes"></section>
    <section class="end" id="fim"><div>
      <h2>${W.event_date ? `Até ${dayMonth(W.event_date)}.` : 'Até breve.'}</h2>
      <p>${countdownText()}</p>
      <nav>${invite ? '<button class="link" id="reopen">Abrir o envelope de novo</button>' : ''}<button class="link" id="admin">Área dos noivos</button></nav>
      <small>Portal de Domingos Martins: foto do Emanuel. Rancho Mineiro: fotos do rancho e do casamentos.com.br, usadas com autorização. Céu na Pedra Azul: <a href="https://commons.wikimedia.org/wiki/File:Pedra_Azul_Milky_Way.jpg" target="_blank" rel="noopener">EduardoMSNeves</a>, recortada, com licença <a href="https://creativecommons.org/licenses/by-sa/4.0/deed.pt-br" target="_blank" rel="noopener">CC BY-SA 4.0</a>. Envelope: Diana Light, no Unsplash.</small>
    </div></section>`
}

function greeting() {
  if (!invite)
    return `<p>${W.event_date ? `Vamos nos casar em ${esc(whenWhere(shortFullDate(W.event_date)))}.` : 'Vamos nos casar. A data ainda vai ser definida.'}</p>
      <p>Para confirmar presença, use o link que mandamos para a sua família.</p>
      <div class="acts"><a class="btn" href="#presentes">Ver presentes</a></div>`
  const when = W.event_date ? `: ${whenWhere(fullDate(W.event_date))}` : ''
  const text = many()
    ? `${invite.family.name}, vocês estão convidados para o nosso casamento${when}.`
    : `${firstName(invite.guests[0]?.name || invite.family.name)}, queremos você no nosso casamento${when}.`
  const answered = invite.guests.some((g) => g.rsvp_status !== 'pending')
  const label = answered || rsvpClosed(invite.rsvp_deadline) ? 'Ver a resposta' : 'Confirmar presença'
  return `<p>${esc(text)}</p>
    <div class="acts"><a class="btn" href="#presenca" id="toRsvp">${label}</a><a href="#presentes">Ver presentes</a></div>`
}

function daySection() {
  const items = (W.schedule || []).filter((x) => x.title || x.time)
  if (!items.length) return ''
  return `<h2>O dia</h2>
    <ul class="hours">${items
      .map(
        (x) => `<li><b>${esc(x.time)}</b><div><h3>${esc(x.title)}</h3>${x.text ? `<p>${multiline(x.text)}</p>` : ''}</div>${
          Object.hasOwn(DAY_PHOTOS, x.photo) ? photo(x.photo, '(max-width: 760px) 100vw, 42vw') : ''
        }</li>`,
      )
      .join('')}</ul>`
}

function partySection(p) {
  const items = [
    ['Traje', p.dress_code],
    ['Chegada', p.arrival],
    ['Ensaio', p.rehearsal],
  ].filter(([, text]) => text)
  return `<section class="solid" id="padrinhos">
    <h2>Padrinhos e madrinhas</h2>
    ${p.message ? `<p class="lead">${multiline(p.message)}</p>` : ''}
    ${!p.message && !items.length ? '<p class="lead">Em breve contamos aqui o traje, a chegada e o ensaio.</p>' : ''}
    ${items.length ? `<div class="know">${items.map(([title, text]) => `<div><h3>${title}</h3><p>${multiline(text)}</p></div>`).join('')}</div>` : ''}
  </section>`
}

const out = (href, label) => `<a href="${esc(href)}" target="_blank" rel="noopener">${label}</a>`

function infoSection() {
  const parts = [arrival(), saveDate() || dress() ? `<div class="pair">${dress()}${saveDate()}</div>` : '', questions()].filter(Boolean)
  return parts.length ? `<section class="solid" id="info">${parts.join('')}</section>` : ''
}

function arrival() {
  const dest = destination()
  if (!dest) return ''
  const q = encodeURIComponent(dest)
  return `<div class="way">
    <div class="view" id="map">${photo('gramado', '(max-width: 760px) 100vw, 55vw')}</div>
    <div>
      <h2>Como chegar</h2>
      <p>${esc(W.address || W.location)}</p>
      ${W.arrival_notes ? `<p>${multiline(W.arrival_notes)}</p>` : ''}
      <p class="links">
        ${out(`https://www.google.com/maps/dir/?api=1&destination=${q}`, 'Google Maps')}
        ${out(`https://waze.com/ul?q=${q}&navigate=yes`, 'Waze')}
        ${out(`https://m.uber.com/ul/?action=setPickup&pickup=my_location&dropoff[formatted_address]=${q}`, 'Uber')}
        <button class="link" id="showMap" data-q="${q}">Ver o mapa aqui</button>
      </p>
    </div>
  </div>`
}

function saveDate() {
  const ev = calendarEvent()
  if (!ev) return ''
  return `<div><h3>Salvar na agenda</h3><p class="links">${out(googleCalendarUrl(ev), 'Google Agenda')}<button class="link" id="ics">iPhone ou Outlook</button></p></div>`
}

function dress() {
  const good = (W.dress_palette || []).filter(isHex)
  const avoid = (W.dress_avoid || []).filter(isHex)
  if (!W.dress_code && !good.length && !avoid.length && !W.dress_tips) return ''
  const row = (title, colors) =>
    colors.length
      ? `<div class="colors"><p>${title}</p><ul>${colors.map((c) => `<li style="background: ${c}"><span class="hidden">${c}</span></li>`).join('')}</ul></div>`
      : ''
  return `<div><h3>O que vestir</h3>
    ${W.dress_code ? `<p>${multiline(W.dress_code)}</p>` : ''}
    ${row('Cores sugeridas', good)}${row('Cores a evitar', avoid)}
    ${W.dress_tips ? `<p>${multiline(W.dress_tips)}</p>` : ''}
  </div>`
}

function questions() {
  // Perguntas ainda sem resposta (como as sugeridas no painel) ficam fora da página.
  const faq = (W.faq || []).filter((f) => f.q && f.a)
  if (!faq.length) return ''
  return `<div class="questions"><h2>Dúvidas</h2><div class="know">${faq
    .map((f) => `<div><h3>${esc(f.q)}</h3><p>${multiline(f.a)}</p></div>`)
    .join('')}</div></div>`
}

// ---------- Quem vem? ----------

function rsvpSection() {
  if (!invite)
    return `<h2>Quem vem?</h2><p>A confirmação é feita pelo link que mandamos para cada família no WhatsApp. Se você não encontrar o seu, fale com a gente.</p>`
  const closed = rsvpClosed(invite.rsvp_deadline)
  const off = closed ? 'disabled' : ''
  const answered = invite.guests.every((g) => g.rsvp_status !== 'pending')
  const people = invite.guests
    .map((g) => {
      const option = (value, label) =>
        `<input type="radio" name="g-${g.id}" id="${value}-${g.id}" value="${value}" ${g.rsvp_status === value ? 'checked' : ''} ${off}><label for="${value}-${g.id}">${label}</label>`
      return `<fieldset data-guest="${g.id}"><legend>${esc(g.name)}${g.age_group !== 'adult' ? ` <small>${AGE_GROUPS[g.age_group]}</small>` : ''}</legend>
        <div class="opt">${option('confirmed', 'Vou')}${option('declined', 'Não vou')}</div></fieldset>`
    })
    .join('')
  const limit = invite.rsvp_deadline ? ` até ${shortFullDate(invite.rsvp_deadline)}` : ''
  const intro = closed
    ? 'O prazo para confirmar presença terminou. Se precisar mudar algo, fale com a gente.'
    : `${you('Respondam', 'Responda')}${limit}. A cada pessoa confirmada, o rancho fica mais iluminado.`
  return `<h2>Quem vem?</h2>
    <p>${intro}</p>
    <form id="rsvp" novalidate>
      ${people}
      <label class="field">Restrição alimentar, acessibilidade ou recado (opcional)<textarea name="note" maxlength="1000" rows="3" ${off}>${esc(invite.family.rsvp_note)}</textarea></label>
      ${closed ? '' : `<button class="btn" id="send">${answered ? 'Alterar resposta' : 'Enviar resposta'}</button>`}
      <p id="msg" role="status">${answered ? esc(thanks()) : ''}</p>
    </form>`
}

function thanks() {
  const yes = invite.guests.filter((g) => g.rsvp_status === 'confirmed').map((g) => g.name)
  if (!yes.length) return `Resposta enviada. Vamos sentir falta ${you('de vocês', 'de você')}.`
  const day = W.event_date ? ` em ${dayMonth(W.event_date)}` : ''
  return `Resposta enviada. ${listNames(yes)}, esperamos ${yes.length > 1 ? 'vocês' : 'você'}${day}.`
}

function bindRsvp() {
  const section = $('#presenca')
  const form = $('#rsvp')
  const light = () => {
    const yes = form ? form.querySelectorAll('input[value=confirmed]:checked').length / invite.guests.length : 0.6
    section.style.setProperty('--lit', yes)
  }
  light()
  if (!form) return
  form.onchange = (e) => {
    light()
    if (e.target.type === 'radio') $('#msg').textContent = ''
  }
  form.onsubmit = async (e) => {
    e.preventDefault()
    const data = new FormData(form)
    const answers = invite.guests.map((g) => ({ id: g.id, name: g.name, status: data.get('g-' + g.id) }))
    const missing = answers.filter((a) => !a.status)
    if (missing.length) {
      $('#msg').textContent = `Falta responder por ${listNames(missing.map((a) => a.name))}.`
      return form.querySelector(`[data-guest="${missing[0].id}"] input`).focus()
    }
    const button = $('#send')
    button.disabled = true
    button.textContent = 'Enviando...'
    try {
      const r = await sb.rpc('guest_rsvp', {
        p_token: invite.token,
        p_answers: answers.map(({ id, status }) => ({ id, status })),
        p_note: data.get('note') || '',
      })
      if (r.error) throw r.error
      const status = Object.fromEntries(answers.map((a) => [a.id, a.status]))
      set({
        invite: {
          ...invite,
          family: { ...invite.family, rsvp_note: data.get('note') || '' },
          guests: invite.guests.map((g) => ({ ...g, rsvp_status: status[g.id] })),
        },
      })
      button.textContent = 'Alterar resposta'
      $('#toRsvp').textContent = 'Ver a resposta'
      $('#msg').textContent = thanks()
    } catch (err) {
      console.warn(err)
      button.textContent = 'Enviar resposta'
      $('#msg').textContent = friendly(err)
    }
    button.disabled = false
  }
}

function bind() {
  // As âncoras não mexem no endereço, para o código do convite continuar nele.
  $('#main').onclick = (e) => {
    const link = e.target.closest('a[href^="#"]')
    if (!link) return
    e.preventDefault()
    $(link.getAttribute('href')).scrollIntoView()
  }
  bindRsvp()
  renderGifts($('#presentes'))
  const ics = $('#ics')
  if (ics) ics.onclick = () => downloadIcs(calendarEvent())
  const map = $('#showMap')
  if (map)
    map.onclick = () => {
      $('#map').innerHTML = `<iframe title="Mapa do local" referrerpolicy="no-referrer-when-downgrade" src="https://maps.google.com/maps?q=${map.dataset.q}&output=embed"></iframe>`
      map.remove()
    }
  if (invite) $('#reopen').onclick = openAgain
  $('#admin').onclick = () => (U && W.owner_id === U.id ? openPanel() : login())
}

// ---------- Entrada dos noivos ----------

export function login() {
  const d = dialog(
    `<h2>Área dos noivos</h2>
    <p>Só a gente entra aqui.</p>
    <form id="login">
      <label class="field">E-mail<input name="email" type="email" autocomplete="username" required></label>
      <label class="field">Senha<input name="password" type="password" autocomplete="current-password" required></label>
      <p class="error" role="alert"></p>
      <button class="btn">Entrar</button>
    </form>`,
    { name: 'entry', close: 'Voltar ao site' },
  )
  const form = $('form', d)
  form.onsubmit = async (e) => {
    e.preventDefault()
    const button = $('.btn', form)
    button.disabled = true
    const r = await sb.auth.signInWithPassword(Object.fromEntries(new FormData(form)))
    button.disabled = false
    if (r.error) {
      const wrong = r.error.code === 'invalid_credentials' || /invalid login/i.test(r.error.message)
      $('.error', form).textContent = wrong ? 'E-mail ou senha incorretos.' : 'Não foi possível entrar agora. Tente de novo em instantes.'
      return
    }
    set({ U: r.data.user })
    d.close()
    if (!W) return (await import('./noivos.js')).setup()
    openPanel()
  }
}

// Outro convite aberto na mesma aba troca a página para a família do link novo.
addEventListener('hashchange', () => {
  const token = tokenFromLink()
  if (token && token !== invite?.token) location.reload()
})

boot().catch((e) => {
  console.error(e)
  useStyle('convidado')
  $('#app').innerHTML = sceneHtml + '<main id="main"></main>'
  failed()
})
