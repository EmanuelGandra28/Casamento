// Moldura do painel: menu, troca de tela, botão voltar, janelas e perguntas.
import { $, U, bad, coupleName, dialog, esc, sb, set, useStyle } from '../base.js'
import { boot, guestPage, openPanel } from '../convidado.js'
import { load } from './dados.js'

// Cada tela é { title, icon, html(state), bind(el, state), sync?(state), dirty?() }.
// A tela aberta fica em history.state, então voltar e recarregar mantêm o lugar.
let views = {}
let current = {}

export const icon = (name) => `<i class="ph ph-${name}" aria-hidden="true"></i>`
export const wide = matchMedia('(min-width: 901px)')
const isOpen = () => !!$('.painel')

export function openShell(list, { replace = false } = {}) {
  views = list
  if (!history.state?.painel) history[replace ? 'replaceState' : 'pushState']({ painel: 'inicio' }, '')
  draw()
}

function frame() {
  const tabs = Object.entries(views)
    .map(([name, v]) => `<button type="button" data-ir="${name}">${icon(v.icon)}${v.title}</button>`)
    .join('')
  $('#app').innerHTML = `<div class="painel">
    <header id="topo">
      <strong>${esc(coupleName())}</strong>
      <nav class="abas" aria-label="Painel">${tabs}</nav>
      <div class="fora">
        <button type="button" id="ver">${icon('arrow-square-out')}<span>Ver o site</span></button>
        <button type="button" id="sair">${icon('sign-out')}<span>Sair</span></button>
      </div>
    </header>
    <div id="tela" tabindex="-1"></div>
  </div>`
  $('.painel').onclick = (e) => {
    const b = e.target.closest('[data-ir]')
    if (b) go(b.dataset.ir, b.dataset.filtro ? { filtro: b.dataset.filtro } : {})
  }
  $('#ver').onclick = async () => {
    if (!(await canLeave())) return
    history.pushState(null, '')
    guestPage()
  }
  $('#sair').onclick = async () => {
    if (!(await canLeave())) return
    await sb.auth.signOut()
    set({ U: null })
    history.replaceState(null, '')
    boot()
  }
}

function draw({ keep = false } = {}) {
  const y = keep ? scrollY : 0
  current = { ...history.state }
  if (!views[current.painel]) current.painel = 'inicio'
  const view = views[current.painel]
  useStyle('noivos')
  document.title = 'Área dos noivos'
  if (!isOpen()) frame()
  document.documentElement.classList.remove('parado')
  $('#topo').inert = false
  $('#topo strong').textContent = coupleName()
  $('.painel').classList.toggle('noite', current.painel === 'inicio')
  for (const b of document.querySelectorAll('.abas [data-ir]')) {
    if (b.dataset.ir === current.painel) b.setAttribute('aria-current', 'page')
    else b.removeAttribute('aria-current')
  }
  const el = $('#tela')
  el.innerHTML = view.html(current)
  view.bind?.(el, current)
  scrollTo({ top: y, behavior: 'instant' })
  if (!keep) el.focus({ preventScroll: true })
}

const isDirty = () => isOpen() && !!views[current.painel]?.dirty?.()
const canLeave = async () => !isDirty() || ask('Sair sem salvar?', 'Sair sem salvar', 'O que vocês mudaram nesta tela será perdido.')

export async function go(painel, options = {}) {
  if (!(await canLeave())) return
  history[painel === current.painel ? 'replaceState' : 'pushState']({ painel, ...options }, '')
  draw()
}

// Guarda um detalhe da tela (filtro, família aberta) sem redesenhar tudo.
export function remember(changes, { push = false } = {}) {
  current = { ...current, ...changes }
  history[push ? 'pushState' : 'replaceState'](current, '')
}

// Busca os dados de novo depois de salvar e mantém a rolagem.
export async function refresh() {
  try {
    await load()
  } catch (e) {
    return bad(e)
  }
  if (isOpen()) draw({ keep: true })
}

addEventListener('popstate', async () => {
  if (!U) return
  const to = history.state
  if (!isOpen()) return to?.painel ? openPanel() : undefined
  if (!(await canLeave())) return history.pushState(current, '')
  for (const d of document.querySelectorAll('dialog')) d.remove()
  if (!to?.painel) return guestPage()
  const view = views[to.painel]
  if (to.painel === current.painel && view?.sync) {
    current = { ...to }
    return view.sync(current)
  }
  draw()
})

// Girar o tablet troca a ficha de tela cheia pela ficha ao lado.
wide.addEventListener('change', () => isOpen() && views[current.painel].sync?.(current))

addEventListener('beforeunload', (e) => {
  if (isDirty()) e.preventDefault()
})

// ---------- Janelas ----------

export function ask(question, yes, detail = '') {
  return new Promise((resolve) => {
    const d = document.createElement('dialog')
    d.className = 'ask'
    d.innerHTML = `<div class="box"><h2>${esc(question)}</h2>${detail ? `<p>${esc(detail)}</p>` : ''}
      <div class="acts"><button type="button" class="btn" data-yes>${esc(yes)}</button><button type="button" class="link">Cancelar</button></div></div>`
    const finish = (answer) => {
      d.close()
      d.remove()
      resolve(answer)
    }
    d.onclick = (e) => {
      const b = e.target.closest('button')
      if (b) finish('yes' in b.dataset)
    }
    d.onclose = () => finish(false) // tecla Esc ou botão voltar
    document.body.append(d)
    d.showModal()
  })
}

// Janela com formulário: pergunta antes de fechar se algo foi digitado.
export function formWindow(html, name = '') {
  let dirty = false
  const d = dialog(html, { name, leave: async () => !dirty || ask('Fechar sem salvar?', 'Fechar sem salvar') })
  d.addEventListener('input', () => (dirty = true))
  d.addEventListener('click', (e) => {
    if (e.target.closest('.tira')) dirty = true
  })
  return d
}

// Salva pelo formulário: trava o botão, mostra o erro na janela e não perde o que foi digitado.
export function onSave(form, save) {
  const button = $('.btn[type=submit]', form)
  const label = button.innerHTML
  form.onsubmit = async (e) => {
    e.preventDefault()
    if (button.disabled) return
    button.disabled = true
    button.textContent = 'Salvando...'
    try {
      await save(new FormData(form))
    } catch (err) {
      bad(err)
    }
    button.disabled = false
    button.innerHTML = label
  }
}

export const must = (r) => {
  if (r.error) throw r.error
  return r.data
}
