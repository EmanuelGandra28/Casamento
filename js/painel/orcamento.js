// Orçamento: quanto já foi pago, quanto falta e quanto sobra do teto. Só os noivos veem.
import { $, W, bad, cash, esc, safeUrl, sb, toast } from '../base.js'
import { ask, formWindow, icon, must, onSave, refresh } from './casca.js'
import {
  B, BUDGET_CATEGORIES, V, budgetLeft, budgetOver, budgetStatus, budgetTotals, categoryTotals, dueText, log, sortBudget,
} from './dados.js'
import { exportAll } from './planilha.js'

function balance() {
  const cap = +V.budget_total || 0
  const { paid, left, committed, free } = budgetTotals(B, cap)
  const parts = [['vai', paid], ['resta', left], ['livre', Math.max(free || 0, 0)]].filter(([, v]) => v > 0)
  const figure = (title, value, name = '') => `<div><dt>${name ? `<i class="${name}"></i>` : ''}${title}</dt><dd class="${title === 'Acima do teto' ? 'p' : ''}">${cash(value)}</dd></div>`
  return `<section class="teto" aria-label="Resumo do orçamento">
    ${parts.length ? `<div class="barra" aria-hidden="true">${parts.map(([name, v]) => `<i class="${name}" style="flex: ${v}"></i>`).join('')}</div>` : ''}
    <dl>${figure('Pago', paid, 'vai')}${figure('A pagar', left, 'resta')}${
      free === null ? figure('Total', committed) : (free < 0 ? figure('Acima do teto', -free) : figure('Livre', free, 'livre')) + figure('Teto', cap)
    }</dl>
    <button type="button" class="link" id="cap">${cap ? 'Mudar o teto' : 'Definir um teto'}</button>
  </section>`
}

function bill(b) {
  const due = dueText(b)
  const over = budgetOver(b)
  const paid = budgetStatus(b) === 'paid'
  const about = [b.supplier, b.category].filter(Boolean).map(esc).join('. ')
  const link = safeUrl(b.link)
  return `<li class="conta">
    <span><button type="button" class="nome" data-edit="${b.id}">${esc(b.name)}</button>
      ${about ? `<small>${about}</small>` : ''}${b.notes ? `<small>${esc(b.notes)}</small>` : ''}
      ${link ? `<small><a href="${esc(link)}" target="_blank" rel="noopener">Abrir contrato</a></small>` : ''}</span>
    <span class="prev">${cash(b.amount)}<small>previsto</small></span>
    <span>${+b.contracted ? cash(b.contracted) : 'A contratar'}<small>${
      +b.contracted ? (over > 0 ? `<b class="p">${cash(over)} acima do previsto</b>` : 'contratado') : `<span class="so-celular">previsão de ${cash(b.amount)}</span>`
    }</small></span>
    <span class="venc">${paid ? 'Quitado' : `Falta ${cash(budgetLeft(b))}`}<small>${
      paid ? `${cash(b.amount_paid)} pagos` : `${due.urgent ? `<b class="p">${due.text}</b>` : due.text}${+b.amount_paid ? `<br>${cash(b.amount_paid)} pagos` : ''}`
    }</small></span>
  </li>`
}

function categories() {
  if (!B.length) return ''
  const difference = (v) => (v > 0 ? `<b class="p">${cash(v)} acima</b>` : v < 0 ? `${cash(-v)} abaixo` : '')
  return `<section class="categorias"><h2>Por categoria</h2>
    <table><thead><tr><th>Categoria</th><th>Previsto</th><th>Contratado</th><th>Pago</th><th>Diferença</th></tr></thead>
      <tbody>${categoryTotals(B)
        .map(
          (c) => `<tr><th>${esc(c.category)}</th><td data-t="Previsto">${cash(c.planned)}</td><td data-t="Contratado">${cash(c.contracted)}</td><td data-t="Pago">${cash(c.paid)}</td><td data-t="Diferença">${difference(c.over)}</td></tr>`,
        )
        .join('')}</tbody></table></section>`
}

