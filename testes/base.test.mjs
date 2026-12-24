// Funções que não dependem da tela. Rode com: npm test
import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as base from '../js/base.js'

const wedding = {
  id: 'w1',
  bride: 'Thallyta',
  groom: 'Emanuel',
  event_date: '2030-10-12',
  event_time: '16:00:00',
  location: 'Rancho Mineiro',
  address: 'Estr. do Chapéu, Domingos Martins - ES, 29260-000',
  pix_key: 'Noivos@Exemplo.com ',
  pix_key_type: 'email',
  pix_name: 'José da Conceição',
  pix_city: 'Domingos Martins',
}

test('junta nomes com vírgula e "e"', () => {
  assert.equal(base.listNames([]), '')
  assert.equal(base.listNames(['Marina']), 'Marina')
  assert.equal(base.listNames(['Marina', 'Rodrigo']), 'Marina e Rodrigo')
  assert.equal(base.listNames(['Marina', 'Rodrigo', 'Dona Célia']), 'Marina, Rodrigo e Dona Célia')
})

test('nomes do envelope: completos quando cabem, primeiros nomes quando não', () => {
  assert.equal(base.envelopeNames(['Marina Oliveira', 'Rodrigo Oliveira']), 'Marina Oliveira e Rodrigo Oliveira')
  const many = ['Marina Oliveira Prates', 'Rodrigo Oliveira Prates', 'Dona Célia Prates', 'Hugo Prates de Souza']
  assert.equal(base.envelopeNames(many), 'Marina, Rodrigo, Dona Célia e Hugo')
})

test('lugar com "no" ou "na"', () => {
  assert.equal(base.place('Rancho Mineiro'), 'no Rancho Mineiro')
  assert.equal(base.place('Igreja Matriz'), 'na Igreja Matriz')
  assert.equal(base.place('Chácara das Flores'), 'na Chácara das Flores')
  assert.equal(base.place(''), '')
})

test('cidade tirada do endereço', () => {
  assert.equal(base.cityOf(wedding.address), 'Domingos Martins')
  assert.equal(base.cityOf('Rua A, 10'), '')
  assert.equal(base.cityOf(''), '')
})

test('hora por extenso', () => {
  assert.equal(base.hourText('16:00:00'), '16h')
  assert.equal(base.hourText('17:30'), '17h30')
  assert.equal(base.hourText('09:05'), '9h05')
  assert.equal(base.hourText(null), '')
})

test('relógio sempre com os minutos', () => {
  assert.equal(base.clockText(900), '15h00')
  assert.equal(base.clockText(1063), '17h43')
  assert.equal(base.minutesOf('16:00:00'), 960)
  assert.equal(base.minutesOf(null), null)
})

test('data completa, com o dia da semana', () => {
  assert.equal(base.fullDate('2030-10-12'), 'sábado, 12 de outubro de 2030')
  assert.equal(base.dayMonth('2030-08-01'), '1º de agosto')
  assert.equal(base.dayMonth('2030-08-28'), '28 de agosto')
})

test('prazo da confirmação', () => {
  assert.equal(base.rsvpClosed(null), false)
  assert.equal(base.rsvpClosed('2030-08-28', '2030-08-28'), false)
  assert.equal(base.rsvpClosed('2030-08-28', '2030-08-29'), true)
})

test('cotas: faixas até 12, contador acima disso', () => {
  assert.equal(base.quotaMode(12), 'strips')
  assert.equal(base.quotaMode(13), 'stepper')
})

test('filtro por valor só aparece com nove presentes ou mais e nunca tem faixa vazia', () => {
  const gifts = (prices) => prices.map((price) => ({ price, kind: 'item' }))
  assert.deepEqual(base.priceBands(gifts([10, 20, 30])), [])
  assert.deepEqual(base.priceBands(gifts(Array(9).fill(50))), [])
  const prices = [50, 80, 90, 150, 220, 300, 450, 900, 1200]
  const bands = base.priceBands(gifts(prices))
  assert.ok(bands.length >= 2)
  assert.equal(
    bands.reduce((n, b) => n + prices.filter((p) => base.inBand(p, b)).length, 0),
    prices.length,
  )
  for (const b of bands) assert.ok(prices.some((p) => base.inBand(p, b)), b.label)
})

test('Pix: valor, recebedor sem acento e verificador no fim', () => {
  base.set({ W: wedding })
  const code = base.pixPayload(222)
  assert.ok(code.includes('5406222.00'))
  assert.ok(code.includes('noivos@exemplo.com'))
  assert.ok(code.includes('5917Jose da Conceicao'))
  assert.ok(code.includes('6015Domingos Martin'))
  assert.equal(code.slice(-4), base.crc16(code.slice(0, -4)))
  assert.ok(!base.pixPayload(0).includes('5303986540'))
})

test('Pix: valor de referência do verificador CRC16', () => {
  assert.equal(base.crc16('123456789'), '29B1')
})

test('evento da agenda em horário universal', () => {
  globalThis.location = { origin: 'http://localhost', pathname: '/' }
  base.set({ W: wedding })
  const ev = base.calendarEvent()
  assert.equal(ev.start, '20301012T190000Z')
  assert.equal(ev.end, '20301012T210000Z')
})

test('texto e endereço vindos do banco não viram código', () => {
  assert.equal(base.esc('<img onerror="x">'), '&lt;img onerror=&quot;x&quot;&gt;')
  assert.equal(base.safeUrl('javascript:alert(1)'), '')
  assert.equal(base.safeUrl('https://loja.com/x'), 'https://loja.com/x')
})
