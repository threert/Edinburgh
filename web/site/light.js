// The two links open the same camera in the WebGPU walk. Keep the landing
// page independent of WebGPU and load other pairs only on demand.
const street = document.querySelector('#light')
const range = street.querySelector('input')
const tabs = street.querySelectorAll('button')
const message = street.querySelector('[role=status]')
const links = street.querySelectorAll('.start')
const pairs = [
  [9, 69, ['rain', '18:30', 'Evening rain'], ['mist', '06:30', 'Morning mist']],
  [4, 17.5, ['moon', '23:20', 'Moonlight', '4-2320'], ['gold', '17:15', 'Last light']],
  [1, 50, ['cloud', '12:00', 'High noon'], ['snow', '00:00', 'First snow']],
  [9, 75, ['rain', '19:15', 'Steady rain', '9-1915'], ['rain', '19:15', 'Lightning', '9-lightning', { lightning: 'hold' }]],
]

function reveal() {
  street.style.setProperty('--split', range.value + '%')
  const [left, right] = [...links].map(link => link.querySelector('span').textContent)
  range.setAttribute('aria-valuetext', left + ' ' + range.value + '%, ' + right + ' ' + (100 - range.value) + '%')
}

let selected = 0
let request = 0
let adjusted = false

function centre() {
  // The moon and the sun straddle x=32% in the full street capture.
  // Account for the crop on a tall display, including after rotation.
  const visible = Math.min(1, range.clientWidth / range.clientHeight * 9 / 16)
  const focus = pairs[selected][1]
  range.value = selected === 1 ? String(Math.round(focus + (32 - focus) / visible)) : '50'
  reveal()
}

async function choose(index) {
  const ticket = ++request
  message.hidden = true
  if (index !== selected) {
    const [view, focus, left, right] = pairs[index]
    const photos = [left, right].map(([scene, , title, file]) => {
      const image = new Image()
      const stem = file ?? (view === 1 ? scene : view + '-' + scene)
      image.src = '/media/forecast-' + stem + '.webp'
      image.alt = title + ' at ' + tabs[index].textContent
      return image
    })
    // Keep the previous pair visible until both new captures are ready.
    try {
      await Promise.all(photos.map(image => image.decode()))
    } catch {
      if (ticket === request) {
        message.textContent = 'The images could not load. Choose the view again to retry.'
        message.hidden = false
      }
      return
    }
    if (ticket !== request) return
    for (const [side, [scene, time, title, , options]] of [left, right].entries()) {
      const name = side ? 'after' : 'before'
      photos[side].className = name
      street.querySelector('.' + name).replaceWith(photos[side])
      const link = links[side]
      link.href = '/play/?' + new URLSearchParams({ view, scene, time, ...options })
      link.querySelector('time').textContent = time
      link.querySelector('span').textContent = title
    }
    street.style.setProperty('--focus', focus + '%')
    tabs[selected].setAttribute('aria-pressed', 'false')
    tabs[index].setAttribute('aria-pressed', 'true')
    selected = index
  }
  adjusted = false
  centre()
}

tabs.forEach((button, index) => button.addEventListener('click', () => choose(index)))

// A native range may move on touch-down, before the browser knows that
// the finger is scrolling. Hold that first change until a tap or a drag.
let touch
function adjust() {
  adjusted = true
  reveal()
}
range.addEventListener('pointerdown', event => {
  if (event.pointerType === 'touch' && event.isPrimary)
    touch = { x: event.clientX, y: event.clientY, value: range.value }
})
range.addEventListener('pointermove', event => {
  if (!touch || !event.isPrimary) return
  if (Math.abs(event.clientX - touch.x) > Math.max(5, Math.abs(event.clientY - touch.y))) {
    touch = null
    adjust()
  }
})
range.addEventListener('pointercancel', () => {
  if (touch) range.value = touch.value
  touch = null
})
range.addEventListener('pointerup', () => {
  if (touch) adjust()
  touch = null
})
range.addEventListener('input', () => {
  if (!touch) adjust()
})
window.addEventListener('resize', () => {
  if (!adjusted && selected === 1) centre()
})
reveal()
range.hidden = false
street.querySelector('.rail').hidden = false
const initial = new URLSearchParams(location.search).get('light')
if (initial === 'storm') choose(3)
if (initial === 'dusk') choose(1)
