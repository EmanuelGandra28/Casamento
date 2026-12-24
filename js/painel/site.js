// "O site": o que os convidados veem. Cada aba é um formulário e salva só os próprios campos.
import { $, DAY_PHOTOS, PIX_KEY_TYPES, W, coupleName, esc, isHex, sb, set } from '../base.js'
import { icon, must, onSave, remember } from './casca.js'
import { P, log, plain } from './dados.js'

const field = (label, name, value, { type = 'text', all = false, more = '' } = {}) =>
  `<label class="${all ? 'todo' : ''}">${label}<input name="${name}" type="${type}" value="${esc(value)}" ${more}></label>`
const area = (label, name, value, hint = '') =>
  `<label class="todo">${label}<textarea name="${name}" placeholder="${esc(hint)}">${esc(value)}</textarea></label>`

// ---------- Programação ----------

const photoButton = (key) =>
  `${Object.hasOwn(DAY_PHOTOS, key) ? `<img alt="${DAY_PHOTOS[key][0]}" src="fotos/${key}-800.webp" style="object-position: ${DAY_PHOTOS[key][1]}">` : ''}<span>${Object.hasOwn(DAY_PHOTOS, key) ? 'Trocar foto' : 'Pôr uma foto'}</span>`

const moment = (x = {}) => `<li class="momento">
  <input type="hidden" name="photo" value="${esc(Object.hasOwn(DAY_PHOTOS, x.photo) ? x.photo : '')}">
  <button type="button" class="troca" aria-expanded="false">${photoButton(x.photo)}</button>
  <label>Horário<input name="time" value="${esc(x.time)}" placeholder="16h"></label>
  <label>Título<input name="title" value="${esc(x.title)}" placeholder="Cerimônia"></label>
  <label class="txt">Texto<textarea name="text" rows="2">${esc(x.text)}</textarea></label>
  <div class="mover">
    <button type="button" data-move="-1" aria-label="Subir">${icon('arrow-up')}</button>
    <button type="button" data-move="1" aria-label="Descer">${icon('arrow-down')}</button>
    <button type="button" class="tira" aria-label="Remover">${icon('trash')}</button>
  </div>
</li>`

function bindSchedule(form, changed) {
  const list = $('.momentos', form)
  const close = () => {
    $('.opcoes', form)?.remove()
    list.querySelectorAll('.troca').forEach((b) => b.setAttribute('aria-expanded', false))
  }
  $('#addMoment', form).onclick = () => {
    list.insertAdjacentHTML('beforeend', moment())
    $('[name=time]', list.lastElementChild).focus()
    changed()
  }
  list.onclick = (e) => {
    const row = e.target.closest('.momento')
    const b = e.target.closest('button')
    if (!b) return
    if (b.classList.contains('troca')) {
      const open = b.getAttribute('aria-expanded') === 'true'
      close()
      if (open) return
      b.setAttribute('aria-expanded', true)
      const now = $('[name=photo]', row).value
      row.insertAdjacentHTML(
        'beforeend',
        `<div class="opcoes" role="group" aria-label="Foto do momento">${['', ...Object.keys(DAY_PHOTOS)]
          .map((key) => `<button type="button" data-photo="${key}" aria-pressed="${key === now}">${key ? `<img alt="${DAY_PHOTOS[key][0]}" src="fotos/${key}-800.webp">` : 'Sem foto'}</button>`)
          .join('')}</div>`,
      )
      return
    }
    if ('photo' in b.dataset) {
      $('[name=photo]', row).value = b.dataset.photo
      $('.troca', row).innerHTML = photoButton(b.dataset.photo)
      close()
      $('.troca', row).focus()
    } else if (b.dataset.move) {
      const other = +b.dataset.move < 0 ? row.previousElementSibling : row.nextElementSibling
      if (!other) return
      other[+b.dataset.move < 0 ? 'before' : 'after'](row)
      b.focus()
    } else row.remove()
    changed()
  }
}

// ---------- Informações ----------

const FAQ = [
  'Posso levar crianças?',
  'Onde ficar?',
  'Tem estacionamento no local?',
  'Que horas devo chegar?',
  'Até quando posso confirmar presença?',
  'Como funciona a lista de presentes?',
]

const question = (x = {}) => `<li class="pergunta">
  <label>Pergunta<input name="faq_q" value="${esc(x.q)}"></label>
  <label>Resposta<textarea name="faq_a">${esc(x.a)}</textarea></label>
  <button type="button" class="tira" aria-label="Remover pergunta">${icon('trash')}</button>
</li>`

const color = (name, value) =>
  `<span class="cor"><input type="color" name="${name}" value="${esc(value)}" aria-label="Cor"><button type="button" class="tira" aria-label="Remover cor">${icon('x')}</button></span>`
