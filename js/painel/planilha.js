// Importação da planilha de convidados e exportação de tudo para o Excel.
import { $, AGE_GROUPS, G, W, bad, dialog, esc, inviteLink, localDate, sb, toast } from '../base.js'
import { refresh } from './casca.js'
import {
  B, F, ORIGINS, R, RSVP, budgetLeft, budgetStatus, count, log, plain, whatsappNumber, withStatus,
} from './dados.js'

const XLSX_SRC = 'https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js'

// Colunas reconhecidas, em ordem de prioridade para adivinhar pelo cabeçalho.
// "Nome do responsável" deve virar responsável, por isso `head` vem antes de `person`.
const FIELDS = [
  ['head', 'Responsável', ['responsavel']],
  ['family', 'Família', ['familia', 'nucleo', 'grupo']],
  ['phone', 'WhatsApp', ['whatsapp', 'telefone', 'celular', 'fone', 'contato']],
  ['origin', 'Origem', ['origem', 'categoria', 'lado']],
  ['age', 'Faixa etária', ['faixa', 'idade', 'crianca']],
  ['party', 'Padrinhos', ['padrinho', 'madrinha']],
  ['person', 'Nome da pessoa', ['nome', 'convidado', 'pessoa']],
]

// Chave da origem: ignora "(a)", "da/do", e trata amiga/amigo, convidada/convidado igual.
const originKey = (v) =>
  plain(String(v ?? '').replace(/\((a|o|s)\)/gi, ''))
    .replace(/\bamiga\b/g, 'amigo')
    .replace(/\bconvidada\b/g, 'convidado')
    .split(' ')
    .filter((w) => w && !['da', 'do', 'de', 'dos', 'das'].includes(w))
    .join(' ')

function matchOrigin(value) {
  const found = ORIGINS.find((o) => originKey(o) === originKey(value))
  return { origin: found || String(value).trim(), known: !!found }
}

function ageGroup(value) {
  const v = plain(value)
  if (v.includes('beb')) return 'baby'
  return v.includes('crian') || v.includes('infant') ? 'child' : 'adult'
}

const isYes = (value) => /^(sim|s|x|1|true|verdadeiro|padrinho|madrinha|padrinhos)$/.test(plain(value))

function loadXlsx() {
  if (window.XLSX) return Promise.resolve()
  return new Promise((resolve, reject) => {
    const s = document.createElement('script')
    s.src = XLSX_SRC
    s.onload = resolve
    s.onerror = () => {
      s.remove()
      reject(new Error('O leitor de planilhas não carregou. Confiram a internet e tentem de novo.'))
    }
    document.head.append(s)
  })
}

// ---------- Exportação ----------

async function downloadTemplate() {
  await loadXlsx()
  const book = XLSX.utils.book_new()
  const guests = XLSX.utils.aoa_to_sheet([
    ['Família', 'Nome', 'Responsável', 'WhatsApp', 'Origem', 'Faixa etária', 'Padrinhos'],
    ['Família Silva', 'Ana Silva', 'Ana Silva', '5527999990000', 'Família Noiva', 'Adulto', 'Sim'],
    ['Família Silva', 'Pedro Silva', '', '', '', 'Adulto', ''],
    ['Família Silva', 'Lia Silva', '', '', '', 'Criança', ''],
    ['Carlos Souza', 'Carlos Souza', '', '5527988880000', 'Amigo(a) do Noivo', 'Adulto', ''],
  ])
  guests['!cols'] = [18, 18, 18, 16, 30, 12, 10].map((wch) => ({ wch }))
  XLSX.utils.book_append_sheet(book, guests, 'Convidados')
  XLSX.utils.book_append_sheet(book, XLSX.utils.aoa_to_sheet([['Origens aceitas'], ...ORIGINS.map((o) => [o])]), 'Origens')
  XLSX.writeFile(book, 'modelo-convidados.xlsx')
}

const BUDGET_LABELS = { pending: 'Pendente', partial: 'Parcial', paid: 'Quitado' }

