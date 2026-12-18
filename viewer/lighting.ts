import { clampFraction, type Weather } from './weather.ts'
import { setWindowLight } from './windows.ts'
import { stormSky } from './storm.ts'
import * as T from 'three/webgpu'
import { equirectUV, hash, mix, positionWorldDirection, smoothstep, texture, uniform, vec3 } from 'three/tsl'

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
const honey = new T.Color(0xffad5c)
const blue = new T.Color(0x164a8b)
const rose = new T.Color(0xff6044)
const amber = new T.Color(0xffb068)
const pearl = new T.Color(0xf9b98f)
const morningMist = new T.Color(0xe3e8e7)
const snowSky = new T.Color(0x9abdf8)
const rainSky = new T.Color(0x7289aa)
const blueHour = new T.Color(0x89bcff)
const nightAir = new T.Color(0x779cff).multiplyScalar(0.47)

export type Surface = T.MeshStandardMaterial | T.MeshStandardNodeMaterial

export interface Paving {
  material: Surface
  base: T.Color
  roughness: number
  metalness: number
  normal: number
}

export interface Emission {
  material: Surface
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

export const lanternCount = lanterns.length
export const streetShadowCount = 3 + lanternCount

export function automaticLight(hour: number, weather: Weather, clearing = 0) {
  const elevation = Math.cos(((hour - 12) * Math.PI) / 12)
  const clear = 1 - ramp(elevation, -0.25, 0.24)
  const dark = 1 - ramp(elevation, -0.11, 0.42)
  if (weather === 'rain') return lerp(dark, clear, ramp(clearing, 0, 1))
  return weather === 'snow' || weather === 'mist' ? dark : clear
}

export function createLighting(
  scene: T.Scene,
  city: T.Group,
  clouds: T.Texture,
  sky: T.Texture,
  emissions: readonly Emission[],
  lampGlass: readonly T.Mesh[] = [],
  paving: readonly Paving[] = [],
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
  const skyTint = new T.Color()
  const zenith = uniform(new T.Color())
  const horizon = uniform(new T.Color())
  const direction = uniform(new T.Vector3())
  const glow = uniform(new T.Color())
  const ray = positionWorldDirection
  const gradient = mix(horizon, zenith, smoothstep(0, 0.68, ray.y))
  const cloud = texture(clouds, equirectUV()).rgb
  const radiance = cloud.mul(gradient)
  const storm = stormSky(cloud)
  const aureole = uniform(new T.Color(0))
  const skyline = uniform(new T.Color(0))
  const hazeLight = uniform(new T.Color())
  const hazeWeight = uniform(0)
  const alignment = ray.dot(direction).saturate()
  // Follow the directional light, including its separate night orbit. Work
  // in angular distance so the moon stays the same size as the camera pans.
  const lunar = uniform(new T.Vector3())
  const moonlight = uniform(0)
  const radius = T.MathUtils.degToRad(key.userData.angularDiameter * 0.5)
  const separation = ray.sub(lunar).length()
  const disk = smoothstep(radius * 0.75, radius * 1.35, separation).oneMinus()
  const corona = separation.mul(-81).exp().mul(14)
    .add(separation.mul(-11).exp().mul(cloud.g.min(3)).mul(1.75))
  // A sparse lattice on the unit sphere avoids a pole or a seam in the
  // stars. Show only the brighter points through openings in the clouds.
  const field = ray.mul(69).add(70)
  const magnitude = hash(field.floor().dot(vec3(1, 140, 19600)))
  const spot = field.fract().sub(0.5)
  const stars = smoothstep(0.978, 1, magnitude).mul(smoothstep(0, 0.035, spot.dot(spot)).oneMinus())
    .mul(smoothstep(0.02, 0.32, ray.y)).mul(smoothstep(0.8, 3, cloud.g).oneMinus())
  const nightSky = vec3(0.48, 0.68, 1).mul(corona)
    .add(vec3(0.79, 0.87, 1).mul(disk.mul(360).add(stars.mul(15))))
  // Distant masonry approaches the fog colour. Let the sky meet that
  // same air at the horizon, keeping the cloud detail overhead.
  const mistLine = smoothstep(0.06, 0.50, ray.y).oneMinus().mul(hazeWeight)
  const skyDome = radiance
    .add(nightSky.mul(moonlight))
    .add(glow.mul(alignment.pow(12)))
    .add(skyline.mul(ray.y.abs().mul(-5.5).exp()))
  scene.backgroundNode = skyDome.mul(mistLine.mul(-0.74).add(1))
    .add(hazeLight.mul(mistLine))
    .add(storm.radiance)
    .add(aureole.mul(alignment.pow(150).add(alignment.pow(1900).mul(2))))
    .add(aureole.mul(smoothstep(0.99994, 0.99998, alignment)).mul(55))

  let forecast: Weather = 'cloud'
  function setSurfaces(weather: Weather) {
    const wet = weather === 'rain'
    const frozen = weather === 'snow'
    for (const { material, base, roughness, metalness, normal } of paving) {
      material.color.copy(base).multiplyScalar(wet ? 0.69 : 1)
      material.roughness = wet ? roughness * 0.58 : frozen ? 0.75 : roughness
      material.normalScale.setScalar(normal * (wet ? 0.58 : frozen ? 0.38 : 1))
      material.metalness = wet ? Math.max(0.065, metalness) : frozen ? 0 : metalness
    }
    forecast = weather
  }

  const sunRadiance = new T.Color(0)
  const locations = bulbs.map(() => new T.Vector3())
  const rainy = new T.Color()
  let lampRadiance = 0
  let current = -1
  let clearing = 0
  let currentMode: CityLights = 'auto'
  let exposure = 1.19
  let flash = 0
  let westBank = false
  const lightning = new T.Color(0x96a5fc)
  function setHour(
    value: number, mode: CityLights = 'auto', weather: Weather = 'cloud',
    opening = 0, strength = 0, westward = false,
  ) {
    const hour = wrapHour(value)
    const gap = weather === 'rain' ? clampFraction(opening) : 0
    const next = weather === 'rain' && gap === 0 ? clampFraction(strength) : 0
    const moved = (flash > 0) !== (next > 0) || (next > 0 && westward !== westBank)
    const changed = forecast !== weather || clearing !== gap || flash !== next || moved
    if (moved) key.shadow.needsUpdate = true
    westBank = westward
    flash = next
    if (current === hour && currentMode === mode && !changed) return
    // Keep the wet finish through the whole shower, including after the
    // last drops have fallen. No material or geometry changes on a scrub.
    if (forecast !== weather) setSurfaces(weather)
    clearing = gap
    const gold = weather === 'gold'
    const haar = weather === 'mist'
    const rain = weather === 'rain'
    const snow = weather === 'snow'
    const angle = ((hour - 12) * Math.PI) / 12
    const elevation = Math.cos(angle)
    const sun = ramp(elevation, 0, 0.6)
    const skyLight = ramp(elevation, -0.27, 0.58)
    const ember = ramp(elevation, -0.28, 0.04) * (1 - ramp(elevation, 0.04, 0.54))
    // The direct beam can reach the street through a small opening before
    // the low mist has dispersed. The bounce and the lamps follow the sky.
    const open = gold ? 1 : ramp(gap, 0, 1)
    const beam = gold ? 1 : ramp(gap, 0.07, 0.77)
    const veil = rain ? 1 - ramp(gap, 0.25, 1) : 0
    const lamps = mode === 'auto' ? automaticLight(hour, weather, gap) : mode === 'on' ? 1 : 0
    currentMode = mode
    const clearPower = 1 + 0.29 * ramp(-elevation, 0, 0.34)
    const clearHalo = 0.65 + 0.45 * ramp(-elevation, 0, 0.34)
    const powerScale = rain ? lerp(1.5, clearPower, open) : snow ? 1.84 : haar ? 1.25 : gold ? clearPower : 1
    lampRadiance = lamps * (rain ? lerp(1.35, clearHalo, open) : snow ? 1.9 : haar ? 1.8 : gold ? clearHalo : 0.65)
    west.intensity = 380 * lamps * powerScale
    south.intensity = 340 * lamps * powerScale
    for (const { light, power } of bulbs) light.intensity = power * lamps * powerScale
    for (const { material, intensity } of emissions) {
      if (material.emissiveMap) setWindowLight(material.emissiveMap, lamps)
      const level = material.emissiveMap ? ramp(lamps, 0, 0.17) * 1.32 : intensity * (1 + 2 * lamps)
      material.emissiveIntensity = mode === 'off' ? 0 : level * powerScale
    }

    // Switching the lamps at a fixed time leaves the sun, sky and exposure
    // alone, including the browser's cached sun shadow map.
    if (current === hour && !changed) return
    if (current !== hour && !flash) key.shadow.needsUpdate = true
    current = hour

    // The rising moon follows a different arc so the midnight shadows
    // do not repeat noon. Both lights fade out at the horizon.
    // Bring the low sun down the street through the tree line. The same
    // direction drives the sky disk, air light and actual shadow rays.
    // Changing just the weather must never rotate the key.
    const goldenArc = ramp(elevation, -0.26, 0) * (1 - ramp(elevation, 0.28, 1))
    const bend = goldenArc * (0.61 - 0.27 * Math.sin(angle))
    const azimuth = Math.atan2(-0.601, 0.668) - angle + bend
    const morning = goldenArc * ramp(-Math.sin(angle), 0.42, 1) * ramp(elevation, 0, 0.13)
    const pitch = Math.asin(0.438) * elevation + 0.098 * morning
    direction.value.set(
      Math.sin(azimuth) * Math.cos(pitch),
      Math.sin(pitch),
      Math.cos(azimuth) * Math.cos(pitch),
    )
    key.position.copy(direction.value).multiplyScalar(elevation < 0 ? -145 : 145)
    if (elevation < 0) key.position.applyAxisAngle(up, -0.95)
    lunar.value.copy(key.position).normalize()
    moonlight.value = open * ramp(-elevation, 0.08, 0.52)
    key.color.copy(elevation < 0 ? moon : lowSun)
    if (elevation >= 0) key.color.lerp(day, sun)
    key.intensity =
      elevation < 0
        ? 0.56 * ramp(-elevation, 0, 0.52)
        : lerp(2.6, 1.32, sun) * ramp(elevation, 0, 0.17)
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
    sunRadiance.setScalar(0)
    skyline.value.setScalar(0)
    aureole.value.setScalar(0)
    if (gold || rain) {
      const sunset = ramp(elevation, -0.21, 0.08) * (1 - ramp(elevation, 0.22, 0.8))
      key.color.lerp(honey, sunset * beam)
      // At grazing angles even a weak directional key burns a sharp sun
      // into the wet street. Under a closed cloud deck the low sun is
      // fully obscured. Start with sky fill and reveal the glint gradually.
      const covered = elevation < 0 ? 0.16 : 0.16 * ramp(elevation, 0.21, 0.72)
      key.intensity *= lerp(covered, 1.1 + 0.65 * sunset, beam * beam)
      scene.environmentIntensity *= lerp(1.52, 1.27, open)
      scene.backgroundIntensity *= lerp(0.67, 0.77, open)
      rainy.copy(zenith.value).lerp(rainSky, 0.73)
      zenith.value.lerp(blue, skyLight * 0.83)
      zenith.value.lerp(rainy, 1 - open)
      rainy.copy(horizon.value).lerp(rainSky, 0.61)
      horizon.value.lerp(rose, sunset * 0.94)
      horizon.value.lerp(rainy, 1 - open)
      skyline.value.set(0xff9d50).multiplyScalar(3.5 * sunset).lerp(rainy.copy(rainSky).multiplyScalar(0.35), 1 - open)
      rainy.copy(glow.value).multiplyScalar(0.07)
      glow.value.set(0xff7231).multiplyScalar(3.1 * ember).lerp(rainy, 1 - open)
      sunRadiance.set(0xff9b53).multiplyScalar(sunset * beam)
      aureole.value.set(0xffdc96).multiplyScalar(4 * ramp(elevation, -0.045, 0.07) * beam)
      fog.color.lerp(amber, 0.88 * sunset)
      fog.color.lerp(rainy.copy(rainSky).multiplyScalar(lerp(0.12, 0.79, skyLight)), veil)
      fog.density = lerp(fog.density + 0.0038 * sunset, 0.009, veil)
      exposure *= lerp(1.25, 1, open)
    } else if (haar || snow) {
      // Match the diffuse fill, cloud ceiling, mist and direct beam.
      // Keep shadows at dawn in haar and soften them under falling snow.
      const ceiling = haar ? morningMist : snowSky
      key.intensity *= haar ? 0.8 : 0.29
      scene.environmentIntensity *= snow ? 1.76 : 1.4
      zenith.value.lerp(ceiling, 0.73)
      horizon.value.lerp(ceiling, 0.61)
      glow.value.multiplyScalar(haar ? 0.83 : 0.07)
      skyline.value.copy(ceiling).multiplyScalar(haar ? 1.6 : 0.8)
      fog.color.copy(ceiling).multiplyScalar(lerp(snow ? 0.096 : 0.12, 0.79, skyLight))
      if (haar) {
        sunRadiance.set(0xffc384).multiplyScalar(0.75 * ember * ramp(elevation, -0.015, 0.1))
        aureole.value.copy(sunRadiance).multiplyScalar(0.75)
        fog.color.lerp(pearl, ember * 0.4)
      }
      fog.density = snow ? 0.0105 : 0.014
    }
    // Shift the clear-sky fill and the distant haze together as the
    // sunset fades. Leave the warmer light from rooms and lamps alone.
    const late = ramp(-elevation, -0.008, 0.33) * open
    skyTint.setScalar(1).lerp(blueHour, late)
    scene.environmentIntensity += late * (0.285 - 0.17 * ramp(-elevation, 0.44, 1))
    fog.color.lerp(nightAir, late * 0.63)
    fog.density += 0.0017 * late
    const clearNight = snow || haar ? 0 : ramp(-elevation, 0.03, 0.32)
    fog.color.multiplyScalar(1 - 0.76 * clearNight * (1 - veil))
    hazeWeight.value = snow ? 1 : haar ? 0.62 : lerp(clearNight, 1, veil)
    storm.update(flash, scene.backgroundIntensity, westward)
    if (flash > 0) {
      // With a closed sky, reuse the obscured key and its shadow slot.
      // The diffuse boost reaches the same HDR environment as the bounces.
      key.position.copy(storm.source).multiplyScalar(145)
      key.color.copy(lightning)
      key.intensity += 0.49 * flash
      scene.environmentIntensity += 0.072 * flash
      fog.color.add(rainy.copy(lightning).multiplyScalar(0.045 * flash))
      direction.value.copy(storm.source)
      sunRadiance.copy(lightning).multiplyScalar(0.047 * flash)
    }
    // Three multiplies the entire sky node by backgroundIntensity. Fog
    // already contains the radiance wanted at the far end of the street.
    hazeLight.value.copy(fog.color).multiplyScalar(1 / scene.backgroundIntensity)
  }
  setHour(12)
  return {
    setHour,
    setShadowLimit,
    skyTint,
    air: {
      sunRadiance,
      sunDirection: direction.value,
      get flash() { return flash },
      get clearing() {
        return clearing
      },
      get lampRadiance() {
        return lampRadiance
      },
      get locations() {
        city.updateWorldMatrix(true, false)
        for (const [i, lamp] of bulbs.entries())
          locations[i]!.copy(lamp.light.position).applyMatrix4(city.matrixWorld)
        return locations
      },
    },
    get hour() {
      return current
    },
    get weather() {
      return forecast
    },
    get cityLights() {
      return currentMode
    },
    get exposure() {
      return exposure
    },
  }
}
