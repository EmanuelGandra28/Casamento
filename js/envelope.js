// Abertura: o envelope vira, o lacre se solta e o cartão com o Portal cresce até virar a página.
import { $ } from './base.js'
import { calm } from './cena.js'

const piece = (id, name) => `<img id="${id}" class="piece" alt="" src="fotos/envelope/${name}.webp">`
// O papel da mesa é um recorte só, espelhado para não mostrar emenda em telas largas.
const html = `<div id="open">
    <svg id="table" aria-hidden="true"><defs>
      <image id="t" href="fotos/envelope/mesa.webp" width="1230" height="2030"/>
      <pattern id="pt" width="2460" height="4060" patternUnits="userSpaceOnUse" patternTransform="scale(.5)">
        <use href="#t"/><use href="#t" transform="translate(2460) scale(-1 1)"/>
        <use href="#t" transform="translate(0 4060) scale(1 -1)"/><use href="#t" transform="translate(2460 4060) scale(-1 -1)"/>
      </pattern></defs><rect width="100%" height="100%" fill="url(#pt)"/></svg>
    <img id="flowers" alt="" src="fotos/envelope/flores.webp">
    <button id="env" disabled>
      <span id="shadow"></span>
      <span class="side" id="front">${piece('paper', 'frente')}<span class="who"></span><span class="names"></span></span>
      <span class="side" id="back">
        ${piece('inside', 'dentro')}${piece('flapB', 'aba-aberta')}
        <span id="card"><span class="photo"><picture><source media="(max-width: 760px)" srcset="fotos/portal-1400.webp"><img alt="" src="fotos/portal-2000.webp"></picture></span><span class="line"><span class="couple"></span><span class="date"></span></span></span>
        ${piece('pocket', 'bolso')}${piece('flapF', 'aba')}
      </span>
    </button>
    <p id="hint" role="status"></p>
  </div>`

const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const run = (el, frames, duration, easing = 'ease-in-out', extra) =>
  el.animate(frames, { duration, easing, fill: 'forwards', ...extra }).finished
const PORTAL = 2000 / 1335

// Mostra o envelope fechado. `done(animated)` roda quando ele sai da tela.
export function showEnvelope(done) {
  $('#app').insertAdjacentHTML('beforeend', html)
  const open = $('#open')
  const env = $('#env')
  const card = $('#card')
  document.body.classList.add('locked')

  const pictures = [...open.querySelectorAll('img'), $('#day')]
  const ready = Promise.all(pictures.map((i) => i.decode()))
  ready.then(
    () => open.classList.add('ready'),
    () => {},
  )

  let finished = false
  function leave(animated) {
    if (finished) return
    finished = true
    open.remove()
    document.body.classList.remove('locked')
    done(animated)
  }

  async function dismiss() {
    if (finished) return
    await run(open, { opacity: [1, 0] }, 300)
    leave(false)
  }

  // Escreve o nome quando o banco responde; antes disso o envelope não abre.
  async function address({ family, names, couple, date, label, hint, scene }) {
    // Se uma foto do envelope não carregar, a página abre sem ele.
    try {
      await Promise.race([ready, wait(10000).then(() => Promise.reject(new Error('fotos')))])
    } catch {
      return dismiss()
    }
    await Promise.race([document.fonts.load('40px "Pinyon Script"', family), wait(1500)])
    const who = $('.who', open)
    who.textContent = family
    $('.names', open).textContent = names
    $('.couple', open).textContent = couple
    $('.date', open).textContent = date
    who.style.setProperty('--fit', Math.min(1, (env.clientWidth * 0.86) / who.scrollWidth))
    env.setAttribute('aria-label', label)
    env.disabled = false
    $('#hint').textContent = hint
    env.onclick = () => {
      env.onclick = null
      play(scene)
    }
  }

  async function play(scene) {
    run($('#hint'), { opacity: [1, 0] }, 250)
    if (calm) return dismiss()
    const per = 'perspective(1500px) '
    const [front, back, flapF, flapB] = ['front', 'back', 'flapF', 'flapB'].map((id) => $('#' + id))
    const { vw, vh, day: d } = scene.layout

    // Vira
    run($('#shadow'), { opacity: [1, 0.35, 1] }, 900)
    await run(front, { transform: [per + 'rotateY(0) scale(1)', per + 'rotateY(90deg) scale(1.05)'] }, 420, 'ease-in')
    front.style.visibility = 'hidden'
    back.style.visibility = 'visible'
    await run(back, { transform: [per + 'rotateY(-90deg) scale(1.05)', per + 'rotateY(0) scale(1)'] }, 520, 'cubic-bezier(.2,.7,.3,1)')
    back.getAnimations().forEach((a) => a.cancel())
    await wait(380)

    // Abre a aba
    await run(flapF, { transform: [per + 'rotateX(0)', per + 'rotateX(90deg)'], filter: ['brightness(1)', 'brightness(.8)'] }, 430, 'cubic-bezier(.6,0,.9,.6)')
    flapF.style.visibility = 'hidden'
    flapB.style.visibility = 'visible'
    await run(flapB, { transform: [per + 'rotateX(90deg)', per + 'rotateX(180deg)'], filter: ['brightness(.8)', 'brightness(1)'] }, 480, 'cubic-bezier(.1,.5,.3,1)')

    // O cartão sobe e fica
    const height = env.clientHeight
    const up = height * 0.86
    env.animate({ translate: ['0 0', `0 ${height * 0.36}px`] }, { duration: 900, easing: 'cubic-bezier(.3,0,.2,1)', fill: 'forwards' })
    await run(card, { transform: ['none', `translateY(${-up}px)`] }, 900, 'cubic-bezier(.3,0,.2,1)')
    const middle = vh * 0.5 - (env.getBoundingClientRect().top + height * 0.5)
    for (const el of [$('#inside'), flapB, $('#pocket'), $('#shadow')])
      run(el, { translate: ['0 0', `0 ${vh * 1.4}px`] }, 900, 'cubic-bezier(.6,0,.9,.5)')
    run($('#flowers'), { opacity: [1, 0] }, 700)
    await run(card, { transform: [`translateY(${-up}px)`, `translateY(${middle}px) scale(1.06)`] }, 900, 'cubic-bezier(.4,0,.2,1)')
    await wait(260)

    // A foto do cartão cresce até virar a página
    const sceneEl = $('#scene')
    const day = $('#day')
    const c = $('.photo', card).getBoundingClientRect()
    const h0 = Math.max(c.height, c.width / PORTAL)
    const w0 = h0 * PORTAL
    const l0 = c.left - (w0 - c.width) / 2
    const t0 = c.top - (h0 - c.height) / 2
    const grow = 'cubic-bezier(.7,0,.15,1)'
    sceneEl.style.zIndex = 30
    $('#shade').style.opacity = 0
    run(card, { opacity: [1, 0] }, 500, 'ease-in', { delay: 200 })
    await Promise.all([
      run(sceneEl, { clipPath: [`inset(${c.top}px ${vw - c.right}px ${vh - c.bottom}px ${c.left}px)`, 'inset(0 0 0 0)'] }, 1200, grow),
      run(day, { transform: [`translate(${l0 - d.l}px, ${t0 - d.t}px) scale(${w0 / d.w})`, 'none'] }, 1200, grow),
    ])
    for (const el of [sceneEl, day]) el.getAnimations().forEach((a) => a.cancel())
    sceneEl.style.zIndex = ''
    leave(true)
  }

  return { address, dismiss }
}