// Planilha com tudo: uma pessoa por linha, famílias, orçamento e presentes.
export async function exportAll() {
  await loadXlsx()
  const when = (v) => (v ? new Date(v).toLocaleString('pt-BR') : '')
  const people = F.flatMap((f) =>
    f.guests.map((g) => ({
      Família: f.name,
      Pessoa: g.name,
      'Faixa etária': AGE_GROUPS[g.age_group] || '',
      Resposta: RSVP[g.rsvp_status] || '',
      Responsável: f.head_name,
      WhatsApp: f.phone,
      Origem: f.origin,
      Padrinhos: f.is_wedding_party ? 'Sim' : '',
    })),
  )
  const families = F.map((f) => ({
    Família: f.name,
    Responsável: f.head_name,
    WhatsApp: f.phone,
    Origem: f.origin,
    Padrinhos: f.is_wedding_party ? 'Sim' : '',
    Pessoas: f.guests.length,
    Vão: withStatus(f.guests, 'confirmed'),
    'Não vão': withStatus(f.guests, 'declined'),
    'Sem resposta': withStatus(f.guests, 'pending'),
    Recado: f.rsvp_note,
    'Respondeu em': when(f.responded_at),
    'Convite enviado em': when(f.invite_sent_at),
    Lembretes: f.reminder_count || 0,
    'Último lembrete': when(f.reminded_at),
    'Link do convite': inviteLink(f),
  }))
  const budget = B.map((b) => ({
    Item: b.name,
    Fornecedor: b.supplier,
    Categoria: b.category,
    Previsto: +b.amount,
    Contratado: +b.contracted,
    Pago: +b.amount_paid,
    'A pagar': budgetLeft(b),
    Situação: BUDGET_LABELS[budgetStatus(b)],
    Vencimento: b.due_date ? localDate(b.due_date).toLocaleDateString('pt-BR') : '',
    Link: b.link,
    Observações: b.notes,
  }))
  const gifts = G.map((g) => {
    const list = R.filter((r) => r.gift_id === g.id)
    const quota = g.kind === 'quota'
    return {
      Presente: g.name,
      Tipo: quota ? 'Cotas por Pix' : 'Presente único',
      Valor: +g.price,
      Cotas: quota ? `${g.taken || 0} de ${g.quota_total}` : '',
      'Escolhido por': list.map((r) => `${r.families?.name || 'Convidado'}${quota ? ` (${r.quantity})` : ''}`).join(', '),
      'Loja ou Pix': quota || !list.length ? '' : list[0].method === 'pix' ? 'Pix' : 'Loja',
      'Valor escolhido': list.reduce((n, r) => n + r.quantity * +g.price, 0),
      Recados: list.map((r) => r.message).filter(Boolean).join(' | '),
    }
  })
  const book = XLSX.utils.book_new()
  const sheet = (rows, name, empty) => {
    const ws = XLSX.utils.json_to_sheet(rows.length ? rows : [{ [empty]: '' }])
    ws['!cols'] = Object.keys(rows[0] || { [empty]: '' }).map((k) => ({ wch: Math.max(12, k.length + 2) }))
    XLSX.utils.book_append_sheet(book, ws, name)
  }
  sheet(people, 'Convidados', 'Nenhum convidado')
  sheet(families, 'Famílias', 'Nenhuma família')
  sheet(budget, 'Orçamento', 'Nenhum item')
  sheet(gifts, 'Presentes', 'Nenhum presente')
  XLSX.writeFile(book, `casamento-${new Date().toLocaleDateString('sv-SE')}.xlsx`)
}

// ---------- Importação ----------

// Lê a primeira aba: a primeira linha preenchida é o cabeçalho.
async function readSheet(file) {
  await loadXlsx()
  const bytes = await file.arrayBuffer()
  let book
  if (/\.csv$/i.test(file.name)) {
    // CSV do Excel em português costuma vir em Windows-1252; os demais, em UTF-8.
    let content = new TextDecoder('utf-8').decode(bytes)
    if (content.includes('\uFFFD')) content = new TextDecoder('windows-1252').decode(bytes)
    book = XLSX.read(content.replace(/^\uFEFF/, ''), { type: 'string' })
  } else {
    book = XLSX.read(bytes, { type: 'array' })
  }
  const rows = XLSX.utils
    .sheet_to_json(book.Sheets[book.SheetNames[0]], { header: 1, defval: '', raw: false })
    .filter((r) => r.some((c) => String(c).trim()))
  if (rows.length < 2) throw new Error('A planilha precisa de um cabeçalho e de pelo menos uma linha com convidado.')
  const [header, ...data] = rows
  return { header: header.map((h) => String(h).trim()), data }
}

function guessColumns(header) {
  const used = new Set()
  const map = {}
  for (const [key, , words] of FIELDS) {
    const index = header.findIndex((h, i) => !used.has(i) && words.some((w) => plain(h).includes(w)))
    map[key] = index
    if (index >= 0) used.add(index)
  }
  return map
}

// Agrupa as linhas em famílias. Sem coluna de família, cada pessoa vira uma família.
function buildFamilies(data, map) {
  const cell = (row, key) => (map[key] >= 0 ? String(row[map[key]] ?? '').trim() : '')
  const groups = new Map()
  let skipped = 0
  for (const row of data) {
    const name = cell(row, 'person')
    if (!name) {
      skipped++
      continue
    }
    const familyName = cell(row, 'family') || name
    const key = plain(familyName)
    if (!groups.has(key)) groups.set(key, { name: familyName, head: '', phone: '', origin: '', originKnown: true, party: false, guests: [] })
    const f = groups.get(key)
    f.guests.push({ name, age_group: ageGroup(cell(row, 'age')) })
    f.head ||= cell(row, 'head')
    f.phone ||= whatsappNumber(cell(row, 'phone'))
    if (!f.origin && cell(row, 'origin')) {
      const o = matchOrigin(cell(row, 'origin'))
      f.origin = o.origin
      f.originKnown = o.known
    }
    f.party ||= isYes(cell(row, 'party'))
  }
  const existing = new Set(F.map((f) => plain(f.name)))
  const families = [...groups.values()].map((f) => ({ ...f, head: f.head || f.guests[0].name, exists: existing.has(plain(f.name)) }))
  return { families, skipped }
}