function editCap() {
  const d = formWindow(`<h2>Teto do orçamento</h2>
    <p>O valor máximo que vocês querem gastar. O painel avisa quando as contas passarem dele.</p>
    <form class="campos" id="capForm">
      <label class="todo">Teto<input name="budget_total" type="number" inputmode="decimal" min="0" step="0.01" value="${+V.budget_total || ''}" placeholder="Vazio para não ter teto"></label>
      <div class="acts todo"><button type="submit" class="btn">Salvar teto</button></div>
    </form>`)
  onSave($('#capForm', d), async (data) => {
    must(await sb.from('wedding_private').upsert({ wedding_id: W.id, budget_total: +data.get('budget_total') || 0 }))
    d.close()
    toast('Teto salvo.')
    refresh()
  })
}

function editBill(b = {}) {
  const money = (name, label, value, more = '') =>
    `<label>${label}<input name="${name}" type="number" inputmode="decimal" min="0" step="0.01" value="${value}" ${more}></label>`
  const d = formWindow(`<h2>${b.id ? 'Editar conta' : 'Nova conta'}</h2>
    <form class="campos" id="bill">
      <label class="todo">Nome<input name="name" value="${esc(b.name)}" placeholder="Fotógrafo" required></label>
      <label>Fornecedor<input name="supplier" value="${esc(b.supplier)}"></label>
      <label>Categoria<input name="category" value="${esc(b.category)}" list="categories"></label>
      <datalist id="categories">${BUDGET_CATEGORIES.map((c) => `<option value="${esc(c)}">`).join('')}</datalist>
      ${money('amount', 'Valor previsto', b.amount ?? '', 'required')}
      ${money('contracted', 'Valor contratado', +b.contracted || '', 'placeholder="Depois de fechar"')}
      ${money('amount_paid', 'Já pago', +b.amount_paid || '', 'placeholder="0"')}
      <label>Próximo vencimento<input name="due_date" type="date" value="${b.due_date || ''}"></label>
      <label class="todo">Link do contrato ou do comprovante<input name="link" type="url" value="${esc(b.link)}" placeholder="https://..."></label>
      <label class="todo">Observações<textarea name="notes">${esc(b.notes)}</textarea></label>
      <div class="acts todo"><button type="submit" class="btn">Salvar conta</button>${b.id ? '<button type="button" class="link" id="remove">Excluir conta</button>' : ''}</div>
    </form>`)
  if (b.id) $('#remove', d).onclick = () => removeBill(b)
  onSave($('#bill', d), async (data) => {
    const row = {
      ...Object.fromEntries(data),
      amount: +data.get('amount') || 0,
      contracted: +data.get('contracted') || 0,
      amount_paid: +data.get('amount_paid') || 0,
      due_date: data.get('due_date') || null,
      wedding_id: W.id,
    }
    must(await sb.from('budget_items').upsert(b.id ? { ...row, id: b.id } : row))
    await log('payment', `${row.name}: conta ${b.id ? 'atualizada' : 'incluída'} no orçamento.`)
    d.close()
    toast('Conta salva.')
    refresh()
  })
}

async function removeBill(b) {
  if (!(await ask(`Excluir ${b.name}?`, 'Excluir conta', 'A conta sai do orçamento e não dá para desfazer.'))) return
  const r = await sb.from('budget_items').delete().eq('id', b.id)
  if (r.error) return bad(r.error)
  await log('payment', `${b.name}: conta excluída do orçamento.`)
  for (const d of document.querySelectorAll('dialog')) d.remove()
  toast('Conta excluída.')
  refresh()
}

export const orcamento = {
  title: 'Orçamento',
  icon: 'wallet',
  html: () => `<main>
    <div class="cab"><h1>Orçamento</h1>
      <button type="button" class="link" id="exportar">Exportar Excel</button>
      <button type="button" class="btn" id="nova">${icon('plus')}Nova conta</button></div>
    ${balance()}
    ${B.length ? `<ul class="contas">${sortBudget(B).map(bill).join('')}</ul>` : '<p class="nota">Cadastrem a primeira conta para acompanhar o que já foi pago e o que vai vencer.</p>'}
    ${categories()}
  </main>`,
  bind(el) {
    $('#exportar', el).onclick = () => exportAll().catch(bad)
    $('#nova', el).onclick = () => editBill()
    $('#cap', el).onclick = editCap
    el.querySelectorAll('[data-edit]').forEach((b) => (b.onclick = () => editBill(B.find((x) => x.id === b.dataset.edit))))
  },
}
