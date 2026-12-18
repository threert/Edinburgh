import { lastLight, moonrise } from './evening.ts'

// Weather and time are independent. Several scenes can share the same
// forecast, e.g. an unobstructed sun and a moonlit street.
export const forecasts = [
  { weather: 'gold', name: 'Clear', cn: '晴天' },
  { weather: 'rain', name: 'Rain', cn: '细雨' },
  { weather: 'mist', name: 'Mist', cn: '海雾' },
  { weather: 'snow', name: 'Snow', cn: '飘雪' },
  { weather: 'cloud', name: 'Cloud', cn: '多云' },
] as const
export type Weather = (typeof forecasts)[number]['weather']

// Time to go from rain under a closed sky to a break in the cloud.
export const clearingSeconds = 7
export const snowSeconds = 8
export const firstSnow = 0.78

export function clampFraction(value: number) {
  return Number.isFinite(value) ? Math.max(0, Math.min(value, 1)) : 0
}

export const scenes = [
  { id: 'gold', weather: 'gold', hour: 17.25, label: 'Last light', zh: '落日熔金' },
  { id: 'rain', weather: 'rain', hour: 18.5, label: 'Blue hour', zh: '暮雨蓝调' },
  { id: 'mist', weather: 'mist', hour: 6.5, label: 'Sea haar', zh: '晨雾初散' },
  { id: 'snow', weather: 'snow', hour: 0, label: 'First snow', zh: '初雪夜灯' },
  { id: 'cloud', weather: 'cloud', hour: 12, label: 'High noon', zh: '正午云影' },
  { id: 'moon', weather: 'gold', hour: 0, label: 'Moonlight', zh: '月照长街' },
] as const
export type ScenePreset = (typeof scenes)[number]

export function nextScene(weather: Weather, hour: number) {
  const moon = weather === 'gold' && (hour < 6 || hour >= 18)
  const index = scenes.findIndex(scene => scene.id === (moon ? 'moon' : weather))
  return scenes[(index + 1) % scenes.length]!
}

export function nextWeather(weather: Weather) {
  return forecasts[(forecasts.findIndex(item => item.weather === weather) + 1) % forecasts.length]!.weather
}

// Local links can open a particular spot in the walk. A native launch has
// no query string and doesn't need a URL implementation.
export function startView(search = '') {
  const params = search ? new URLSearchParams(search) : undefined
  const scene = scenes.find(entry => entry.id === params?.get('scene')) ?? scenes[0]
  const index = params?.get('view') ?? ''
  const time = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(params?.get('time') ?? '')
  const gap = scene.weather === 'rain' ? params?.get('clearing') : null
  const dusk = params?.get('dusk')
  const sunset = dusk === 'play' ? 1 as const : dusk === 'reverse' ? -1 as const : undefined
  const snow = scene.weather === 'snow' ? params?.get('cover')?.trim() : undefined
  return {
    scene,
    cover: snow === 'play' ? 'play' as const : snow && Number.isFinite(Number(snow))
      ? clampFraction(Number(snow) / 100) : firstSnow,
    sunset,
    hour: time ? Number(time[1]) + Number(time[2]) / 60
      : sunset ? (sunset > 0 ? lastLight : moonrise) : scene.hour,
    clearing: gap === 'play' ? 'play' as const : clampFraction(Number(gap) / 100),
    low: params?.get('low') === '1',
    frozen: scene.weather === 'rain' && params?.get('lightning') === 'hold' && !gap,
    viewpoint: /^[1-9]$/.test(index) ? Number(index) - 1 : 0,
    language: params?.get('lang') ?? undefined,
  }
}