const both = (families) => `${count(families.length, 'família', 'famílias')} e ${count(families.reduce((n, f) => n + f.guests.length, 0), 'pessoa', 'pessoas')}`

export function importGuests() {
  const d = dialog(
    `<h2>Importar planilha</h2>
    <p>Usem um arquivo .xlsx ou .csv com uma linha por pessoa. Quem tem o mesmo nome na coluna Família fica no mesmo convite.</p>
    <div class="acts">
      <label class="btn">Escolher arquivo<input type="file" id="sheetFile" accept=".xlsx,.xls,.csv" class="hidden"></label>
      <button type="button" class="link" id="template">Baixar modelo</button>
    </div>
    <div id="preview"></div>`,
    { name: 'larga' },
  )
  $('#template', d).onclick = () => downloadTemplate().catch(bad)
  $('#sheetFile', d).onchange = async (e) => {
    const file = e.target.files[0]
    if (!file) return
    try {
      const sheet = await readSheet(file)
      preview(d, sheet, guessColumns(sheet.header), file.name)
    } catch (err) {
      bad(err)
    }
  }
}

const SHOWN = 50

function preview(d, sheet, map, fileName) {
  const { families, skipped } = buildFamilies(sheet.data, map)
  const fresh = families.filter((f) => !f.exists)
  const repeated = families.length - fresh.length
  const unknown = [...new Set(fresh.filter((f) => !f.originKnown).map((f) => f.origin))]
  const warnings = [
    map.person < 0 && 'Escolham a coluna com o nome de cada pessoa.',
    skipped && `${count(skipped, 'linha sem nome fica', 'linhas sem nome ficam')} de fora.`,
    repeated && `${count(repeated, 'família já cadastrada fica', 'famílias já cadastradas ficam')} de fora.`,
    unknown.length && `Origens fora da lista padrão, que entram como estão: ${unknown.join(', ')}.`,
  ].filter(Boolean)
  const options = (key) =>
    `<option value="-1">Não usar</option>` +
    sheet.header.map((h, i) => `<option value="${i}" ${map[key] === i ? 'selected' : ''}>${esc(h || `Coluna ${i + 1}`)}</option>`).join('')
  const guestText = (g) => esc(g.name) + (g.age_group === 'adult' ? '' : ` (${AGE_GROUPS[g.age_group].toLowerCase()})`)
  $('#preview', d).innerHTML = `
    <h3>${esc(fileName)}</h3>
    <p>Confiram de qual coluna vem cada informação.</p>
    <div class="campos colunas">${FIELDS.map(([key, label]) => `<label>${label}<select data-col="${key}">${options(key)}</select></label>`).join('')}</div>
    ${warnings.map((w) => `<p class="alerta">${esc(w)}</p>`).join('')}
    <ul class="lista">${fresh
      .slice(0, SHOWN)
      .map((f) => `<li><span>${esc(f.name)}${f.party ? ' <small class="junto">Padrinhos</small>' : ''}<small>${f.guests.map(guestText).join(', ')}</small></span><small>${[f.phone || 'sem WhatsApp', f.origin].filter(Boolean).map(esc).join('<br>')}</small></li>`)
      .join('')}</ul>
    ${fresh.length > SHOWN ? `<p class="nota">Aparecem aqui ${SHOWN} de ${fresh.length} famílias. Todas serão importadas.</p>` : ''}
    <button type="button" class="btn" id="doImport" ${fresh.length ? '' : 'disabled'}>${fresh.length ? `Importar ${both(fresh)}` : 'Nenhuma família nova'}</button>`
  $('#preview', d).onchange = (e) => {
    if (e.target.dataset.col) preview(d, sheet, { ...map, [e.target.dataset.col]: +e.target.value }, fileName)
  }
  $('#doImport', d).onclick = () => save(d, fresh)
}

async function save(d, families) {
  const button = $('#doImport', d)
  button.disabled = true
  button.textContent = 'Importando...'
  // IDs criados aqui ligam cada pessoa à sua família sem depender da ordem de retorno do banco.
  const rows = families.map((f) => ({
    id: crypto.randomUUID(),
    wedding_id: W.id,
    name: f.name,
    head_name: f.head,
    phone: f.phone,
    origin: f.origin,
    is_wedding_party: f.party,
    people_count: f.guests.length,
  }))
  const guests = families.flatMap((f, i) => f.guests.map((g, position) => ({ ...g, position, family_id: rows[i].id })))
  let r = await sb.from('families').insert(rows)
  if (!r.error) {
    r = await sb.from('guests').insert(guests)
    // Sem as pessoas, as famílias ficariam vazias: desfaz a importação.
    if (r.error) await sb.from('families').delete().in('id', rows.map((x) => x.id))
  }
  if (r.error) {
    button.disabled = false
    button.textContent = 'Tentar de novo'
    return bad(r.error)
  }
  await log('guest', `Planilha importada: ${both(families)}.`)
  d.close()
  toast(`${count(families.length, 'família importada', 'famílias importadas')}.`)
  refresh()
}
