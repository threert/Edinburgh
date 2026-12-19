const $ = (selector) => document.querySelector(selector)
const root = document.documentElement
const language = $('#language')
const words = Array.from(document.querySelectorAll('[data-zh]'), (el) => [el, el.textContent])
const modes = Array.from(document.querySelectorAll('#modes button'))
const comparison = $('.compare')
const divider = $('.compare input')
const shots = [
  {
    files: ['webview', 'native'],
    en: ['WKWebView', 'ThreeRT · RT on', 'The same walk in a WebGPU WebView and native ThreeRT. Exposure and temporal reconstruction also differ between renderers.'],
    zh: ['普通 WebView', 'ThreeRT · 光追开', '同一路线、同一时刻，分别由 WKWebView 和原生 ThreeRT 渲染。两端的曝光和时序重建也有差别。'],
  },
  {
    files: ['rt-off', 'rt-on'],
    en: ['RT off', 'RT on', 'Both frames use native ThreeRT. Look at the shelter of the passage, light on the armour and reflections across the street.'],
    zh: ['光追关', '光追开', '同一台机器上的原生 ThreeRT，只切换光追。留意拱廊的明暗层次、肩甲的受光和街对面的倒影。'],
  },
  {
    files: ['lamps-off', 'lamps-on'],
    en: ['Lights off', 'Lights on', 'Night in native ThreeRT, with ray tracing on. The lamps and windows change together. Look at the light on the steps and the wet paving.'],
    zh: ['街灯关', '街灯开', '原生 ThreeRT，保持光追开启。街灯和窗灯同时点亮，观察石阶和湿路面上光线的变化。'],
  },
]
let mode = 0
let locale = navigator.language
try { locale = localStorage.getItem('language') || locale } catch {}
let zh = locale.startsWith('zh')

function slide() {
  const value = divider.valueAsNumber
  comparison.style.setProperty('--split', value + '%')
  $('#before').hidden = value < 18
  $('#after').hidden = value > 82
  divider.setAttribute('aria-valuetext', $('#before').textContent + ' ' + value + '%, ' + $('#after').textContent + ' ' + (100 - value) + '%')
}

function select(index) {
  mode = index
  const shot = shots[mode]
  const [left, right, caption] = zh ? shot.zh : shot.en
  for (const [i, button] of modes.entries()) button.setAttribute('aria-pressed', String(i === mode))
  $('#left').src = '/media/' + shot.files[0] + '.webp'
  $('#right').src = '/media/' + shot.files[1] + '.webp'
  $('#before').textContent = $('#left').alt = left
  $('#after').textContent = $('#right').alt = right
  $('#caption').textContent = caption
  slide()
}

function translate() {
  root.lang = zh ? 'zh-Hans' : 'en'
  document.title = zh ? 'EdinburghRT · 雨后爱丁堡' : 'EdinburghRT · After the Rain'
  language.lang = zh ? 'en' : 'zh-Hans'
  language.textContent = zh ? 'EN' : '中文'
  for (const [el, en] of words) el.textContent = zh ? el.dataset.zh : en
  divider.setAttribute('aria-label', zh ? '左右拖动对比画面' : 'Image comparison divider')
  $('#close').setAttribute('aria-label', zh ? '关闭短片' : 'Close film')
  select(mode)
}
language.addEventListener('click', () => {
  zh = !zh
  try { localStorage.setItem('language', zh ? 'zh' : 'en') } catch {}
  translate()
})
for (const [i, button] of modes.entries()) button.addEventListener('click', () => select(i))
divider.addEventListener('input', slide)
translate()

const film = $('#film')
const video = film.querySelector('video')
function openFilm(play) {
  if (!film.open) film.showModal()
  if (play) video.play().catch(() => {}) // The player retains native playback controls.
}
$('#watch').addEventListener('click', () => openFilm(true))
$('#close').addEventListener('click', () => film.close())
film.addEventListener('click', (event) => { if (event.target === film) film.close() })
film.addEventListener('close', () => {
  video.pause()
  if (location.hash === '#film') history.replaceState(null, '', location.pathname + location.search)
})
function followAnchor() {
  if (location.hash === '#film') openFilm(false)
  if (location.hash === '#credits') $('#credits').open = true
}
window.addEventListener('hashchange', followAnchor)
followAnchor()

if (!navigator.gpu) root.classList.add('unsupported')
$('a[href^="threert:"]').addEventListener('click', () => {
  root.classList.remove('missed')
  let left = false
  const away = () => { left = true }
  addEventListener('blur', away, { once: true })
  document.addEventListener('visibilitychange', away, { once: true })
  setTimeout(() => {
    removeEventListener('blur', away)
    document.removeEventListener('visibilitychange', away)
    if (!left && document.hasFocus()) root.classList.add('missed')
  }, 1600)
})
