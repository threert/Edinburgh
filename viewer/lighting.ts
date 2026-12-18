import * as T from 'three/webgpu'
import { equirectUV, mix, positionWorldDirection, smoothstep, texture, uniform } from 'three/tsl'

export const periods = [
  ['Dawn', 6.5],
  ['Day', 12],
  ['Dusk', 17.5],
  ['Night', 0],
] as const

export const cityLightModes = ['auto', 'on', 'off'] as const
export type CityLights = (typeof cityLightModes)[number]

export function wrapHour(hour: number) {
  if (!Number.isFinite(hour)) throw new RangeError('Expected a finite hour')
  return hour - Math.floor(hour / 24) * 24
}

// This is an art-directed equinox, independent of the host clock and time zone.
// Keep colour interpolation in linear space, just like the lights and HDR maps.
const { lerp, smoothstep: ramp } = T.MathUtils
const day = new T.Color(0xffe4c7)
const lowSun = new T.Color(0xff9954)
const moon = new T.Color(0x97beff)
const daylight = new T.Color(0xfffaff)
const twilight = new T.Color(0xf5b1a0)
const night = new T.Color(0x87aff4)
const haze = new T.Color(0xa8a4aa)
const dusk = new T.Color(0xe59c80)
const mist = new T.Color(0x344772)
const up = new T.Vector3(0, 1, 0)

export interface Emission {
  material: T.MeshStandardMaterial
  intensity: number
}

// Z-up metres. Each row holds the original fill position, the centre of
// the modelled emitter, intensity and range. Keep the original positions
// on the three-light path, where the glass still casts shadows.
const lanterns = [
  [[47.98, 331.16, 91.33], [47.63, 331.214, 91.531], 16, 9],
  [[48.48, 335.66, 91.33], [48.076, 335.688, 91.531], 16, 9],
  [[-47.3, 303, 90.05], [-47.282, 302.987, 90.364], 21, 9],
  [[-40, 302.5, 90.05], [-39.98, 302.505, 90.364], 21, 9],
  [[-32.7, 302, 90.05], [-32.677, 302.023, 90.364], 21, 9],
  [[15.8, 302.65, 90.15], [15.849, 302.256, 90.293], 14, 8],
  [[31.85, 303.1, 90.1], [31.905, 302.584, 90.291], 14, 8],
  [[52.5, 305.8, 90.6], [52.569, 305.397, 90.802], 14, 8],
] as const

export const streetShadowCount = 3 + lanterns.length

