// Contas e buscas do painel. Rode com: npm test
import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as d from '../js/painel/dados.js'

const guest = (name, rsvp_status = 'pending') => ({ name, rsvp_status })
const family = (name, guests, more = {}) => ({ name, head_name: guests[0]?.name || '', guests, origin: 'Família Noiva', is_wedding_party: false, ...more })
const today = new Date('2030-08-14T09:00')

test('busca ignora acento e acha família, pessoa e responsável', () => {
  const list = [
    family('Família Oliveira', [guest('Marina', 'confirmed'), guest('Dona Célia', 'confirmed')]),
    family('Júlia e Caio', [guest('Júlia'), guest('Caio')], { is_wedding_party: true, invite_sent_at: '2030-07-01T12:00:00Z' }),
    family('Amigos do trabalho', [guest('Bruno')], { head_name: 'Otávio Reis' }),
  ]
  const names = (filter, text) => d.findFamilies(list, filter, text).map((f) => f.name)
  assert.deepEqual(names('todas', ''), ['Amigos do trabalho', 'Família Oliveira', 'Júlia e Caio'])
  assert.deepEqual(names('todas', 'celia'), ['Família Oliveira'])
  assert.deepEqual(names('todas', '  JULIA '), ['Júlia e Caio'])
  assert.deepEqual(names('todas', 'otavio'), ['Amigos do trabalho'])
  assert.deepEqual(names('falta', ''), ['Júlia e Caio'])
  assert.deepEqual(names('padrinhos', ''), ['Júlia e Caio'])
  assert.deepEqual(names('convite', ''), ['Amigos do trabalho'], 'quem já respondeu recebeu o convite')
  assert.deepEqual(names('todas', 'ninguém'), [])
})

test('histórico de contato', () => {
  assert.equal(d.contactLine(family('A', [guest('1')])), 'Convite ainda não enviado')
  assert.equal(d.contactLine(family('A', [guest('1', 'confirmed')])), 'Envio do convite não registrado')
  assert.equal(d.contactLine(family('A', [], { invite_sent_at: '2030-07-02T12:00:00' })), 'Convite enviado em 2 de julho')
  assert.equal(d.contactLine(family('A', [], { is_wedding_party: true, invite_sent_at: '2030-07-02T12:00:00' })), 'Convite entregue em 2 de julho')
  assert.equal(
    d.contactLine(family('A', [], { invite_sent_at: '2030-07-02T12:00:00', reminder_count: 1, reminded_at: '2030-08-06T12:00:00' })),
    'Convite enviado em 2 de julho. 1 lembrete, em 6 de agosto',
  )
  assert.equal(
    d.contactLine(family('A', [], { invite_sent_at: '2030-07-02T12:00:00', reminder_count: 3, reminded_at: '2030-08-06T12:00:00' })),
    'Convite enviado em 2 de julho. 3 lembretes, o último em 6 de agosto',
  )
})

test('pessoas por origem: maiores primeiro, sem origem no fim', () => {
  const stats = d.originStats([
    family('A', [guest('1', 'confirmed'), guest('2', 'declined')], { origin: 'Família Noivo' }),
    family('B', [guest('3'), guest('4'), guest('5')], { origin: ' Vizinhos ' }),
    family('C', [guest('6'), guest('7'), guest('8'), guest('9')], { origin: '' }),
    family('D', []),
  ])
  assert.deepEqual(stats, [
    { origin: 'Vizinhos', total: 3, confirmed: 0, pending: 3, declined: 0 },
    { origin: 'Família Noivo', total: 2, confirmed: 1, pending: 0, declined: 1 },
    { origin: 'Sem origem', total: 4, confirmed: 0, pending: 4, declined: 0 },
  ])
})

const bill = (name, amount, contracted, amount_paid, due_date = null, category = '') => ({ name, amount, contracted, amount_paid, due_date, category })