const colors = (label, name) => `<fieldset><legend>${label}</legend>
  <div class="cores">${(W[name] || []).filter(isHex).map((c) => color(name, c)).join('')}<button type="button" class="link" data-color="${name}">Adicionar cor</button></div></fieldset>`

function bindInfo(form, changed) {
  const list = $('.perguntas', form)
  $('#addFaq', form).onclick = () => {
    list.insertAdjacentHTML('beforeend', question())
    $('input', list.lastElementChild).focus()
    changed()
  }
  $('#suggest', form).onclick = () => {
    const current = [...form.querySelectorAll('[name=faq_q]')].map((i) => plain(i.value))
    const missing = FAQ.filter((q) => !current.includes(plain(q)))
    list.insertAdjacentHTML('beforeend', missing.map((q) => question({ q })).join(''))
    $('#suggest', form).hidden = true
    if (missing.length) changed()
  }
  form.onclick = (e) => {
    const add = e.target.closest('[data-color]')
    const remove = e.target.closest('.tira')
    if (add) add.insertAdjacentHTML('beforebegin', color(add.dataset.color, '#8a9a7b'))
    if (remove) remove.closest('.pergunta, .cor').remove()
    if (add || remove) changed()
  }
}

// ---------- Abas ----------

const saveWedding = async (values) => set({ W: must(await sb.from('weddings').update(values).eq('id', W.id).select().single()) })
const values = (data, names) => Object.fromEntries(names.map((n) => [n, String(data.get(n) || '').trim()]))

const TABS = {
  programacao: {
    title: 'Programação',
    html: () => `<ul class="momentos">${(W.schedule || []).map(moment).join('')}</ul>
      <button type="button" class="link" id="addMoment">Adicionar momento</button>`,
    bind: bindSchedule,
    save(data, form) {
      const read = (row, name) => $(`[name=${name}]`, row).value.trim()
      const schedule = [...form.querySelectorAll('.momento')]
        .map((row) => ({ time: read(row, 'time'), title: read(row, 'title'), text: read(row, 'text'), photo: read(row, 'photo') }))
        .filter((x) => x.time || x.title)
      return saveWedding({ schedule })
    },
  },
  casamento: {
    title: 'Casamento',
    html: () => `<div class="campos">
      ${field('Nome da noiva', 'bride', W.bride, { more: 'required' })}
      ${field('Nome do noivo', 'groom', W.groom, { more: 'required' })}
      ${field('Data', 'event_date', W.event_date, { type: 'date' })}
      ${field('Horário da cerimônia', 'event_time', W.event_time?.slice(0, 5), { type: 'time' })}
      ${field('Local', 'location', W.location, { more: 'placeholder="Rancho Mineiro"' })}
      ${field('Prazo para confirmar presença', 'rsvp_deadline', W.rsvp_deadline, { type: 'date' })}
      ${field('Endereço, usado no mapa e nas rotas', 'address', W.address, { all: true, more: 'placeholder="Rua, número, bairro, cidade"' })}
      <p class="nota todo">Se o horário mudar, ajustem também a aba Programação.</p></div>`,
    async save(data) {
      await saveWedding({
        ...values(data, ['bride', 'groom', 'location', 'address']),
        // Data e hora vazias precisam ir como null para o Postgres.
        event_date: data.get('event_date') || null,
        event_time: data.get('event_time') || null,
        rsvp_deadline: data.get('rsvp_deadline') || null,
      })
      $('#topo strong').textContent = coupleName()
    },
  },
  informacoes: {
    title: 'Informações',
    html: () => `<div class="campos">
      ${area('Como chegar', 'arrival_notes', W.arrival_notes, 'Estacionamento, entrada, ponto de referência')}
      ${area('Traje', 'dress_code', W.dress_code, 'Esporte fino. A cerimônia é ao ar livre, à tarde.')}
      ${colors('Cores sugeridas', 'dress_palette')}${colors('Cores a evitar', 'dress_avoid')}
      ${area('Dicas de roupa', 'dress_tips', W.dress_tips, 'No gramado, prefiram salto grosso ou sapatilha.')}</div>
      <h2>Dúvidas</h2>
      <ul class="perguntas">${(W.faq || []).map(question).join('')}</ul>
      <div class="acts"><button type="button" class="link" id="addFaq">Adicionar pergunta</button><button type="button" class="link" id="suggest">Sugerir perguntas comuns</button></div>`,
    bind: bindInfo,
    save(data) {
      const answers = data.getAll('faq_a')
      return saveWedding({
        ...values(data, ['arrival_notes', 'dress_code', 'dress_tips']),
        dress_palette: data.getAll('dress_palette'),
        dress_avoid: data.getAll('dress_avoid'),
        faq: data.getAll('faq_q').map((q, i) => ({ q: q.trim(), a: answers[i].trim() })).filter((x) => x.q),
      })
    },
  },
  pix: {
    title: 'Presentes e Pix',
    html: () => `<p class="nota">Os convidados veem a chave e o nome do recebedor quando dão um presente por Pix.</p>
      <div class="campos">
      <label>Tipo de chave<select name="pix_key_type">${Object.entries(PIX_KEY_TYPES)
        .map(([k, label]) => `<option value="${k}" ${W.pix_key_type === k ? 'selected' : ''}>${label}</option>`)
        .join('')}</select></label>
      ${field('Chave Pix', 'pix_key', W.pix_key)}
      ${field('Nome do recebedor, como no banco', 'pix_name', W.pix_name, { more: 'maxlength="25"' })}
      ${field('Cidade do recebedor', 'pix_city', W.pix_city, { more: 'maxlength="15"' })}</div>`,
    save: (data) => saveWedding(values(data, ['pix_key_type', 'pix_key', 'pix_name', 'pix_city'])),
  },
  padrinhos: {
    title: 'Padrinhos',
    html: () => `<p class="nota">Só as famílias marcadas como padrinhos veem isto, pelo link do convite.</p>
      <div class="campos">${area('Recado', 'message', P.message)}${area('Traje', 'dress_code', P.dress_code)}${area('Horário e local de chegada', 'arrival', P.arrival)}${area('Ensaio', 'rehearsal', P.rehearsal)}</div>`,
    async save(data) {
      const party = values(data, ['message', 'dress_code', 'arrival', 'rehearsal'])
      must(await sb.from('wedding_party_info').upsert({ wedding_id: W.id, ...party }))
      Object.assign(P, party)
    },
  },
}

