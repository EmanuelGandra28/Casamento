// Base usada pela página do convidado e pelo painel dos noivos.
// Importar este arquivo não mexe na tela, então os testes rodam direto no Node.

const cfg = globalThis.APP_CONFIG || {}
export const on = !!(cfg.supabaseUrl && cfg.supabaseAnonKey)
export const sb = on ? globalThis.supabase.createClient(cfg.supabaseUrl, cfg.supabaseAnonKey) : null

// W: casamento, G: presentes, U: usuário logado, invite: convite aberto pelo link.
// Quem importa lê os valores atuais; para trocar, use set().
export let W = null
export let G = []
export let U = null
export let invite = null
export function set(values) {
  if ('W' in values) W = values.W
  if ('G' in values) G = values.G
  if ('U' in values) U = values.U
  if ('invite' in values) invite = values.invite
}

export const $ = (s, root = document) => root.querySelector(s)
export const esc = (v) =>
  String(v ?? '').replace(
    /[&<>'"]/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;' })[c],
  )
export const multiline = (v) => esc(v).replace(/\n/g, '<br>')
export const safeUrl = (v) => (/^https?:\/\//i.test(String(v ?? '')) ? v : '')
export const isHex = (c) => /^#[0-9a-f]{6}$/i.test(c)
export const cash = (v) => new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(+v || 0)

// ---------- Datas e horas ----------

// Datas do banco vêm como "AAAA-MM-DD"; meio-dia local evita voltar um dia por causa do fuso.
export const localDate = (v) => new Date(v + 'T12:00')
export const dt = (v) => (v ? localDate(v).toLocaleDateString('pt-BR', { day: '2-digit', month: 'long' }) : 'A definir')

const ordinal = (text) => text.replace(/\b1 de /, '1º de ')
export const dayMonth = (v) => ordinal(localDate(v).toLocaleDateString('pt-BR', { day: 'numeric', month: 'long' }))
export const fullDate = (v) =>
  ordinal(localDate(v).toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }))
export const shortFullDate = (v) =>
  ordinal(localDate(v).toLocaleDateString('pt-BR', { day: 'numeric', month: 'long', year: 'numeric' }))

// "16:00:00" vira 960; sem horário, null.
export function minutesOf(time) {
  const m = /^(\d{1,2}):(\d{2})/.exec(time || '')
  return m ? +m[1] * 60 + +m[2] : null
}

export function hourText(time) {
  const m = minutesOf(time)
  return m === null ? '' : `${Math.floor(m / 60)}h${m % 60 ? String(m % 60).padStart(2, '0') : ''}`
}

export const clockText = (minutes) => `${Math.floor(minutes / 60)}h${String(Math.round(minutes) % 60).padStart(2, '0')}`

const todayInBrazil = () => new Date().toLocaleDateString('sv-SE', { timeZone: 'America/Sao_Paulo' })
export const rsvpClosed = (deadline, today = todayInBrazil()) => !!deadline && today > deadline

export function countdownText() {
  if (!W.event_date) return ''
  const today = new Date()
  today.setHours(12, 0, 0, 0)
  const days = Math.round((localDate(W.event_date) - today) / 86400000)
  if (days > 1) return `Faltam ${days.toLocaleString('pt-BR')} dias.`
  if (days === 1) return 'É amanhã!'
  if (days === 0) return 'É hoje!'
  return ''
}

// ---------- Nomes e lugares ----------

export const listNames = (names) => (names.length < 2 ? names.join('') : names.slice(0, -1).join(', ') + ' e ' + names.at(-1))

const TREATMENTS = /^(dona|seu|sr\.?|sra\.?|dr\.?|dra\.?|tia|tio|v[óô]|padre|pastor|pastora)$/i
export function firstName(name) {
  const parts = String(name).trim().split(/\s+/)
  return TREATMENTS.test(parts[0]) && parts[1] ? `${parts[0]} ${parts[1]}` : parts[0]
}

