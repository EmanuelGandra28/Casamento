// Abre o site com dados inventados, sem falar com o Supabase: npm run demo
import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { extname, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = resolve(fileURLToPath(new URL('..', import.meta.url)))
const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.png': 'image/png' }

export function startDemo(port = 4174) {
  const server = createServer(async (request, response) => {
    try {
      const pathname = decodeURIComponent(new URL(request.url, 'http://localhost').pathname)
      const file = resolve(root, '.' + (pathname === '/' ? '/index.html' : pathname))
      if (!file.startsWith(root + sep)) throw new Error('Fora da pasta do projeto')
      let body = await readFile(file)
      if (pathname === '/')
        body = String(body)
          .replace(/<script defer src="[^"]*supabase-js[^"]*"><\/script>/, '<script defer src="testes/banco-falso.js"></script>')
          .replace(/<script defer src="config\.js[^"]*"><\/script>/, "<script>window.APP_CONFIG = { supabaseUrl: 'x', supabaseAnonKey: 'x', siteUrl: location.origin + '/' }</script>")
      response.writeHead(200, { 'content-type': types[extname(file)] || 'application/octet-stream', 'cache-control': 'no-store' })
      response.end(body)
    } catch {
      response.writeHead(404).end()
    }
  })
  return new Promise((r) => server.listen(port, '127.0.0.1', () => r(server)))
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  await startDemo()
  const base = 'http://localhost:4174/'
  console.log(`Família comum:   ${base}#c=oliveira-exemplo-0001
Uma pessoa:      ${base}#c=bruna-exemplo-000002
Padrinhos:       ${base}#c=padrinhos-exemplo-03
Sem convite:     ${base}
Muitos presentes: ${base}?cena=muitos#c=oliveira-exemplo-0001
Painel:          ${base}?cena=noivos`)
}
