import { createEvening, towardNight } from './evening.ts'
import { automaticLight, cityLightModes, periods, wrapHour, type CityLights } from './lighting.ts'
import {
  clampFraction, clearingSeconds, firstSnow, forecasts, nextScene, nextWeather,
  scenes, snowSeconds, type Weather, type ScenePreset, type startView,
} from './weather.ts'
import type { installNavigation } from './navigation.ts'

// One complete circuit in two minutes at normal speed. The clock only runs
// when requested, so standing still leaves the renderer free to converge.
export function createClock(initial = 12, initialWeather: Weather = 'cloud') {
  let hour = wrapHour(initial)
  let playing = false
  const evening = createEvening()
  let weather = initialWeather
  let cityLights: CityLights = 'auto'
  let clearing = 0
  let cover = weather === 'snow' ? firstSnow : 0
  let direction = 0
  let strikeId = 0
  let strike: { time: number, mode: 'play' | 'hold' | 'still' } | undefined
  const crest = 0.32
  const duration = 2.4
  function lightning(mode: 'play' | 'hold' | 'still' = 'play') {
    // A deliberate, single pulse. Ignore repeats until it has faded.
    if (strike) {
      if (strike.mode === 'still') strike.mode = 'play'
      return
    }
    setWeather('rain')
    strikeId++
    strike = { time: mode === 'still' ? crest : 0, mode }
  }
  function release() {
    if (strike?.mode === 'hold') strike.mode = 'play'
  }
  function setWeather(next: Weather) {
    strike = undefined
    weather = next
    cover = weather === 'snow' ? firstSnow : 0
    clearing = direction = 0
  }
  // A shower is independent of day playback and lamp overrides.
  function setClearing(fraction: number) {
    setWeather('rain')
    clearing = clampFraction(fraction)
  }
  function toggleClearing() {
    strike = undefined
    if (weather !== 'rain') setClearing(weather === 'gold' ? 1 : 0)
    direction = direction ? -direction : clearing >= 0.5 ? -1 : 1
  }
  function setCover(fraction: number) {
    setWeather('snow')
    cover = clampFraction(fraction)
  }
  function toggleCover() {
    if (weather !== 'snow') setCover(0)
    direction = direction ? -direction : cover >= 0.5 ? -1 : 1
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
    evening.stop()
    playing = false
  }
  function sunset(direction?: -1 | 1) {
    hour = evening.turn(hour, direction)
    playing = true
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
      case 'KeyK':
        lightning('hold')
        break
      case 'KeyX':
        toggleCover()
        break
      case 'KeyB':
        toggleClearing()
        break
      case 'KeyN':
        if (shift) sunset()
        else seek(day ? 0 : 12)
        break
      case 'KeyL': {
        const lit = cityLights === 'on' || (cityLights === 'auto' && automaticLight(hour, weather, clearing) >= 0.5)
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
    lightning,
    release,
    get strikeId() {
      return strikeId
    },
    get flash() {
      if (!strike) return 0
      const t = strike.time
      if (t <= crest) {
        const x = t / crest
        return x * x * (3 - 2 * x)
      }
      const fade = Math.max(0, (t - 0.46) / (duration - 0.46))
      return (1 - fade) ** 3 * (1 + 3 * fade)
    },
    get frozen() {
      return strike?.mode === 'still'
    },
    setWeather,
    recall,
    get weather() {
      return weather
    },
    setClearing,
    toggleClearing,
    get clearing() {
      return clearing
    },
    get clearingDirection() {
      return weather === 'rain' ? direction : 0
    },
    setCover,
    toggleCover,
    get cover() {
      return cover
    },
    get coverDirection() {
      return weather === 'snow' ? direction : 0
    },
    sunset,
    get eveningDirection() {
      return evening.direction
    },
    get playing() {
      return playing
    },
    get cityLights() {
      return cityLights
    },
    setCityLights,
    advance(dt: number) {
      if (strike && dt > 0) {
        // Do not skip the peak on a slow frame or after a tab resumes.
        strike.time += Math.min(dt, 0.1)
        if (strike.mode !== 'play') strike.time = Math.min(strike.time, crest)
        if (strike.time >= duration) strike = undefined
      }
      if (playing && dt > 0) {
        if (evening.direction) {
          hour = evening.advance(dt)
          if (!evening.direction) playing = false
        } else hour = wrapHour(hour + dt / 5)
      }
      if (direction && dt > 0) {
        const snow = weather === 'snow'
        let value = (snow ? cover : clearing) + direction * dt / (snow ? snowSeconds : clearingSeconds)
        if (value < 1e-10 || value > 1 - 1e-10) {
          value = clampFraction(Math.round(value))
          direction = 0
        }
        if (snow) cover = value
        else clearing = value
      }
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

type Views = Awaited<ReturnType<typeof installNavigation>>['views']

// The touch layout keeps the scene strip and slider in reach. Give the
// browser a real select so the phone can present its own accessible picker.
function touchControls(panel: HTMLElement, views: Views, zh: boolean) {
  const names = zh
    ? ['教堂广场', '树下石阶', '南侧立面', '长街尽头', '门前灯火', '石窗转角', '拱廊街灯', '檐下望雨', '石街倒影']
    : ['Cathedral square', 'Stone steps', 'South wall', 'The Royal Mile', 'West door', 'Stone window',
      'Arcade lights', 'Under the arch', 'Wet pavement']
  const row = panel.querySelector('div')!
  const spot = document.createElement('label')
  spot.className = 'viewpoint'
  const number = document.createElement('span')
  number.setAttribute('aria-hidden', 'true')
  const menu = document.createElement('select')
  menu.setAttribute('aria-label', zh ? '选择机位' : 'Choose a view')
  for (const [i, name] of names.entries()) {
    const option = document.createElement('option')
    option.textContent = (i + 1) + ' · ' + name
    menu.appendChild(option)
  }
  menu.addEventListener('change', () => views.select(menu.selectedIndex))
  menu.addEventListener('keydown', event => event.stopPropagation())
  spot.append(number, menu)
  row.prepend(spot)
  for (const show of [false, true]) {
    const button = document.createElement('button')
    button.type = 'button'
    button.id = show ? 'show-controls' : 'hide-controls'
    button.setAttribute('aria-label', zh ? (show ? '显示界面' : '隐藏界面') : (show ? 'Show controls' : 'Hide controls'))
    button.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 12Q12 -3 22 12Q12 27 2 12Z"/><circle cx="12" cy="12" r="3"/></svg>'
    button.addEventListener('pointerdown', event => event.stopPropagation())
    button.addEventListener('click', () => document.body.classList.toggle('cinema', !show))
    ;(show ? document.body : row).appendChild(button)
  }
  let last = -1
  return () => {
    if (last === views.index) return
    last = views.index
    number.textContent = String(last + 1).padStart(2, '0')
    menu.selectedIndex = last
  }
}

export function installClock(
  initial?: number, weather?: Weather, zh = false, views?: Views, entry?: ReturnType<typeof startView>,
) {
  const clock = createClock(initial, weather)
  if (entry && weather === 'snow') {
    if (entry.cover === 'play') {
      clock.setCover(0)
      clock.toggleCover()
    } else clock.setCover(entry.cover)
  } else if (entry?.clearing === 'play') clock.toggleClearing()
  else if (entry?.clearing) clock.setClearing(entry.clearing)
  else if (entry?.frozen) clock.lightning('still')
  if (entry?.sunset) clock.sunset(entry.sunset)
  const label = (en: string, cn: string) => zh ? cn : en
  const panel = document.createElement('section')
  panel.id = 'daylight'
  panel.setAttribute('aria-label', label('Light and weather', '光照和天气'))
  panel.innerHTML = `
    <div>
      <output for="hour" aria-live="off"></output>
      <input id="hour" aria-label="${label('Time of day', '时间')}" type="range" min="0" max="1439" step="1">
      <button type="button" title="${label('Play or pause the day (P)', '播放或暂停一天 (P)')}"></button>
      <button type="button" class="fold" aria-expanded="true" aria-label="${label('Lighting controls', '光照设置')}" title="${label('Show or hide lighting controls', '展开或收起光照设置')}"></button>
    </div>
    <nav aria-label="${label('Lighting presets', '时刻')}"></nav>
    <div class="weather" role="group" aria-label="${label('Weather', '天气')}"></div>
    <div class="shower">
      <span>${label('Rain', '雨')}</span>
      <input id="clearing" aria-label="${label('Rain to clear sky', '从落雨到放晴')}" min="0" max="100" type="range">
      <span>${label('Clear', '晴')}</span>
      <button type="button" title="${label('Play or reverse the shower (B)', '播放或反向切换晴雨 (B)')}"></button>
      <button type="button" id="lightning" title="${label('One lightning strike in rain. Hold to freeze (K)', '雷雨中亮起一道闪电，按住定格 (K)')}"></button>
    </div>
    <div class="cover" hidden>
      <span>${label('Stone', '石板')}</span>
      <input id="cover" aria-label="${label('Snow cover', '积雪厚度')}" min="0" max="100" type="range">
      <span>${label('Snow', '积雪')}</span>
      <button type="button" title="${label('Build up or melt the snow (X)', '堆积或消融 (X)')}"></button>
      <button type="button" id="retrace" title="${label('Return to the start of this view to see your tracks', '回到当前机位，看走过的脚印')}">${label('Return', '回原位')}</button>
    </div>
    <div class="lamps" role="group" aria-label="${label('City lights', '街灯')}"><span>${label('City lights', '街灯')}</span></div>`
  const output = panel.querySelector('output')!
  const slider = panel.querySelector('input')!
  const play = panel.querySelector('button')!
  const fold = panel.querySelector<HTMLButtonElement>('.fold')!
  const presets = panel.querySelector('nav')!
  const lamps = panel.querySelector('.lamps')!
  const forecast = panel.querySelector('.weather')!
  const shower = panel.querySelector<HTMLElement>('.shower')!
  const clearing = shower.querySelector('input')!
  const turn = shower.querySelector('button')!
  const lightning = shower.querySelector<HTMLButtonElement>('#lightning')!
  lightning.addEventListener('pointerdown', (event) => {
    if (event.button !== 0 || event.isPrimary === false) return
    lightning.setPointerCapture?.(event.pointerId)
    clock.lightning('hold')
  })
  for (const event of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    lightning.addEventListener(event, clock.release)
  }
  lightning.addEventListener('click', (event) => {
    if (!event.detail) clock.lightning()
  })
  window.addEventListener('blur', clock.release)
  window.addEventListener('keyup', (e) => {
    if (e.code === 'KeyK') clock.release()
  })
  turn.addEventListener('click', clock.toggleClearing)
  clearing.addEventListener('input', () => clock.setClearing(clearing.valueAsNumber / 100))
  const snow = panel.querySelector<HTMLElement>('.cover')!
  const cover = snow.querySelector('input')!
  const reverse = snow.querySelector('button')!
  const retrace = snow.querySelector<HTMLButtonElement>('#retrace')!
  if (views) retrace.addEventListener('click', () => views.select(views.index))
  else retrace.hidden = true
  reverse.addEventListener('click', clock.toggleCover)
  cover.addEventListener('input', () => clock.setCover(cover.valueAsNumber / 100))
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
  const shortNames = { gold: 'Dusk', rain: 'Rain', mist: 'Mist', snow: 'Snow', cloud: 'Noon', moon: 'Moon' }
  const looks = scenes.map((scene) => {
    const button = document.createElement('button')
    button.type = 'button'
    button.className = scene.id
    const time = clockText(scene.hour * 60)
    const name = label(scene.label, scene.zh)
    const title = zh ? name : `<span class="full">${name}</span><span class="short">${shortNames[scene.id]}</span>`
    button.innerHTML = `<i></i><span>${title}</span><small>${time}</small>`
    button.setAttribute('aria-label', name + ' ' + time)
    button.title = label('Recall scene (G)', '切换场景 (G)')
    button.addEventListener('click', () => clock.recall(scene))
    strip.appendChild(button)
    return { scene, button }
  })
  const switches = cityLightModes.map((mode) => {
    const button = document.createElement('button')
    button.type = 'button'
    button.textContent = mode === 'auto' ? label('Auto', '自动') : mode === 'on' ? label('On', '开') : label('Off', '关')
    button.title = mode === 'auto' ? label('Follow the clock (Shift+L)', '跟随时间 (Shift+L)') : label('Switch city lights (L)', '开关街灯 (L)')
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
  const low = document.createElement('button')
  if (views) {
    low.type = 'button'
    low.id = 'low-view'
    low.title = label('Lower the camera to the paving (Z)', '贴近石板看倒影 (Z)')
    low.textContent = label('Low', '贴地')
    low.setAttribute('aria-label', label('Low camera', '贴地机位'))
    low.addEventListener('click', views.toggleLow)
    presets.appendChild(low)
  }
  const sunset = document.createElement('button')
  sunset.id = 'sunset'
  sunset.type = 'button'
  sunset.title = label('Play or reverse sunset (Shift+N). Pause with P.', '播放或反向观看日落 (Shift+N)，按 P 暂停')
  sunset.addEventListener('click', () => clock.sunset())
  presets.appendChild(sunset)
  panel.addEventListener('pointerdown', (e) => e.stopPropagation())
  slider.addEventListener('input', () => clock.seek(slider.valueAsNumber / 60))
  for (const input of [slider, clearing, cover]) {
    // A range thumb can lose :active during a touch drag. Keep the
    // other controls out of the picture until this pointer lifts.
    let pointer: number | undefined
    input.addEventListener('pointerdown', (event) => {
      pointer = event.pointerId
      input.classList.add('scrubbing')
    })
    function release(event: PointerEvent | FocusEvent) {
      if (pointer === undefined || ('pointerId' in event && event.pointerId !== pointer)) return
      pointer = undefined
      input.classList.remove('scrubbing')
    }
    window.addEventListener('pointerup', release)
    window.addEventListener('pointercancel', release)
    window.addEventListener('blur', release)
    input.addEventListener('keydown', (e) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.code)) {
        e.stopPropagation()
      }
    })
  }
  // Keep the time and play button accessible while freeing space for the
  // two touch gestures. Folding leaves the clock and lamp overrides alone.
  const touch = views && globalThis.matchMedia?.('(pointer: coarse)').matches
    ? touchControls(panel, views, zh) : undefined
  function setCompact(compact: boolean) {
    panel.classList.toggle('compact', compact)
    fold.setAttribute('aria-expanded', String(!compact))
    strip.hidden = compact && !touch
  }
  if (touch) setCompact(true)
  fold.addEventListener('click', () => setCompact(fold.getAttribute('aria-expanded') === 'true'))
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
    if (event.code === 'KeyX' && event.shiftKey) {
      views?.select(8)
      if (views && !views.low) views.toggleLow()
      clock.seek(0)
      clock.setCityLights('auto')
      clock.setCover(0.92)
      event.preventDefault()
      return
    }
    if (event.code === 'KeyK' && event.shiftKey) {
      if (views?.low) views.toggleLow()
      views?.select(8)
      clock.seek(19.25)
      clock.setCityLights('auto')
      clock.setWeather('rain')
      clock.lightning('still')
      event.preventDefault()
      return
    }
    if (event.code === 'KeyB' && event.shiftKey) {
      views?.select(8)
      clock.seek(6 + 32 / 60)
      clock.setCityLights('auto')
      clock.setWeather('rain')
    }
    if (clock.key(event.code, event.shiftKey)) event.preventDefault()
  })
  let last = -1
  let lastWeather: Weather | undefined
  let running: boolean | undefined
  let mode: CityLights | undefined
  let previousGap = -1
  let previousCover = -1
  let previousThaw = 0
  let previousDirection = 0
  function advance(dt: number) {
    touch?.()
    if (views) {
      if (low.disabled !== views.flying) low.disabled = views.flying
      if (low.getAttribute('aria-pressed') !== String(views.low)) low.setAttribute('aria-pressed', String(views.low))
    }
    const hour = clock.advance(dt)
    const forward = clock.eveningDirection ? clock.eveningDirection < 0 : towardNight(hour)
    const action = forward ? label('Sunset', '入夜') : label('Rewind', '倒放')
    if (sunset.textContent !== action) sunset.textContent = action
    const moving = String(!!clock.eveningDirection && clock.playing)
    if (sunset.getAttribute('data-moving') !== moving) sunset.setAttribute('data-moving', moving)
    const bolt = clock.frozen ? label('Release', '松开') : label('Bolt', '雷光')
    if (lightning.textContent !== bolt) lightning.textContent = bolt
    const minute = Math.floor(hour * 60 + 1e-8) % 1440
    const changed = clock.weather !== lastWeather
    const depth = Math.round(clock.cover * 100)
    if (changed || previousCover !== depth || previousThaw !== clock.coverDirection) {
      snow.hidden = clock.weather !== 'snow'
      cover.value = String(depth)
      const thaw = clock.coverDirection ? clock.coverDirection > 0 : depth >= 50
      reverse.textContent = thaw ? label('Melt', '消融') : label('Settle', '堆积')
      previousCover = depth
      previousThaw = clock.coverDirection
    }
    const percent = clock.weather === 'gold' ? 100 : Math.round(clock.clearing * 100)
    if (changed || previousGap !== percent || previousDirection !== clock.clearingDirection) {
      shower.hidden = clock.weather !== 'rain' && clock.weather !== 'gold'
      clearing.value = String(percent)
      const close = clock.clearingDirection ? clock.clearingDirection > 0 : percent >= 50
      turn.textContent = close ? label('Rain', '转雨') : label('Clear up', '放晴')
      previousDirection = clock.clearingDirection
    }
    if (changed || mode !== clock.cityLights || minute !== last || previousGap !== percent) {
      if (changed) {
        for (const { weather, condition } of conditions) {
          condition.setAttribute('aria-pressed', String(weather === clock.weather))
        }
      }
      for (const { scene, button } of looks) {
        const active = scene.weather === clock.weather && minute === scene.hour * 60 &&
          clock.cityLights === 'auto' && (clock.weather !== 'rain' || percent === 0)
        if (button.getAttribute('aria-pressed') !== String(active))
          button.setAttribute('aria-pressed', String(active))
      }
      lastWeather = clock.weather
      previousGap = percent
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