const unsaved = new Set()

export const site = {
  title: 'O site',
  icon: 'browser',
  dirty: () => unsaved.size > 0,
  html() {
    unsaved.clear()
    return `<main>
      <div class="cab"><h1>O site</h1></div>
      <p class="nota">O que vocês mudarem aqui aparece para os convidados assim que salvarem.</p>
      <div class="guias" role="tablist" aria-label="Partes do site">${Object.entries(TABS)
        .map(([key, t]) => `<button type="button" role="tab" id="t-${key}" aria-controls="g-${key}">${t.title}<span class="aviso-aba" hidden>não salvo</span></button>`)
        .join('')}</div>
      ${Object.entries(TABS)
        .map(
          ([key, t]) => `<form class="guia" role="tabpanel" id="g-${key}" aria-labelledby="t-${key}">${t.html()}
            <div class="salvar"><button type="submit" class="btn">Salvar</button><span role="status"></span></div></form>`,
        )
        .join('')}
    </main>`
  },
  bind(el, state) {
    const open = (key) => {
      for (const k of Object.keys(TABS)) {
        $('#g-' + k, el).hidden = k !== key
        $('#t-' + k, el).setAttribute('aria-selected', k === key)
        $('#t-' + k, el).tabIndex = k === key ? 0 : -1
      }
      $('#t-' + key, el).scrollIntoView({ block: 'nearest', inline: 'nearest' })
    }
    const mark = (key, on) => {
      unsaved[on ? 'add' : 'delete'](key)
      $('.aviso-aba', $('#t-' + key, el)).hidden = !on
    }
    const keys = Object.keys(TABS)
    $('.guias', el).onclick = (e) => {
      const b = e.target.closest('[role=tab]')
      if (!b) return
      open(b.id.slice(2))
      remember({ filtro: b.id.slice(2) })
    }
    $('.guias', el).onkeydown = (e) => {
      const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key]
      if (!step) return
      const at = keys.indexOf(e.target.closest('[role=tab]').id.slice(2))
      const next = $('#t-' + keys[(at + step + keys.length) % keys.length], el)
      next.click()
      next.focus()
    }
    for (const [key, tab] of Object.entries(TABS)) {
      const form = $('#g-' + key, el)
      const status = $('[role=status]', form)
      const changed = () => {
        mark(key, true)
        status.textContent = ''
      }
      form.oninput = changed
      tab.bind?.(form, changed)
      onSave(form, async (data) => {
        await tab.save(data, form)
        mark(key, false)
        status.textContent = 'Salvo. Os convidados já veem a mudança.'
        await log('settings', `O site foi atualizado: ${tab.title}.`)
      })
    }
    open(TABS[state.filtro] ? state.filtro : 'programacao')
  },
}
