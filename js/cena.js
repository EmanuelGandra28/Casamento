// Fotos fixas ao fundo: o Portal, a passagem por baixo dele até o altar e o céu do final.
import { $, clockText } from './base.js'

export const calm = matchMedia('(prefers-reduced-motion: reduce)').matches
const clamp = (v, a, b) => Math.min(b, Math.max(a, v))
const ease = (t) => t * t * (3 - 2 * t)

export const sceneHtml = `<div id="scene" aria-hidden="true">
    <picture><source media="(max-width: 760px)" srcset="fotos/portal-1400.webp"><img id="day" alt="" src="fotos/portal-2000.webp" fetchpriority="high"></picture>
    <div id="through"><img id="gold" alt=""></div>
    <img id="night" alt="">
    <div id="shade"></div><div id="shade2"></div>
  </div>
  <div id="clock" aria-hidden="true" hidden></div>`

// Medidas em fração de cada foto.
// PASS: vão do Portal por onde a pessoa atravessa. ROCK: topo da Pedra Azul e altura dela.
const PORTAL = 2000 / 1335
const SKY = 1.5
const PASS = [0.768, 0.545]
const ROCK = [0.29, 0.433, 0.24]
const END_OF_DAY = 22 * 60

// `ceremony`: horário da cerimônia em minutos, ou null para esconder o relógio.
export function mountScene(ceremony) {
  const scene = $('#scene')
  const [day, gold, through, night, shade, shade2, clock] = ['day', 'gold', 'through', 'night', 'shade', 'shade2', 'clock'].map((id) => $('#' + id))
  const small = matchMedia('(max-width: 760px)').matches
  const stop = new AbortController()
  const layout = {}

  function place() {
    const vw = scene.clientWidth
    const vh = scene.clientHeight
    const tall = vw < vh
    // No computador o Portal ocupa a largura; no celular, a tela mostra o recorte da passagem.
    const h = tall ? Math.max(0.76 * vh, vw / PORTAL) : Math.max(vw / PORTAL, 0.9 * vh)
    const w = h * PORTAL
    const l = tall ? clamp(0.72 * vw - PASS[0] * w, vw - w, 0) : (vw - w) / 2
    const t = Math.max(vh - h, 0.1 * vh)
    // O céu começa perto, na ponta da pedra, e recua até a foto inteira.
    const nearH = (0.56 * vh) / ROCK[2]
    const nearW = nearH * SKY
    const farH = Math.max(vh, vw / SKY) * 1.02
    const farW = farH * SKY
    Object.assign(layout, {
      vw,
      vh,
      px: l + PASS[0] * w,
      py: t + PASS[1] * h,
      day: { l, t, w, h },
      near: { l: (tall ? 0.4 : 0.3) * vw - ROCK[0] * nearW, t: 0.12 * vh - ROCK[1] * nearH, w: nearW },
      far: { l: clamp(vw * 0.5 - farW * (tall ? 0.52 : 0.5), vw - farW, 0), t: (vh - farH) / 2, w: farW, h: farH },
    })
    for (const [el, b] of [[day, layout.day], [night, layout.far]])
      Object.assign(el.style, { left: b.l + 'px', top: b.t + 'px', width: b.w + 'px', height: b.h + 'px' })
    through.style.setProperty('--px', layout.px + 'px')
    through.style.setProperty('--py', layout.py + 'px')
  }

  function paint() {
    const [arrival, rsvp, gifts, end, a, b] = ['#dia', '#presenca', '#presentes', '#fim', '.hero .a', '.hero .b'].map((s) => $(s))
    if (!end) return
    const y = scrollY
    const { vw, vh, px, py, near, far } = layout
    const progress = clamp((y - 0.12 * vh) / (1.05 * vh), 0, 1)
    const g = calm ? (progress > 0.5 ? 1 : 0) : progress
    const inNight = y > rsvp.offsetTop

    // A foto cresce em torno do vão; o altar aparece lá dentro e chega mais perto até ocupar a tela.
    const e = ease(g)
    const zoom = 1 + 3 * e
    const spread = 1 + 9 * ease(clamp((g - 0.55) / 0.42, 0, 1))
    const altar = 0.42 + 0.66 * e
    const feather = 14 * clamp((0.95 - e) / 0.5, 0, 1)
    day.style.transform = g ? `translate(${(px - layout.day.l) * (1 - zoom)}px, ${(py - layout.day.t) * (1 - zoom)}px) scale(${zoom})` : ''
    day.style.opacity = inNight || g === 1 ? 0 : 1
    through.style.opacity = inNight ? 0 : clamp((g - 0.1) / 0.25, 0, 1)
    through.style.maskImage = g === 1 ? 'none' : ''
    through.style.setProperty('--rx', 0.078 * layout.day.w * zoom * spread + 'px')
    through.style.setProperty('--ry', 0.105 * layout.day.h * zoom * spread + 'px')
    const cx = vw / 2 + (px - vw / 2) * (1 - e)
    const cy = vh / 2 + (py - vh / 2) * (1 - e)
    gold.style.transform = `translate(${cx - (altar * vw) / 2}px, ${cy - (altar * vh) / 2}px) scale(${altar})`
    gold.style.maskImage =
      feather && g
        ? `linear-gradient(90deg, transparent, #000 ${feather}%, #000 ${100 - feather}%, transparent), linear-gradient(transparent, #000 ${feather}%, #000 ${100 - feather}%, transparent)`
        : 'none'
    shade.style.opacity = inNight ? 1 : clamp(1 - g / 0.4, 0, 1)
    shade2.style.opacity = inNight ? 0 : clamp((g - 0.6) / 0.4, 0, 1)
    a.style.opacity = clamp(1 - (y - 0.08 * vh) / (0.3 * vh), 0, 1)
    a.inert = y > 0.4 * vh
    // Sai antes de subir para cima das flores brancas, onde não daria para ler.
    b.style.opacity = clamp(Math.min((y - 0.85 * vh) / (0.3 * vh), (1.85 * vh - y) / (0.2 * vh)), 0, 1)

    const n = ease(clamp((y - end.offsetTop + 0.5 * vh) / (1.7 * vh), 0, 1))
    const mix = (from, to) => from * (1 - n) + to * n
    night.style.opacity = inNight ? 1 : 0
    night.style.transform = calm ? '' : `translate(${mix(near.l, far.l) - far.l}px, ${mix(near.t, far.t) - far.t}px) scale(${mix(near.w / far.w, 1)})`

    if (clock.hidden) return
    const left = END_OF_DAY - ceremony
    const stops = [
      [0, ceremony - 60],
      [1.17 * vh, ceremony],
      [arrival.offsetTop - 0.4 * vh, ceremony],
      [rsvp.offsetTop - vh, ceremony + 0.29 * left],
      [rsvp.offsetTop, ceremony + 0.42 * left],
      [gifts.offsetTop, ceremony + 0.58 * left],
      [end.offsetTop, ceremony + 0.75 * left],
      [end.offsetTop + 1.5 * vh, END_OF_DAY],
    ]
    let minutes = stops[0][1]
    for (let i = 1; i < stops.length; i++) {
      const [from, m0] = stops[i - 1]
      const [to, m1] = stops[i]
      if (y >= from) minutes = m0 + (m1 - m0) * clamp((y - from) / (to - from || 1), 0, 1)
    }
    clock.textContent = clockText(Math.round(minutes))
  }

  let frame
  const ask = () => {
    frame ??= requestAnimationFrame(() => {
      frame = null
      paint()
    })
  }
  addEventListener('scroll', ask, { passive: true, signal: stop.signal })
  addEventListener('resize', () => (place(), ask()), { signal: stop.signal })

  // O altar vem logo depois da abertura; o céu, só quando a pessoa chega perto dele.
  function loadRest() {
    if (stop.signal.aborted) return
    gold.src ||= `fotos/corredor-${small ? 900 : 1280}.webp`
    const near = new IntersectionObserver(
      (entries) => {
        if (!entries.some((x) => x.isIntersecting)) return
        near.disconnect()
        night.src = `fotos/ceu-${small ? 1600 : 2560}.webp`
      },
      { rootMargin: '150% 0px' },
    )
    near.observe($('#presenca'))
    stop.signal.addEventListener('abort', () => near.disconnect())
  }

  const showClock = (visible) => (clock.hidden = !visible || ceremony === null || ceremony >= END_OF_DAY)

  place()
  paint()
  return { layout, paint, place, loadRest, showClock, stop: () => stop.abort() }
}