// No envelope cabem uns 64 caracteres; acima disso ficam só os primeiros nomes.
export function envelopeNames(names) {
  const full = listNames(names)
  return full.length <= 64 ? full : listNames(names.map(firstName))
}

export const coupleName = () => `${W.bride} e ${W.groom}`

const FEMININE = /^(igreja|capela|catedral|bas[ií]lica|par[óo]quia|matriz|fazenda|ch[áa]cara|casa|pousada|quinta|vila|villa|praia|pra[çc]a|associa[çc][ãa]o)\b/i
export const place = (location) => (location ? `${FEMININE.test(location) ? 'na' : 'no'} ${location}` : '')

// "..., Domingos Martins - ES, 29260-000" vira "Domingos Martins".
export const cityOf = (address) => /([^,\-–]+?)\s*[-–/]\s*[A-Z]{2}\b/.exec(address || '')?.[1].trim() || ''

export const destination = () => [W.location, W.address].filter(Boolean).join(', ')

// Fotos que os noivos podem usar na programação do dia: descrição e enquadramento.
export const DAY_PHOTOS = {
  vista: ['Rancho visto do alto, com o lago, a mata e árvores de flores roxas', '50% 50%'],
  cerimonia: ['Corredor florido e altar vistos do alto, de frente para o lago do rancho', '50% 58%'],
  salao: ['Salão coberto do rancho, com mesas, sofá e lustres de palha', '50% 50%'],
  gramado: ['Bancos de madeira no gramado do rancho, em um dia de sol', '50% 70%'],
}

// ---------- Presentes ----------

export const AGE_GROUPS = { adult: 'Adulto', child: 'Criança', baby: 'Bebê' }
export const GIFT_BUCKET = 'gift-images'
export const STORES = [
  [/amazon\.|amzn\./i, 'Amazon'],
  [/mercadoli[vb]re\.|meli\.la/i, 'Mercado Livre'],
  [/shopee\./i, 'Shopee'],
]

// Nome da loja exibido no botão: lojas conhecidas pelo nome, as demais pelo domínio.
export function storeName(url) {
  const known = STORES.find(([pattern]) => pattern.test(url))
  if (known) return known[1]
  try {
    return new URL(url).hostname.replace(/^www\./, '')
  } catch {
    return 'Loja'
  }
}

export const giftImageUrl = (path) => (path ? sb.storage.from(GIFT_BUCKET).getPublicUrl(path).data.publicUrl : '')
export const giftLimit = (g) => (g.kind === 'quota' ? g.quota_total : 1)
export const giftLeft = (g) => Math.max(giftLimit(g) - (g.taken || 0), 0)

// Até 12 cotas cada faixa da foto é um botão largo o bastante para o dedo.
export const quotaMode = (total) => (total <= 12 ? 'strips' : 'stepper')

// Faixas de valor para o filtro: três partes com quantidade parecida e cortes redondos.
export const inBand = (price, band) => +price > band.min && +price <= band.max
export function priceBands(gifts) {
  if (gifts.length < 9) return []
  const prices = gifts.map((g) => +g.price).sort((a, b) => a - b)
  const round = (v) => {
    const step = v < 100 ? 10 : v < 1000 ? 50 : 500
    return Math.ceil(v / step) * step
  }
  const third = (n) => round(prices[Math.floor((prices.length * n) / 3) - 1])
  const cuts = [...new Set([third(1), third(2)])].filter((c) => c < prices.at(-1))
  const whole = (v) => cash(v).replace(/,00$/, '')
  const edges = [-1, ...cuts, Infinity]
  const bands = edges
    .slice(1)
    .map((max, i) => ({ min: edges[i], max }))
    .filter((b) => prices.some((p) => inBand(p, b)))
    .map((b) => ({
      ...b,
      label: b.min < 0 ? `Até ${whole(b.max)}` : b.max === Infinity ? `Acima de ${whole(b.min)}` : `De ${whole(b.min)} a ${whole(b.max)}`,
    }))
  return bands.length > 1 ? bands : []
}

