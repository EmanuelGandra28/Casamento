// Entrada do painel dos noivos. Só é baixada depois do login, então nada daqui chega ao convidado.
import { $, U, bad, dialog, set, sb, toast, useStyle } from './base.js'
import { guestPage, login } from './convidado.js'
import { openShell } from './painel/casca.js'
import { convidados } from './painel/convidados.js'
import { load, log } from './painel/dados.js'
import { inicio } from './painel/inicio.js'
import { orcamento } from './painel/orcamento.js'
import { presentes } from './painel/presentes.js'
import { site } from './painel/site.js'

const VIEWS = { inicio, convidados, presentes, orcamento, site }
const ICONS = 'https://cdn.jsdelivr.net/npm/@phosphor-icons/web@2.1.1/src/regular/style.css'

function addStyle(href, area) {
  const link = document.createElement('link')
  link.rel = 'stylesheet'
  link.href = href
  if (area) link.dataset.area = area
  document.head.append(link)
  return new Promise((r) => (link.onload = link.onerror = r))
}
// Os ícones acompanham textos, então o painel não espera por eles.
addStyle(ICONS)
const styled = addStyle(new URL('../css/noivos.css', import.meta.url), 'noivos')

const notice = (html) => ($('#app').innerHTML = `<main class="aviso">${html}</main>`)

export async function owner(options) {
  await styled
  useStyle('noivos')
  if (!$('.painel')) notice('<p role="status">Abrindo o painel...</p>')
  try {
    await load()
  } catch (e) {
    console.warn(e)
    notice(`<h1>O painel não abriu</h1>
      <p>O banco de dados não respondeu. Confiram a internet e tentem de novo.</p>
      <div class="acts"><button type="button" class="btn" id="again">Tentar de novo</button><button type="button" class="link" id="leave">Ver o site</button></div>`)
    $('#again').onclick = () => owner(options)
    $('#leave').onclick = guestPage
    return
  }
  openShell(VIEWS, options)
}

export async function connect() {
  await styled
  useStyle('noivos')
  notice(`<h1>Falta conectar o banco</h1>
    <p>Coloquem o endereço e a chave pública do projeto do Supabase no arquivo <b>config.js</b>. Depois disso, noivos e convidados veem os mesmos dados.</p>`)
}

export async function setup() {
  await styled
  useStyle('noivos')
  notice(`<h1>Criar o casamento</h1>
    <p>Esta conta é só de vocês dois. Os detalhes podem ser preenchidos depois.</p>
    <form class="campos" id="setup">
      <label>Nome da noiva<input name="bride" required></label>
      <label>Nome do noivo<input name="groom" required></label>
      <label class="todo">E-mail<input name="email" type="email" autocomplete="username" required></label>
      <label>Senha<input name="password" type="password" autocomplete="new-password" minlength="8" required></label>
      <label>Repetir a senha<input name="confirm" type="password" autocomplete="new-password" minlength="8" required></label>
      <div class="acts todo"><button class="btn">Criar casamento</button><button type="button" class="link" id="existing">Já confirmei meu e-mail</button></div>
    </form>`)
  $('#existing').onclick = login
  $('#setup').onsubmit = async (e) => {
    e.preventDefault()
    const d = Object.fromEntries(new FormData(e.target))
    if (d.password !== d.confirm) return toast('As senhas precisam ser iguais.')
    if (!U) {
      const r = await sb.auth.signUp({ email: d.email, password: d.password })
      if (r.error) return bad(r.error)
      if (!r.data.session) return dialog('<h2>Confirmem o e-mail</h2><p>Mandamos um link para o endereço informado. Depois de confirmar, voltem aqui e usem "Já confirmei meu e-mail".</p>')
      set({ U: r.data.user })
    }
    const w = await sb.from('weddings').insert({ owner_id: U.id, bride: d.bride, groom: d.groom }).select().single()
    if (w.error) return bad(w.error)
    set({ W: w.data })
    await log('settings', 'O casamento foi criado.')
    owner()
  }
}