export function createLighting(
  scene: T.Scene,
  city: T.Group,
  clouds: T.Texture,
  sky: T.Texture,
  emissions: readonly Emission[],
  lampGlass: readonly T.Mesh[] = [],
) {
  scene.environment = sky
  scene.background = clouds
  const fog = new T.FogExp2(haze, 0.0005)
  scene.fog = fog
  const key = new T.DirectionalLight()
  // The same disk sizes drive native hybrid shadows and the path reference.
  key.userData.angularDiameter = 0.5357
  key.castShadow = true
  key.shadow.mapSize.setScalar(2048)
  Object.assign(key.shadow.camera, { left: -85, right: 85, bottom: -70, top: 70, far: 320 })
  key.shadow.camera.updateProjectionMatrix()
  key.shadow.normalBias = 0.045
  key.shadow.autoUpdate = false
  // The HDR sky supplies the diffuse fill. Adding a hemisphere light here
  // would light even enclosed stonework a second time in Three.js.
  scene.add(key)

  // Floodlights graze the carved west end and the south wall. The two cones
  // and the sun/moon share the three primary hybrid shadow slots.
  function uplight(x: number, y: number, z: number, tx: number, ty: number, tz: number) {
    const light = new T.SpotLight(0xffbc7c, 0, 37, 0.73, 0.84, 2)
    light.userData.radius = 0.02
    light.position.set(x, y, z)
    light.target.position.set(tx, ty, tz)
    light.castShadow = true
    light.shadow.normalBias = 0.025
    light.shadow.autoUpdate = false
    light.shadow.needsUpdate = true
    city.add(light, light.target)
    return light
  }
  const west = uplight(-28.7, 329.1, 87.12, -18.9, 335, 96.8)
  const south = uplight(-15.7, 315.8, 87.7, -6.5, 325, 96.5)
  const bulbs = lanterns.map(([fill, centre, power, range]) => {
    const light = new T.PointLight(0xffb66b, 0, range, 2)
    light.userData.radius = 0.02
    light.position.fromArray(fill)
    city.add(light)
    return { light, power, fill, centre }
  })

  // Eight cube shadow maps can exhaust the raster sampler budget. Only
  // enable the complete set when the hardware pass can trace all of it.
  // The path reference uses the same positions and caster flags.
  let shadowed = false
  function setShadowLimit(limit: number) {
    const enabled = limit >= streetShadowCount
    if (enabled === shadowed) return false
    shadowed = enabled
    for (const { light, fill, centre } of bulbs) {
      light.castShadow = enabled
      light.position.fromArray(enabled ? centre : fill)
    }
    // A luminous pane enclosing a source must not block its own light.
    // Brackets, frames and other opaque geometry keep casting shadows.
    for (const mesh of lampGlass) mesh.castShadow = !enabled
    for (const light of [key, west, south]) light.shadow.needsUpdate = true
    return true
  }

  // Sample the original HDR clouds directly. Only uniforms change during the
  // cycle, so there is no texture upload or PMREM rebuild on a clock tick.
  const zenith = uniform(new T.Color())
  const horizon = uniform(new T.Color())
  const direction = uniform(new T.Vector3())
  const glow = uniform(new T.Color())
  const ray = positionWorldDirection
  const gradient = mix(horizon, zenith, smoothstep(0, 0.68, ray.y))
  const radiance = texture(clouds, equirectUV()).rgb.mul(gradient)
  scene.backgroundNode = radiance.add(glow.mul(ray.dot(direction).max(0).pow(12)))

  let current = -1
  let currentMode: CityLights = 'auto'
  let exposure = 1.19
  function setHour(value: number, mode: CityLights = 'auto') {
    const hour = wrapHour(value)
    if (current === hour && currentMode === mode) return
    const angle = ((hour - 12) * Math.PI) / 12
    const elevation = Math.cos(angle)
    const sun = ramp(elevation, 0, 0.6)
    const skyLight = ramp(elevation, -0.27, 0.58)
    const ember = ramp(elevation, -0.28, 0.04) * (1 - ramp(elevation, 0.04, 0.54))
    const lamps = mode === 'auto' ? 1 - ramp(elevation, -0.25, 0.24) : mode === 'on' ? 1 : 0
    currentMode = mode
    west.intensity = 380 * lamps
    south.intensity = 340 * lamps
    for (const { light, power } of bulbs) light.intensity = power * lamps
    for (const { material, intensity } of emissions) {
      const level = material.emissiveMap ? lamps * 1.15 : intensity * (1 + 2 * lamps)
      material.emissiveIntensity = mode === 'off' ? 0 : level
    }

    // Switching the lamps at a fixed time leaves the sun, sky and exposure
    // alone, including the browser's cached sun shadow map.
    if (current === hour) return
    current = hour

    // The rising moon follows a different arc so the midnight shadows
    // do not repeat noon. Both lights fade out at the horizon.
    const azimuth = Math.atan2(-0.601, 0.668) - angle
    const pitch = Math.asin(0.438) * elevation
    direction.value.set(
      Math.sin(azimuth) * Math.cos(pitch),
      Math.sin(pitch),
      Math.cos(azimuth) * Math.cos(pitch),
    )
    key.position.copy(direction.value).multiplyScalar(elevation < 0 ? -145 : 145)
    if (elevation < 0) key.position.applyAxisAngle(up, -0.95)
    key.color.copy(elevation < 0 ? moon : lowSun)
    if (elevation >= 0) key.color.lerp(day, sun)
    key.intensity =
      elevation < 0
        ? 0.56 * ramp(-elevation, 0, 0.52)
        : lerp(2.6, 1.32, sun) * ramp(elevation, 0, 0.17)
    key.shadow.needsUpdate = true
    zenith.value.copy(night).lerp(daylight, skyLight)
    horizon.value.copy(night).lerp(daylight, skyLight).lerp(twilight, ember)
    glow.value.copy(lowSun).multiplyScalar(3.5 * ember)
    scene.backgroundIntensity = lerp(0.037, 0.77, skyLight)
    scene.environmentIntensity = lerp(0.06, 0.235, skyLight)
    fog.color
      .copy(mist)
      .lerp(haze, skyLight)
      .lerp(dusk, ember * 0.7)
    fog.density = lerp(0.003, 0.0005, skyLight)
    exposure = lerp(1.7, 1.19, skyLight)
  }
  setHour(12)
  return {
    setHour,
    setShadowLimit,
    get hour() {
      return current
    },
    get cityLights() {
      return currentMode
    },
    get exposure() {
      return exposure
    },
  }
}
