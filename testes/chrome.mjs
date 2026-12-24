// Abre o Chrome sem janela e conversa com ele pelo protocolo de depuração, sem instalar nada.
import { spawn } from 'node:child_process'
import { existsSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const PATHS = [
  process.env.CHROME,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome',
]

export const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

export async function openChrome() {
  const bin = PATHS.find((p) => p && existsSync(p))
  if (!bin) throw new Error('Chrome não encontrado. Informe o caminho na variável CHROME.')
  const profile = mkdtempSync(join(tmpdir(), 'casamento-chrome-'))
  const args = ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${profile}`, '--no-first-run', '--hide-scrollbars', 'about:blank']
  const child = spawn(bin, args, { stdio: ['ignore', 'ignore', 'pipe'] })
  const address = await new Promise((resolve) => {
    let text = ''
    child.stderr.on('data', (d) => {
      text += d
      const m = text.match(/ws:\/\/\S+/)
      if (m) resolve(m[0])
    })
  })
  const socket = new WebSocket(address)
  await new Promise((r) => (socket.onopen = r))
  let id = 0
  const waiting = new Map()
  const listeners = new Map()
  socket.onmessage = (e) => {
    const m = JSON.parse(e.data)
    if (m.id) {
      waiting.get(m.id)?.(m)
      waiting.delete(m.id)
    } else listeners.get(m.sessionId)?.(m)
  }
  const send = (method, params = {}, sessionId) =>
    new Promise((resolve) => {
      waiting.set(++id, resolve)
      socket.send(JSON.stringify({ id, method, params, sessionId }))
    })

  // Uma aba isolada (sem cookies nem dados das outras), com erros e requisições anotados.
  async function newPage({ width = 390, height = 844, dpr = 1, calm = false } = {}) {
    const { result: context } = await send('Target.createBrowserContext')
    const { result: target } = await send('Target.createTarget', { url: 'about:blank', browserContextId: context.browserContextId })
    const { result: attached } = await send('Target.attachToTarget', { targetId: target.targetId, flatten: true })
    const page = { errors: [], requests: [], bytes: 0 }
    const call = (method, params) => send(method, params, attached.sessionId)
    listeners.set(attached.sessionId, (m) => {
      if (m.method === 'Runtime.exceptionThrown') {
        const d = m.params.exceptionDetails
        page.errors.push(d.exception?.description || d.text)
      }
      if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error')
        page.errors.push('console: ' + m.params.args.map((a) => a.value || a.description).join(' '))
      if (m.method === 'Log.entryAdded' && m.params.entry.level === 'error') page.errors.push(`${m.params.entry.text} ${m.params.entry.url || ''}`)
      if (m.method === 'Network.requestWillBeSent') page.requests.push(m.params.request.url)
      if (m.method === 'Network.loadingFinished') page.bytes += m.params.encodedDataLength
      if (m.method === 'Page.javascriptDialogOpening') call('Page.handleJavaScriptDialog', { accept: true })
    })
    for (const domain of ['Page', 'Runtime', 'Log', 'Network']) await call(domain + '.enable')
    await call('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: dpr, mobile: width < 700 })
    if (calm) await call('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] })
    page.call = call
    page.goto = (url) => call('Page.navigate', { url })
    page.eval = async (code) => {
      const r = await call('Runtime.evaluate', { expression: `(async()=>{${code}})()`, awaitPromise: true, returnByValue: true, userGesture: true })
      if (r.result?.exceptionDetails) throw new Error(r.result.exceptionDetails.exception?.description || 'erro na página')
      return r.result?.result?.value
    }
    page.until = async (condition, ms = 8000) => {
      const limit = Date.now() + ms
      while (Date.now() < limit) {
        if (await page.eval(`return !!(${condition})`).catch(() => false)) return true
        await sleep(60)
      }
      throw new Error('Esperei e não aconteceu: ' + condition)
    }
    page.shot = async (quality = 78) => {
      const r = await call('Page.captureScreenshot', { format: 'jpeg', quality })
      return Buffer.from(r.result.data, 'base64')
    }
    page.close = () => send('Target.disposeBrowserContext', { browserContextId: context.browserContextId })
    return page
  }

  async function close() {
    const gone = new Promise((r) => child.once('exit', r))
    await send('Browser.close')
    await gone
    try {
      rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 })
    } catch {}
  }
  return { newPage, close }
}
