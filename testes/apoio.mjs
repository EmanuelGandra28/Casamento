// Apoio dos testes que abrem o site no Chrome com o banco falso.
// Com FOTOS=<pasta>, guarda uma foto de cada tela.
import { after, before } from 'node:test'
import assert from 'node:assert/strict'
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { openChrome, sleep } from './chrome.mjs'
import { startDemo } from './demo.mjs'

export { sleep }
const folder = process.env.FOTOS
export const PHONE = { width: 390, height: 844, dpr: 2 }
export const DESKTOP = { width: 1440, height: 900 }
export let chrome
let server, port

before(async () => {
  if (folder) mkdirSync(folder, { recursive: true })
  server = await startDemo(0)
  port = server.address().port
  chrome = await openChrome()
})
after(async () => {
  await chrome.close()
  server.closeAllConnections()
  server.close()
})

export const address = (token, scene = '') => `http://127.0.0.1:${port}/${scene ? '?cena=' + scene : ''}${token ? '#c=' + token : ''}`
// O espaço de "R$ 666,00" é um espaço que não quebra linha; aqui vira espaço comum para comparar.
export const text = (page, selector) => page.eval(`return document.querySelector(${JSON.stringify(selector)})?.innerText.replace(/\\u00a0/g, ' ') ?? null`)
export const click = (page, selector) => page.eval(`document.querySelector(${JSON.stringify(selector)}).click()`)
export async function photo(page, name) {
  if (!folder) return
  await page.eval('await document.fonts.ready')
  writeFileSync(join(folder, name + '.jpg'), await page.shot())
}
export async function show(page, selector, name) {
  await page.eval(`document.documentElement.style.scrollBehavior='auto';document.querySelector(${JSON.stringify(selector)}).scrollIntoView();`)
  await sleep(500)
  if (name) await photo(page, name)
}

// Abre o site até a página aparecer. `calm` pula a animação do envelope nos testes que não são sobre ela.
export async function enter(token, { scene, size = PHONE, calm = true } = {}) {
  const page = await chrome.newPage({ ...size, calm })
  await page.goto(address(token, scene))
  if (token) {
    await page.until(`document.querySelector('#env') && !document.querySelector('#env').disabled`)
    await click(page, '#env')
    await page.until(`!document.querySelector('#open')`)
  } else await page.until(`document.querySelector('#presentes')?.innerText`)
  return page
}

// Nada pode sobrar para o lado, ficar pequeno demais nem dar erro.
export async function check(page, { min = 14 } = {}) {
  const report = await page.eval(`
    const own = (e) => [...e.childNodes].some((n) => n.nodeType === 3 && n.data.trim())
    const small = [...document.querySelectorAll('body *')].filter((e) => e.offsetParent && own(e) && !e.closest('small, .hidden, option, #card') && parseFloat(getComputedStyle(e).fontSize) < ${min})
    return { over: document.documentElement.scrollWidth - innerWidth, small: small.map((e) => e.tagName + ' ' + e.innerText.slice(0, 30)) }`)
  assert.equal(report.over, 0, 'sobra lateral')
  assert.deepEqual(report.small, [], 'texto pequeno')
  assert.deepEqual(page.errors, [], 'erros na página')
}
export async function finish(page, options) {
  await check(page, options)
  await page.close()
}

// Contraste do texto branco sobre a foto: esconde o texto, fotografa e mede o fundo atrás de cada elemento.
export async function contrastOver(page, selector) {
  const rects = await page.eval(`
    return [...document.querySelectorAll(${JSON.stringify(selector)})].map((e) => { const r = e.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height, name: e.innerText.slice(0, 25) } }).filter((r) => r.y > 0 && r.y + r.h < innerHeight && r.w && r.h)`)
  await page.eval(`const s = document.createElement('style'); s.id = 'mede'; s.textContent = '.answer, .hero .a > div, .hero .b, .end > div, #clock, #faixa > div, #topo { opacity: 0 !important }'; document.head.append(s)`)
  await sleep(150)
  const image = (await page.shot(95)).toString('base64')
  const found = await page.eval(`
    const bitmap = await createImageBitmap(await (await fetch('data:image/jpeg;base64,${image}')).blob())
    const canvas = new OffscreenCanvas(bitmap.width, bitmap.height), c = canvas.getContext('2d'); c.drawImage(bitmap, 0, 0)
    const k = bitmap.width / innerWidth, lin = (v) => (v /= 255) <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4
    document.querySelector('#mede').remove()
    return ${JSON.stringify(rects)}.map((r) => {
      const d = c.getImageData(r.x * k, r.y * k, r.w * k, r.h * k).data, l = []
      for (let i = 0; i < d.length; i += 16) l.push(.2126 * lin(d[i]) + .7152 * lin(d[i + 1]) + .0722 * lin(d[i + 2]))
      l.sort((a, b) => a - b)
      return { name: r.name, ratio: 1.05 / (l[Math.floor(l.length * .95)] + .05) }
    })`)
  assert.ok(found.length, 'nada para medir em ' + selector)
  for (const f of found) assert.ok(f.ratio >= 4.5, `contraste ${f.ratio.toFixed(2)} em "${f.name}"`)
}
