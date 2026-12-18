import minutes from './times.js'

const select = selector => document.querySelector(selector)
const query = new URLSearchParams(location.search)
const zh = (query.get('lang') || navigator.language).toLowerCase().startsWith('zh')
const text = (en, cn) => zh ? cn : en
document.documentElement.lang = text('en', 'zh-CN')
if (zh) {
  document.title = '皇家一英里 · 日暮到月夜 · EdinburghRT'
  document.querySelectorAll('[data-zh]').forEach(el => { el.textContent = el.dataset.zh })
  document.querySelectorAll('[data-label]').forEach(el => el.setAttribute('aria-label', el.dataset.label))
}
document.querySelectorAll('button[aria-label]').forEach(el => { el.title = el.getAttribute('aria-label') })

const stage = select('#stage')
const time = select('#time')
const play = select('#play')
const walk = select('#walk')
const walkURL = walk.getAttribute('href')
const split = select('#seam input')
const compare = select('#compare')
const skies = [...document.querySelectorAll('[data-sky]')]
const views = [...document.querySelectorAll('[data-view]')]
const name = weather => skies.find(b => b.dataset.sky === weather).textContent.trim()
const options = skies.map(b => b.dataset.sky)
const fps = 30
const end = minutes.length - 1
time.max = end

function initialFrame() {
  const match = /^(\d{1,2}):([0-5]\d)$/.exec(query.get('time'))
  if (!match) return 0
  const minute = Number(match[1]) * 60 + Number(match[2])
  return minutes.reduce((nearest, m, i) =>
    Math.abs(m - minute) < Math.abs(minutes[nearest] - minute) ? i : nearest, 0)
}

let sky = options.includes(query.get('scene')) ? query.get('scene') : 'gold'
let view = query.get('view') === '7' ? '7' : '4'
let other = query.get('compare')
if (!options.includes(other) || other === sky) other = null
let frame = initialFrame()
let playing = frame !== end && query.get('paused') !== '1' && !matchMedia('(prefers-reduced-motion: reduce)').matches
const clips = new Map()
let wanted = []
let pending = false
let loading
let animation

function showTime(i) {
  frame = i
  time.value = i
  const pad = n => String(n).padStart(2, '0')
  const label = pad(Math.floor(minutes[i] / 60)) + ':' + pad(minutes[i] % 60)
  select('#clock').value = label
  time.setAttribute('aria-valuetext', label)
  const params = new URLSearchParams({ view, scene: sky, time: label, lang: text('en', 'zh') })
  walk.href = walkURL + '?' + params
}

function controls() {
  for (const b of skies) b.setAttribute('aria-pressed', b.dataset.sky === sky)
  for (const b of views) b.setAttribute('aria-pressed', b.dataset.view === view)
  compare.setAttribute('aria-pressed', !!other)
  compare.title = text('Compare the weather (C)', '左右对照天气 (C)')
  walk.title = text('Continue in the WebGPU walk (about 190 MB)', '进入同一时刻的 WebGPU 漫游（约 190 MB）')
  play.title = playing ? text('Pause', '暂停') : frame === end ? text('Replay', '重播') : text('Play', '播放')
  play.setAttribute('aria-label', play.title)
  select('#mark').setAttribute('d', playing ? 'M6 5h4v14H6Zm8 0h4v14h-4Z' : 'M8 5v14l11-7Z')
}

function notice(message, retry = false) {
  select('#notice').hidden = !message
  select('#notice span').textContent = message
  select('#retry').hidden = !retry
}

function video(weather) {
  const key = weather + view
  if (clips.has(key)) return clips.get(key)
  const v = document.createElement('video')
  v.playsInline = v.muted = v.defaultMuted = v.hidden = true
  v.disablePictureInPicture = true
  v.preload = 'auto'
  v.dataset.view = view
  v.dataset.clip = key
  for (const event of ['loadedmetadata', 'loadeddata', 'seeked', 'canplay', 'error'])
    v.addEventListener(event, present)
  v.src = 'film/' + key + '.mp4'
  select('#films').append(v)
  clips.set(key, v)
  return v
}

function pause() {
  cancelAnimationFrame(animation)
  for (const clip of wanted) clip.pause()
}