// ---------- Pix (BR Code estático do Banco Central) ----------

export const PIX_KEY_TYPES = { cpf: 'CPF', cnpj: 'CNPJ', phone: 'Celular', email: 'E-mail', random: 'Chave aleatória' }

export const ascii = (v, max) =>
  String(v ?? '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^\x20-\x7E]/g, '')
    .trim()
    .slice(0, max)

export function pixKey() {
  const key = String(W.pix_key || '').trim()
  if (W.pix_key_type === 'cpf' || W.pix_key_type === 'cnpj') return key.replace(/\D/g, '')
  if (W.pix_key_type === 'phone') return '+55' + key.replace(/\D/g, '').replace(/^55(?=\d{10,11}$)/, '')
  if (W.pix_key_type === 'email') return key.toLowerCase()
  return key
}

export const pixReady = () => !!(W.pix_key && W.pix_name && W.pix_city)

// CRC16-CCITT (polinômio 0x1021, início 0xFFFF), exigido no campo 63 do BR Code.
export function crc16(text) {
  let crc = 0xffff
  for (let i = 0; i < text.length; i++) {
    crc ^= text.charCodeAt(i) << 8
    for (let bit = 0; bit < 8; bit++) crc = crc & 0x8000 ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff
  }
  return crc.toString(16).toUpperCase().padStart(4, '0')
}

// Código "copia e cola". Sem valor, o convidado digita o valor no app do banco.
export function pixPayload(amount) {
  const field = (id, value) => id + String(value.length).padStart(2, '0') + value
  const account = field('00', 'br.gov.bcb.pix') + field('01', pixKey())
  const body =
    field('00', '01') +
    field('26', account) +
    field('52', '0000') +
    field('53', '986') +
    (amount > 0 ? field('54', Number(amount).toFixed(2)) : '') +
    field('58', 'BR') +
    field('59', ascii(W.pix_name, 25)) +
    field('60', ascii(W.pix_city, 15)) +
    field('62', field('05', '***')) +
    '6304'
  return body + crc16(body)
}

// Desenha o QR Code em um canvas; `size` é o tamanho de cada módulo em pixels.
export function qrCanvas(text, size) {
  const qr = qrcode(0, 'M')
  qr.addData(text)
  qr.make()
  const margin = 4
  const count = qr.getModuleCount()
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = (count + margin * 2) * size
  const ctx = canvas.getContext('2d')
  ctx.fillStyle = '#fff'
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  ctx.fillStyle = '#000'
  for (let row = 0; row < count; row++) {
    for (let col = 0; col < count; col++) {
      if (qr.isDark(row, col)) ctx.fillRect((col + margin) * size, (row + margin) * size, size, size)
    }
  }
  return canvas
}

// ---------- Endereço do site e convites ----------

export const siteUrl = () => cfg.siteUrl || location.origin + location.pathname
export const inviteLink = (f) => `${siteUrl()}#c=${f.access_token}`

const TOKEN_KEY = 'casamento:convite'
export const tokenFromLink = () => new URLSearchParams(location.hash.slice(1)).get('c')

export function savedToken() {
  try {
    return localStorage.getItem(TOKEN_KEY)
  } catch {
    return null
  }
}

// O código só é guardado depois que o banco confirma que o convite existe.
export async function loadInvite(token) {
  if (!token) return null
  const r = await sb.rpc('guest_invite', { p_token: token })
  if (r.error) throw r.error
  try {
    if (r.data) localStorage.setItem(TOKEN_KEY, token)
    else if (savedToken() === token) localStorage.removeItem(TOKEN_KEY)
  } catch {}
  return r.data ? { ...r.data, token } : null
}

// ---------- Agenda ----------

// Evento na agenda: com horário, dura 2 horas; sem horário, ocupa o dia inteiro.
// O Brasil não tem horário de verão desde 2019, então o fuso é sempre UTC-3.
export function calendarEvent() {
  if (!W.event_date) return null
  const title = `Casamento de ${W.bride} & ${W.groom}`
  const details = `${title}. Mais informações: ${siteUrl()}`
  if (!W.event_time) {
    const day = W.event_date.replace(/-/g, '')
    const next = new Date(localDate(W.event_date).getTime() + 86400000).toLocaleDateString('sv-SE').replace(/-/g, '')
    return { title, details, allDay: true, start: day, end: next }
  }
  const start = new Date(`${W.event_date}T${W.event_time.slice(0, 5)}:00-03:00`)
  const end = new Date(start.getTime() + 2 * 3600000)
  const utc = (d) => d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '')
  return { title, details, allDay: false, start: utc(start), end: utc(end) }
}

