import { automaticLight, cityLightModes, periods, wrapHour, type CityLights } from './lighting.ts'
import { forecasts, nextScene, nextWeather, scenes, type Weather, type ScenePreset } from './weather.ts'

// One complete circuit in two minutes at normal speed. The clock only runs
// when requested, so standing still leaves the renderer free to converge.
export function createClock(initial = 12, initialWeather: Weather = 'cloud') {
  let hour = wrapHour(initial)
  let playing = false
  let weather = initialWeather
  let cityLights: CityLights = 'auto'
  function setWeather(next: Weather) {
    weather = next
  }
  function recall(scene: ScenePreset) {
    seek(scene.hour)
    setWeather(scene.weather)
    setCityLights('auto')
  }
  function setCityLights(mode: CityLights) {
    cityLights = mode
  }
  function seek(value: number) {
    hour = wrapHour(value)
    playing = false
  }
  function toggle() {
    playing = !playing
  }
  function key(code: string, shift = false) {
    const day = hour >= 6 && hour < 18
    switch (code) {
      case 'KeyG':
        recall(nextScene(weather, hour))
        break
      case 'KeyV':
        setWeather(nextWeather(weather))
        break
      case 'KeyN':
        seek(day ? 0 : 12)
        break
      case 'KeyL': {
        const lit = cityLights === 'on' || (cityLights === 'auto' && automaticLight(hour, weather) >= 0.5)
        setCityLights(shift ? 'auto' : lit ? 'off' : 'on')
        break
      }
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
    setWeather,
    recall,
    get weather() {
      return weather
    },
    get playing() {
      return playing
    },
    get cityLights() {
      return cityLights
    },
    setCityLights,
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

export function installClock(initial?: number, weather?: Weather, zh = false) {
  const clock = createClock(initial, weather)
  const label = (en: string, cn: string) => zh ? cn : en
  const panel = document.createElement('section')
  panel.id = 'daylight'
  panel.setAttribute('aria-label', label('Light and weather', '光照和天气'))
  panel.innerHTML = `
    <div>
      <output for="hour" aria-live="off"></output>
      <input id="hour" aria-label="${label('Time of day', '时间')}" type="range" min="0" max="1439" step="1">
      <button type="button" title="Play or pause the day (P)"></button>
      <button type="button" class="fold" aria-expanded="true" aria-label="Lighting controls" title="Show or hide lighting controls"></button>
    </div>
    <nav aria-label="Lighting presets"></nav>
    <div class="weather" role="group" aria-label="Weather"></div>
    <div class="lamps" role="group" aria-label="City lights"><span>${label('City lights', '街灯')}</span></div>`
  const output = panel.querySelector('output')!
  const slider = panel.querySelector('input')!
  const play = panel.querySelector('button')!
  const fold = panel.querySelector<HTMLButtonElement>('.fold')!
  const presets = panel.querySelector('nav')!
  const lamps = panel.querySelector('.lamps')!
  const forecast = panel.querySelector('.weather')!
  const strip = document.createElement('aside')
  strip.id = 'moments'
  strip.setAttribute('aria-label', label('Lighting scenes', '光影场景'))
  strip.addEventListener('pointerdown', (event) => event.stopPropagation())
  const conditions = forecasts.map((scene) => {
    const condition = document.createElement('button')
    condition.type = 'button'
    condition.textContent = label(scene.name, scene.cn)
    condition.title = label('Change weather at the current time (V)', '保持时间，切换天气 (V)')
    condition.addEventListener('click', () => clock.setWeather(scene.weather))
    forecast.appendChild(condition)
    return { weather: scene.weather, condition }
  })
  const looks = scenes.map((scene) => {
    const button = document.createElement('button')
    button.type = 'button'
    button.className = scene.id
    const time = clockText(scene.hour * 60)
    button.innerHTML = `<i></i><span>${label(scene.label, scene.zh)}</span><small>${time}</small>`
    button.title = label('Recall scene (G)', '切换场景 (G)')
    button.addEventListener('click', () => clock.recall(scene))
    strip.appendChild(button)
    return { scene, button }
  })
  const switches = cityLightModes.map((mode) => {
    const button = document.createElement('button')
    button.type = 'button'
    button.textContent = mode === 'auto' ? label('Auto', '自动') : mode === 'on' ? label('On', '开') : label('Off', '关')
    button.title = mode === 'auto' ? 'Follow the clock (Shift+L)' : 'Switch city lights (L)'
    button.addEventListener('click', () => clock.setCityLights(mode))
    lamps.appendChild(button)
    return { button, mode }
  })
  const buttons = periods.map(([name, hour], index) => {
    const button = document.createElement('button')
    button.type = 'button'
    button.textContent = zh ? ['晨曦', '正午', '黄昏', '深夜'][index]! : name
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
  // Keep the time and play button accessible while freeing space for the
  // two touch gestures. Folding leaves the clock and lamp overrides alone.
  fold.addEventListener('click', () => {
    const compact = panel.classList.toggle('compact')
    fold.setAttribute('aria-expanded', String(!compact))
    strip.hidden = compact
  })
  play.addEventListener('click', clock.toggle)
  document.body.appendChild(panel)
  document.body.appendChild(strip)
  window.addEventListener('keydown', (event) => {
    if (event.repeat || event.ctrlKey || event.altKey || event.metaKey || event.defaultPrevented)
      return
    if (event.code === 'KeyH') {
      document.body.classList.toggle('cinema')
      event.preventDefault()
    }
    if (clock.key(event.code, event.shiftKey)) event.preventDefault()
  })
  let last = -1
  let lastWeather: Weather | undefined
  let running: boolean | undefined
  let mode: CityLights | undefined
  function advance(dt: number) {
    const hour = clock.advance(dt)
    const minute = Math.floor(hour * 60 + 1e-8) % 1440
    const changed = clock.weather !== lastWeather
    if (changed || mode !== clock.cityLights || minute !== last) {
      if (changed) {
        for (const { weather, condition } of conditions) {
          condition.setAttribute('aria-pressed', String(weather === clock.weather))
        }
      }
      for (const { scene, button } of looks) {
        const active = scene.weather === clock.weather && minute === scene.hour * 60 && clock.cityLights === 'auto'
        if (button.getAttribute('aria-pressed') !== String(active))
          button.setAttribute('aria-pressed', String(active))
      }
      lastWeather = clock.weather
    }
    if (minute !== last || running !== clock.playing) {
      const time = clockText(minute)
      slider.value = String(minute)
      slider.setAttribute('aria-valuetext', time)
      output.textContent = time
      for (const preset of buttons) {
        preset.button.setAttribute('aria-pressed', String(minute === preset.hour * 60))
      }
      if (running !== clock.playing) play.textContent = clock.playing ? label('Pause', '暂停') : label('Play', '播放')
      running = clock.playing
      last = minute
    }
    if (mode !== clock.cityLights) {
      mode = clock.cityLights
      for (const entry of switches) entry.button.setAttribute('aria-pressed', String(entry.mode === mode))
    }
    return clock
  }
  advance(0)
  return advance
}