function tick() {
  const [main, reference] = wanted
  const i = Math.min(end, Math.floor(main.currentTime * fps + 0.001))
  if (frame !== i) showTime(i)
  if (main.ended || i === end || (main.paused && !main.seeking)) {
    playing = false
    pause()
    controls()
    return
  }
  if (reference && !reference.seeking && Math.abs(main.currentTime - reference.currentTime) > 2 / fps)
    reference.currentTime = main.currentTime
  animation = requestAnimationFrame(tick)
}

// Keep the previous image on screen while the next shot decodes. Every
// callback checks the current selection, including after a rapid scrub.
function present() {
  if (!pending) return
  if (wanted.some(v => v.error)) {
    clearTimeout(loading)
    notice(text('Could not load this view.', '这个角度暂时无法载入。'), true)
    return
  }
  let ready = true
  for (const v of wanted) {
    if (v.readyState >= 1 && Math.floor(v.currentTime * fps + 0.001) !== frame)
      v.currentTime = (frame + 0.1) / fps
    if (v.readyState < 2 || v.seeking) ready = false
  }
  if (!ready) return
  pending = false
  clearTimeout(loading)
  notice('')
  for (const v of clips.values()) {
    v.hidden = !wanted.includes(v)
    v.dataset.side = v === wanted[1] ? 'right' : 'left'
  }
  select('#seam').hidden = select('.pair').hidden = !other
  if (other) {
    select('#left').textContent = name(sky)
    select('#right').textContent = name(other)
  }
  if (!playing) return

  const current = wanted
  Promise.all(current.map(v => v.play())).catch(() => {
    if (current !== wanted) return
    playing = false
    pause()
    controls()
  })
  animation = requestAnimationFrame(tick)
}

function show() {
  pause()
  wanted = other ? [video(sky), video(other)] : [video(sky)]
  pending = true
  showTime(frame)
  controls()
  clearTimeout(loading)
  loading = setTimeout(() => notice(text('Loading the street…', '正在载入街景…')), 350)
  present()
}

select('#retry').onclick = () => {
  for (const v of wanted) if (v.error) {
    clips.delete(v.dataset.clip)
    v.remove()
  }
  notice('')
  show()
}
function seek(i) {
  frame = Math.max(0, Math.min(end, i))
  playing = false
  show()
}
function choose(weather) {
  if (other === weather) other = sky
  sky = weather
  show()
}
function next(weather) {
  return options[(options.indexOf(weather) + 1) % options.length]
}
for (const b of skies) b.onclick = () => choose(b.dataset.sky)
for (const b of views) b.onclick = () => {
  view = b.dataset.view
  show()
}
time.oninput = () => seek(time.valueAsNumber)
split.oninput = () => stage.style.setProperty('--split', split.value + '%')
if (query.has('split')) {
  split.value = query.get('split')
  split.oninput()
}
compare.onclick = () => {
  other = other ? null : sky === 'gold' ? 'rain' : 'gold'
  show()
}
select('#right').onclick = () => {
  other = next(other)
  if (other === sky) other = next(other)
  show()
}
play.onclick = () => {
  playing = !playing
  if (playing && frame === end) frame = 0
  show()
}
function hide() {
  stage.classList.toggle('clean')
}
select('#hide').onclick = hide
stage.onclick = event => {
  if (event.target === stage || event.target.id === 'films' || (event.target === split && stage.classList.contains('clean'))) hide()
}
const full = select('#full')
full.hidden = !document.fullscreenEnabled
full.onclick = () => {
  const action = document.fullscreenElement ? document.exitFullscreen() : stage.requestFullscreen()
  action.catch(() => { full.hidden = true })
}
document.addEventListener('keydown', event => {
  if (event.ctrlKey || event.metaKey || event.altKey) return
  const key = event.key.toLowerCase()
  if (event.target === split && key.startsWith('arrow')) return
  if (key === 'arrowleft' || key === 'arrowright') seek(frame + (key === 'arrowleft' ? -1 : 1) * (event.shiftKey ? fps : 3))
  else if (event.repeat) return
  else if (key === ' ' || key === 'p') play.click()
  else if (key === '4' || key === '7') views.find(b => b.dataset.view === key).click()
  else if (key === 'h') hide()
  else if (key === 'c') compare.click()
  else if (key === 'v') choose(next(sky))
  else if (key === 'n') seek(frame < end / 2 ? end : 0)
  else if (key === 'escape') stage.classList.remove('clean')
  else return
  event.preventDefault()
})
show()