export function googleCalendarUrl(ev) {
  const params = new URLSearchParams({
    action: 'TEMPLATE',
    text: ev.title,
    dates: `${ev.start}/${ev.end}`,
    details: ev.details,
    location: destination(),
    ctz: 'America/Sao_Paulo',
  })
  return `https://calendar.google.com/calendar/render?${params}`
}

// Arquivo .ics: abre direto na agenda do iPhone, Outlook e outros apps.
export function downloadIcs(ev) {
  const text = (v) => String(v).replace(/[\\,;]/g, (c) => '\\' + c).replace(/\n/g, '\\n')
  const when = ev.allDay
    ? [`DTSTART;VALUE=DATE:${ev.start}`, `DTEND;VALUE=DATE:${ev.end}`]
    : [`DTSTART:${ev.start}`, `DTEND:${ev.end}`]
  const ics = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Casamento//PT-BR',
    'BEGIN:VEVENT',
    `UID:${W.id}@casamento`,
    `DTSTAMP:${new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '')}`,
    ...when,
    `SUMMARY:${text(ev.title)}`,
    `DESCRIPTION:${text(ev.details)}`,
    `LOCATION:${text(destination())}`,
    'BEGIN:VALARM',
    'TRIGGER:-P1D',
    'ACTION:DISPLAY',
    `DESCRIPTION:${text(ev.title)} é amanhã!`,
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR',
  ].join('\r\n')
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([ics], { type: 'text/calendar;charset=utf-8' }))
  a.download = 'casamento.ics'
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 1000)
}

// ---------- Avisos e folhas de estilo ----------

// A página do convidado e o painel têm folhas separadas; só uma vale por vez.
export function useStyle(area) {
  for (const link of document.querySelectorAll('link[data-area]')) link.disabled = link.dataset.area !== area
}

export function toast(text) {
  const e = $('#toast')
  e.textContent = text
  e.classList.add('show')
  clearTimeout(toast.t)
  toast.t = setTimeout(() => e.classList.remove('show'), 4000)
}

export function bad(e) {
  console.warn(e)
  toast(e?.message || 'Não foi possível concluir agora.')
}

// Erros criados pelas funções do banco já vêm em português; os demais viram um aviso comum.
export const friendly = (e) =>
  e?.code === 'P0001' ? e.message : 'Não foi possível concluir agora. Tentem de novo em instantes.'

// Janela sobre a página. O <dialog> do navegador já prende o foco e fecha com Esc.
// `leave` pode impedir o fechamento, por exemplo quando há mudanças não salvas.
export function dialog(html, { name = '', close = 'Fechar', leave = () => true } = {}) {
  for (const d of document.querySelectorAll('dialog')) d.remove()
  const d = document.createElement('dialog')
  d.className = name
  d.innerHTML = `<div class="box"><button type="button" class="link close">${close}</button><div class="body">${html}</div></div>`
  const tryClose = async () => {
    if (await leave()) d.close()
  }
  d.onclose = () => d.remove()
  // Escolher um arquivo e desistir também dispara "cancel", mas no campo, não na janela.
  d.oncancel = (e) => {
    if (e.target !== d) return
    e.preventDefault()
    tryClose()
  }
  d.onclick = (e) => {
    if (e.target === d || e.target.closest('.close')) tryClose()
  }
  document.body.append(d)
  d.showModal()
  return d
}
