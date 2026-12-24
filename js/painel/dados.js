// Dados e contas do painel. Não toca na tela, então os testes rodam direto no Node.
import { W, clockText, dayMonth, localDate, sb, set, shortFullDate } from '../base.js'

// F: famílias (com .guests), B: orçamento, A: novidades, P: recado dos padrinhos,
// R: presentes escolhidos, V: dados privados (teto do orçamento).
export let F = []
export let B = []
export let A = []
export let P = {}
export let R = []
export let V = {}

const SLOW = 15000

export async function load() {
  const slow = new Promise((_, reject) => setTimeout(() => reject(new Error('O banco demorou para responder.')), SLOW))
  const all = Promise.all([
    sb.from('weddings').select('*').eq('id', W.id).single(),
    sb.from('families').select('*, guests(*)').eq('wedding_id', W.id).order('created_at', { ascending: false }),
    sb.from('gifts').select('*').eq('wedding_id', W.id).order('created_at', { ascending: false }),
    sb.from('budget_items').select('*').eq('wedding_id', W.id).order('due_date'),
    sb.from('activity_log').select('*').eq('wedding_id', W.id).order('created_at', { ascending: false }).limit(30),
    sb.from('wedding_party_info').select('*').eq('wedding_id', W.id).maybeSingle(),
    sb.from('gift_reservations').select('*, families(name)').order('created_at'),
    sb.from('wedding_private').select('*').eq('wedding_id', W.id).maybeSingle(),
  ])
  const results = await Promise.race([all, slow])
  const failed = results.find((r) => r.error)
  if (failed) throw failed.error
  const [w, f, g, b, a, p, r, v] = results.map((x) => x.data)
  set({ W: w, G: g })
  F = f.map((x) => ({ ...x, guests: [...(x.guests || [])].sort((m, n) => m.position - n.position) }))
  B = b
  A = a
  P = p || {}
  R = r
  V = v || {}
}

export async function log(kind, message) {
  const r = await sb.from('activity_log').insert({ wedding_id: W.id, kind, message })
  if (r.error) return console.warn('Histórico não registrado:', r.error.message)
  A = [{ kind, message, created_at: new Date().toISOString() }, ...A]
}

// ---------- Textos ----------

export const count = (n, one, many) => `${n.toLocaleString('pt-BR')} ${n === 1 ? one : many}`