test('contas: valor de referência, falta e situação', () => {
  assert.equal(d.budgetLeft(bill('Música', 2500, 2300, 300)), 2000)
  assert.equal(d.budgetLeft(bill('Bolo', 600, 0, 0)), 600)
  assert.equal(d.budgetLeft(bill('Pago a mais', 100, 0, 150)), 0)
  assert.equal(d.budgetStatus(bill('Pago', 100, 90, 90)), 'paid')
  assert.equal(d.budgetStatus(bill('Metade', 100, 0, 50)), 'partial')
  assert.equal(d.budgetStatus(bill('Zero', 0, 0, 0)), 'pending')
})

test('totais: livre é nulo sem teto e negativo acima dele', () => {
  const items = [bill('A', 1000, 1200, 200), bill('B', 500, 0, 0), { ...bill('C', '300.50', '0', '300.50') }]
  assert.deepEqual(d.budgetTotals(items, 0), { paid: 500.5, left: 1500, committed: 2000.5, free: null })
  assert.equal(d.budgetTotals(items, 3000).free, 999.5)
  assert.equal(d.budgetTotals(items, 1500).free, -500.5)
  assert.deepEqual(d.budgetTotals([bill('Pago a mais', 100, 0, 150)], 200), { paid: 150, left: 0, committed: 150, free: 50 })
})

test('contas em ordem de vencimento, quitadas no fim', () => {
  const items = [bill('Quitada', 10, 0, 10, '2030-01-01'), bill('Sem data', 10, 0, 0), bill('Setembro', 10, 0, 0, '2030-09-10'), bill('Agosto', 10, 0, 0, '2030-08-10')]
  assert.deepEqual(d.sortBudget(items).map((b) => b.name), ['Agosto', 'Setembro', 'Sem data', 'Quitada'])
  assert.equal(items[0].name, 'Quitada', 'a lista original não muda')
})

test('texto do vencimento', () => {
  const due = (date, paid = 0) => d.dueText(bill('X', 100, 0, paid, date), today)
  assert.deepEqual(due('2030-08-13'), { text: 'Atrasado há 1 dia', urgent: true })
  assert.deepEqual(due('2030-08-10'), { text: 'Atrasado há 4 dias', urgent: true })
  assert.deepEqual(due('2030-08-14'), { text: 'Vence hoje', urgent: true })
  assert.deepEqual(due('2030-08-15'), { text: 'Vence amanhã', urgent: true })
  assert.deepEqual(due('2030-08-21'), { text: 'Vence em 7 dias', urgent: true })
  assert.deepEqual(due('2030-09-01'), { text: 'Vence em 1º de setembro', urgent: false })
  assert.deepEqual(due('2031-01-10'), { text: 'Vence em 10 de janeiro de 2031', urgent: false })
  assert.deepEqual(due(null), { text: 'Sem vencimento', urgent: false })
  assert.deepEqual(due('2030-08-10', 100), { text: '', urgent: false })
})

test('resumo por categoria, na ordem da lista padrão', () => {
  const items = [bill('A', 100, 0, 0, null, 'Zoológico'), bill('B', 100, 120, 20, null, 'Música'), bill('C', 50, 0, 0, null, 'Música'), bill('D', 70, 0, 0, null, 'Cerimônia'), bill('E', 5, 0, 0)]
  assert.deepEqual(d.categoryTotals(items), [
    { category: 'Cerimônia', planned: 70, contracted: 0, paid: 0, over: 0 },
    { category: 'Música', planned: 150, contracted: 120, paid: 20, over: 20 },
    { category: 'Sem categoria', planned: 5, contracted: 0, paid: 0, over: 0 },
    { category: 'Zoológico', planned: 100, contracted: 0, paid: 0, over: 0 },
  ])
})

test('data das novidades', () => {
  assert.equal(d.whenText('2030-08-14T09:05', today), 'Hoje, 9h05')
  assert.equal(d.whenText('2030-08-13T20:40', today), 'Ontem, 20h40')
  assert.equal(d.whenText('2030-08-01T10:00', today), '1º de agosto, 10h00')
  assert.equal(d.whenText('2029-12-31T10:00', today), '31 de dezembro de 2029, 10h00')
})

test('plural', () => {
  assert.equal(d.count(1, 'família', 'famílias'), '1 família')
  assert.equal(d.count(0, 'família', 'famílias'), '0 famílias')
  assert.equal(d.count(1388, 'dia', 'dias'), '1.388 dias')
})
