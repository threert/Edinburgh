// A scene sets the weather and clock together. The two controls remain
// independent afterwards, including during continuous clock playback.
export const scenes = [
  { weather: 'gold', hour: 17.25, label: 'Last light', zh: '落日熔金', name: 'Sun', cn: '晴光' },
  { weather: 'rain', hour: 18.5, label: 'Blue hour', zh: '暮雨蓝调', name: 'Rain', cn: '细雨' },
  { weather: 'mist', hour: 6.5, label: 'Sea haar', zh: '晨雾初散', name: 'Mist', cn: '海雾' },
  { weather: 'snow', hour: 0, label: 'First snow', zh: '初雪夜灯', name: 'Snow', cn: '飘雪' },
  { weather: 'cloud', hour: 12, label: 'High noon', zh: '正午云影', name: 'Cloud', cn: '多云' },
] as const
export type Weather = (typeof scenes)[number]['weather']
export type ScenePreset = (typeof scenes)[number]

export function nextScene(weather: Weather) {
  return scenes[(scenes.findIndex((scene) => scene.weather === weather) + 1) % scenes.length]!
}

// Local links can open a particular spot in the walk. A native launch has
// no query string and doesn't need a URL implementation.
export function startView(search = '') {
  const params = search ? new URLSearchParams(search) : undefined
  const scene = scenes.find(entry => entry.weather === params?.get('scene')) ?? scenes[0]
  const index = params?.get('view') ?? ''
  return {
    scene,
    viewpoint: /^[1-7]$/.test(index) ? Number(index) - 1 : 0,
    language: params?.get('lang') ?? undefined,
  }
}