// Texto simplificado para comparar: sem acento, minúsculo, sem pontuação.
export const plain = (v) =>
  String(v ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()

const dayKey = (d) => d.toLocaleDateString('sv-SE')

// "12 de outubro", com o ano só quando não é o atual.
export const dayText = (date, today = new Date()) => (+date.slice(0, 4) === today.getFullYear() ? dayMonth(date) : shortFullDate(date))

export function whenText(iso, now = new Date()) {
  const at = new Date(iso)
  const yesterday = new Date(now)
  yesterday.setDate(now.getDate() - 1)
  const day = dayKey(at) === dayKey(now) ? 'Hoje' : dayKey(at) === dayKey(yesterday) ? 'Ontem' : dayText(dayKey(at), now)
  return `${day}, ${clockText(at.getHours() * 60 + at.getMinutes())}`
}

export function daysUntil(date, today = new Date()) {
  if (!date) return null
  const noon = new Date(today)
  noon.setHours(12, 0, 0, 0)
  return Math.round((localDate(date) - noon) / 86400000)
}

// ---------- Convidados ----------

export const RSVP = { confirmed: 'Vai', declined: 'Não vai', pending: 'Sem resposta' }
export const ORIGINS = [
  'Amigo(a) da Noiva',
  'Amigo(a) do Noivo',
  'Amigo(a) do casal',
  'Colega de trabalho do Noivo',
  'Colega de trabalho da Noiva',
  'Convidado(a) dos pais da noiva',
  'Convidado(a) dos pais do noivo',
  'Família Noiva',
  'Família Noivo',
]

export const people = () => F.flatMap((f) => f.guests)
export const withStatus = (guests, status) => guests.filter((g) => g.rsvp_status === status).length
export const isPending = (f) => f.guests.some((g) => g.rsvp_status === 'pending')
const contacted = (f) => !!f.invite_sent_at || f.reminder_count > 0
// Quem já respondeu recebeu o link, mesmo que o envio não tenha sido registrado.
export const notInvited = (f) => !contacted(f) && f.guests.every((g) => g.rsvp_status === 'pending')
export const awaiting = (f) => isPending(f) && !notInvited(f)

export const FILTERS = {
  todas: ['Todas', () => true],
  falta: ['Sem resposta', awaiting],
  convite: ['Convite não enviado', notInvited],
  padrinhos: ['Padrinhos', (f) => f.is_wedding_party],
}

export function findFamilies(families, filter, text = '') {
  const wanted = plain(text)
  const matches = (f) => !wanted || plain([f.name, f.head_name, ...f.guests.map((g) => g.name)].join(' ')).includes(wanted)
  return families
    .filter((f) => (FILTERS[filter] || FILTERS.todas)[1](f) && matches(f))
    .sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'))
}

// Histórico de contato, para não mandar convite ou lembrete repetido.
export function contactLine(f) {
  if (notInvited(f)) return 'Convite ainda não enviado'
  if (!contacted(f)) return 'Envio do convite não registrado'
  const day = (iso) => dayMonth(dayKey(new Date(iso)))
  const parts = []
  // O convite dos padrinhos é impresso e entregue em mãos.
  if (f.invite_sent_at) parts.push(`Convite ${f.is_wedding_party ? 'entregue' : 'enviado'} em ${day(f.invite_sent_at)}`)
  if (f.reminder_count === 1) parts.push(`1 lembrete, em ${day(f.reminded_at)}`)
  if (f.reminder_count > 1) parts.push(`${f.reminder_count} lembretes, o último em ${day(f.reminded_at)}`)
  return parts.join('. ')
}

// Só dígitos; números brasileiros com DDD (10 ou 11 dígitos) ganham o DDI 55.
export function whatsappNumber(value) {
  const digits = String(value ?? '').replace(/\D/g, '')
  return digits.length === 10 || digits.length === 11 ? '55' + digits : digits
}

export function originStats(families) {
  const stats = new Map()
  for (const f of families) {
    if (!f.guests.length) continue
    const origin = f.origin?.trim() || 'Sem origem'
    if (!stats.has(origin)) stats.set(origin, { origin, total: 0, confirmed: 0, pending: 0, declined: 0 })
    const s = stats.get(origin)
    for (const g of f.guests) {
      s.total++
      s[g.rsvp_status]++
    }
  }
  const last = (s) => s.origin === 'Sem origem'
  return [...stats.values()].sort((a, b) => last(a) - last(b) || b.total - a.total || a.origin.localeCompare(b.origin, 'pt-BR'))
}

// ---------- Orçamento ----------

export const BUDGET_CATEGORIES = [
  'Cerimônia',
  'Vestuário',
  'Beleza',
  'Fotografia e vídeo',
  'Decoração e flores',
  'Música',
  'Transporte',
  'Convites',
  'Alianças',
  'Lua de mel',
  'Documentação',
  'Outros',
]

const sum = (list, value) => Math.round(list.reduce((n, x) => n + value(x), 0) * 100) / 100

// Valor de referência do item: o contratado, quando houver; senão, o previsto.
export const budgetRef = (b) => (+b.contracted > 0 ? +b.contracted : +b.amount)
export const budgetLeft = (b) => Math.max(budgetRef(b) - +b.amount_paid, 0)
export const budgetOver = (b) => (+b.contracted > 0 ? +b.contracted - +b.amount : 0)
export function budgetStatus(b) {
  if (budgetRef(b) > 0 && +b.amount_paid >= budgetRef(b)) return 'paid'
  return +b.amount_paid > 0 ? 'partial' : 'pending'
}

export function budgetTotals(items, cap) {
  // Quem pagou mais do que o combinado gastou o que pagou, então a conta é pago + a pagar.
  const committed = sum(items, (b) => +b.amount_paid + budgetLeft(b))
  return {
    paid: sum(items, (b) => +b.amount_paid),
    left: sum(items, budgetLeft),
    committed,
    free: +cap > 0 ? Math.round((+cap - committed) * 100) / 100 : null,
  }
}

export function sortBudget(items) {
  const paid = (b) => budgetStatus(b) === 'paid'
  return [...items].sort((a, b) => paid(a) - paid(b) || (a.due_date || '9999').localeCompare(b.due_date || '9999') || a.name.localeCompare(b.name, 'pt-BR'))
}

// `urgent` marca o que já venceu ou vence em até sete dias.
export function dueText(b, today = new Date()) {
  if (budgetStatus(b) === 'paid') return { text: '', urgent: false }
  const days = daysUntil(b.due_date, today)
  if (days === null) return { text: 'Sem vencimento', urgent: false }
  if (days < 0) return { text: `Atrasado há ${count(-days, 'dia', 'dias')}`, urgent: true }
  if (days === 0) return { text: 'Vence hoje', urgent: true }
  if (days === 1) return { text: 'Vence amanhã', urgent: true }
  if (days <= 7) return { text: `Vence em ${days} dias`, urgent: true }
  return { text: `Vence em ${dayText(b.due_date, today)}`, urgent: false }
}

export function categoryTotals(items) {
  const groups = new Map()
  for (const b of items) {
    const category = b.category?.trim() || 'Sem categoria'
    groups.set(category, [...(groups.get(category) || []), b])
  }
  const rank = (c) => (BUDGET_CATEGORIES.includes(c) ? BUDGET_CATEGORIES.indexOf(c) : 99)
  return [...groups]
    .sort(([a], [b]) => rank(a) - rank(b) || a.localeCompare(b, 'pt-BR'))
    .map(([category, list]) => ({
      category,
      planned: sum(list, (b) => +b.amount),
      contracted: sum(list, (b) => +b.contracted),
      paid: sum(list, (b) => +b.amount_paid),
      over: sum(list, budgetOver),
    }))
}
