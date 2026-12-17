import { periods, wrapHour } from './lighting.ts'

// One complete circuit in two minutes at normal speed. The clock only runs
// when requested, so standing still leaves the renderer free to converge.
export function createClock(initial = 12) {
  let hour = wrapHour(initial)
  let playing = false
  function seek(value: number) {
    hour = wrapHour(value)
    playing = false
  }
  function toggle() {
    playing = !playing
  }
  function key(code: string) {
    switch (code) {
      case 'KeyN':
        seek(hour >= 6 && hour < 18 ? 0 : 12)
        break
      case 'KeyT':
        seek(periods.find(([, at]) => at > hour)?.[1] ?? 0)
        break
      case 'KeyP':
        toggle()
        break
      case 'BracketLeft':
      case 'BracketRight':
        seek(hour + (code === 'BracketLeft' ? -1 : 1))
        break
      default:
        return false
    }
    return true
  }
  return {
    get hour() {
      return hour
    },
    get playing() {
      return playing
    },
    advance(dt: number) {
      if (playing) hour = wrapHour(hour + dt / 5)
      return hour
    },
    seek,
    toggle,
    key,
  }
}

export function clockText(minutes: number) {
  const two = (v: number) => String(v).padStart(2, '0')
  return two(Math.floor(minutes / 60)) + ':' + two(minutes % 60)
}

export function installClock(initial?: number) {
  const clock = createClock(initial)
  const panel = document.createElement('section')
  panel.id = 'daylight'
  panel.setAttribute('aria-label', 'Time of day')
  panel.innerHTML = `
    <div>
      <output for="hour"></output>
      <input id="hour" aria-label="Time of day" type="range" min="0" max="1439" step="1">
      <button type="button" title="Play or pause the day (P)"></button>
    </div>
    <nav aria-label="Lighting presets"></nav>`
  const output = panel.querySelector('output')!
  const slider = panel.querySelector('input')!
  const play = panel.querySelector('button')!
  const presets = panel.querySelector('nav')!
  const buttons = periods.map(([label, hour]) => {
    const button = document.createElement('button')
    button.type = 'button'
    button.textContent = label
    button.addEventListener('click', () => clock.seek(hour))
    presets.appendChild(button)
    return { button, hour }
  })
  panel.addEventListener('pointerdown', (e) => e.stopPropagation())
  slider.addEventListener('input', () => clock.seek(slider.valueAsNumber / 60))
  slider.addEventListener('keydown', (e) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.code)) {
      e.stopPropagation()
    }
  })
  play.addEventListener('click', clock.toggle)
  document.body.appendChild(panel)
  window.addEventListener('keydown', (event) => {
    if (event.repeat || event.ctrlKey || event.altKey || event.metaKey || event.defaultPrevented)
      return
    if (clock.key(event.code)) event.preventDefault()
  })
  let last = -1
  let running: boolean | undefined
  function advance(dt: number) {
    const hour = clock.advance(dt)
    const minute = Math.floor(hour * 60 + 1e-8) % 1440
    if (minute !== last || running !== clock.playing) {
      const label = clockText(minute)
      slider.value = String(minute)
      slider.setAttribute('aria-valuetext', label)
      output.textContent = label
      for (const preset of buttons) {
        preset.button.setAttribute('aria-pressed', String(minute === preset.hour * 60))
      }
      if (running !== clock.playing) play.textContent = clock.playing ? 'Pause' : 'Play'
      running = clock.playing
      last = minute
    }
    return hour
  }
  advance(0)
  return advance
}
