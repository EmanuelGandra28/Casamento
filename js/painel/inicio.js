// Início: a casa do rancho acende conforme as pessoas confirmam, e embaixo fica o que pede atenção.
import { $, W, cash, dayMonth, dialog, esc } from '../base.js'
import {
  A, B, F, V, awaiting, budgetLeft, budgetTotals, count, daysUntil, dueText, notInvited, originStats, people, sortBudget, whenText, withStatus,
} from './dados.js'

const RECENT = 5

function headline(guests) {
  const yes = withStatus(guests, 'confirmed')
  if (!guests.length) return 'Nenhum convidado ainda'
  return yes ? count(yes, 'pessoa confirmada', 'pessoas confirmadas') : 'Ninguém confirmou ainda'
}

function answers(guests) {
  if (!guests.length) return 'Cadastrem as famílias ou importem a planilha. A casa do rancho vai acendendo conforme as pessoas confirmam.'
  const no = withStatus(guests, 'declined')
  const wait = withStatus(guests, 'pending')
  const parts = [
    no && `${no} não ${no === 1 ? 'vai' : 'vão'}`,
    wait && `${wait} ainda não ${wait === 1 ? 'respondeu' : 'responderam'}`,
  ].filter(Boolean)
  const total = count(guests.length, 'pessoa convidada', 'pessoas convidadas')
  return parts.length ? `De ${total}, ${parts.join(' e ')}.` : `Todo mundo respondeu: ${total}.`
}

function daysText() {
  const wedding = daysUntil(W.event_date)
  const deadline = daysUntil(W.rsvp_deadline)
  if (wedding === null || wedding < 0) return ''
  const first = wedding === 0 ? 'O casamento é hoje' : wedding === 1 ? 'O casamento é amanhã' : `Faltam ${count(wedding, 'dia', 'dias')} para o casamento`
  if (deadline === null) return first + '.'
  if (deadline < 0) return `${first}. O prazo de resposta terminou em ${dayMonth(W.rsvp_deadline)}.`
  if (deadline === 0) return `${first}. O prazo de resposta termina hoje.`
  return `${first} e ${count(deadline, 'dia', 'dias')} para o fim do prazo de resposta.`
}

function names(families) {
  const list = families.map((f) => f.name.replace(/^Família /, ''))
  return list.length > 4 ? `${list.slice(0, 3).join(', ')} e mais ${list.length - 3}` : list.join(', ')
}

function todo() {
  const uninvited = F.filter(notInvited)
  const waiting = F.filter(awaiting)
  const { free } = budgetTotals(B, V.budget_total)
  const item = (title, detail, view, filter = '') =>
    `<li><span>${esc(title)}<small>${detail}</small></span><button type="button" class="link" data-ir="${view}" data-filtro="${filter}">Ver<span class="hidden">: ${esc(title)}</span></button></li>`
  return [
    ...sortBudget(B)
      .map((b) => [b, dueText(b)])
      .filter(([, due]) => due.urgent)
      .map(([b, due]) => item(`${b.name}: ${cash(budgetLeft(b))}`, `<b class="p">${due.text}</b>`, 'orcamento')),
    free < 0 && item(`Orçamento ${cash(-free)} acima do teto`, `Teto de ${cash(V.budget_total)}`, 'orcamento'),
    waiting.length && item(`${count(waiting.length, 'família', 'famílias')} sem resposta`, esc(names(waiting)), 'convidados', 'falta'),
    uninvited.length && item(`${count(uninvited.length, 'família', 'famílias')} sem convite enviado`, esc(names(uninvited)), 'convidados', 'convite'),
  ].filter(Boolean)
}

const newsItem = (a) => `<li><span>${esc(a.message)}<small>${whenText(a.created_at)}</small></span></li>`

function origins() {
  const stats = originStats(F)
  if (!stats.length) return ''
  const biggest = Math.max(...stats.map((s) => s.total))
  const bar = (s) =>
    [['confirmed', 'vai'], ['pending', 'falta'], ['declined', 'nao']]
      .map(([k, name]) => (s[k] ? `<i class="${name}" style="flex: ${s[k]}"></i>` : ''))
      .join('')
  return `<section class="origem">
    <h2>De onde vem cada convidado</h2>
    <p class="legenda"><span><i class="vai"></i>Vão</span><span><i class="falta"></i>Sem resposta</span><span><i class="nao"></i>Não vão</span></p>
    <ul>${stats
      .map(
        (s) => `<li><span>${esc(s.origin)}</span>
          <span class="barra" style="width: ${(s.total / biggest) * 100}%" role="img" aria-label="${s.confirmed} vão, ${s.pending} sem resposta, ${s.declined} não vão">${bar(s)}</span>
          <span>${s.confirmed} de ${s.total} ${s.total === 1 ? 'vai' : 'vão'}</span></li>`,
      )
      .join('')}</ul>
  </section>`
}

function mainButton(guests) {
  const [view, filter, label] = !guests.length
    ? ['convidados', '', 'Cadastrar convidados']
    : F.some(awaiting)
      ? ['convidados', 'falta', 'Lembrar quem falta']
      : F.some(notInvited)
        ? ['convidados', 'convite', 'Enviar convites']
        : ['convidados', '', 'Ver convidados']
  return `<button type="button" class="btn" data-ir="${view}" data-filtro="${filter}">${label}</button>`
}

let lit = 0

export const inicio = {
  title: 'Início',
  icon: 'house',
  html() {
    const guests = people()
    const items = todo()
    return `<section id="faixa" style="--luz: ${lit}">
      <img class="bg" alt="Casa do rancho à noite, mais iluminada a cada pessoa confirmada" src="fotos/noite-1280.webp" srcset="fotos/noite-900.webp 900w, fotos/noite-1280.webp 1280w" sizes="100vw">
      <div><h1>${headline(guests)}</h1>
        <p>${answers(guests)} ${daysText()}</p>
        ${mainButton(guests)}</div>
    </section>
    <main class="abaixo">
      <div class="duas">
        <section><h2>Para resolver</h2>${items.length ? `<ul class="lista">${items.join('')}</ul>` : '<p class="nota">Nada pendente por enquanto.</p>'}</section>
        <section><h2>Novidades</h2>${
          A.length ? `<ul class="lista">${A.slice(0, RECENT).map(newsItem).join('')}</ul>` : '<p class="nota">As respostas e os presentes escolhidos vão aparecer aqui.</p>'
        }${A.length > RECENT ? '<button type="button" class="link" id="todas">Ver as anteriores</button>' : ''}</section>
      </div>
      ${origins()}
    </main>`
  },
  bind(el) {
    const guests = people()
    lit = guests.length ? withStatus(guests, 'confirmed') / guests.length : 0
    setTimeout(() => $('#faixa', el)?.style.setProperty('--luz', lit), 250)
    if ($('#todas', el)) $('#todas', el).onclick = () => dialog(`<h2>Novidades</h2><ul class="lista">${A.map(newsItem).join('')}</ul>`)
  },
}
