import * as T from 'three/webgpu'
import spheres from '../geometry/spheres.json' with { type: 'json' }
import type { precipitation } from './precipitation.ts'
import { fabric, isFabric } from './wardrobe.ts'
import { createLighting, type Paving, type Surface } from './lighting.ts'
import { mapWindows, windowMap } from './windows.ts'
import { parseBlocks, read, type RGB } from './assets.ts'

async function environment(name: 'clouds' | 'sky') {
  const texture = new T.DataTexture(
    new Uint16Array(await read(`${name}.bin`)),
    2048,
    1024,
    T.RGBAFormat,
    T.HalfFloatType,
  )
  texture.mapping = T.EquirectangularReflectionMapping
  texture.minFilter = texture.magFilter = T.LinearFilter
  texture.needsUpdate = true
  return texture
}
const textures = new Map<string, Promise<T.Texture>>()
function map(name: string): Promise<T.Texture> {
  const cached = textures.get(name)
  if (cached) return cached
  const texture = new T.TextureLoader().loadAsync('/scene/' + name + '.jpg').then((t) => {
    t.wrapS = t.wrapT = T.RepeatWrapping
    if (!name.endsWith('-n') && !name.endsWith('-r')) t.colorSpace = T.SRGBColorSpace
    t.anisotropy = 4
    return t
  })
  textures.set(name, texture)
  return texture
}

type StreetWeather = Pick<Awaited<ReturnType<typeof precipitation>>, 'drifts' | 'normal'>

async function surface(
  surfaces: Map<string, Surface>,
  weather: StreetWeather | undefined,
  tag: string,
  r: number,
  m: number,
  e: number,
  hue?: RGB,
) {
  const id = [tag, r, m, e, hue].join('/')
  const cached = surfaces.get(id)
  if (cached) return cached
  const wettable = ['water', 'road', 'flags', 'paving'].includes(tag)
  const Standard = weather && (wettable || weather.drifts.accepts(tag)) ? T.MeshStandardNodeMaterial : T.MeshStandardMaterial
  const mat = new Standard({
    vertexColors: true,
    roughness: Math.max(0.07, r),
    metalness: m,
    side: T.DoubleSide,
  })
  if (e && hue) {
    mat.emissive.setRGB(...hue)
    mat.emissiveIntensity = e
  } else if (isFabric(tag)) {
    fabric(mat, tag)
  } else if (tag === 'window') {
    mat.transparent = true
    mat.depthWrite = false
    mat.opacity = 0.48
    mat.envMapIntensity = 1.15
    mat.emissive.set(0xffffff)
    mat.emissiveMap = windowMap()
    mat.emissiveIntensity = 0
  } else if (tag === 'paint') {
    mat.map = await map('paint')
    mat.normalMap = await map('paving-n')
    mat.normalScale.setScalar(0.16)
  } else if (tag === 'water') {
    mat.normalMap = await map('road-n')
    mat.normalScale.setScalar(0.027)
  } else if (tag !== 'plain' && tag !== 'pane') {
    mat.map = await map(tag)
    mat.color.setScalar(255 / (tag === 'stone' ? 145 : 172))
    mat.normalMap = await map(tag + '-n')
    mat.normalScale.setScalar(0.32)
    if (['road', 'flags', 'paving'].includes(tag)) {
      mat.roughnessMap = await map(tag + '-r')
      mat.normalScale.setScalar(0.21)
    }
  }
  if (weather && mat instanceof T.MeshStandardNodeMaterial) {
    if (wettable) mat.userData.threeRTReflectionNormal = true
    weather.drifts.coat(mat, tag, wettable ? weather.normal(tag === 'water') : undefined)
  }
  surfaces.set(id, mat)
  return mat
}

// The original file is Z-up, in metres. Rebase the square before tracing rays.
export const origin = [-14, 320, 87] as const
export async function buildScene(scene: T.Scene, weather?: StreetWeather) {
  const clouds = await environment('clouds')
  const sky = await environment('sky')
  const surfaces = new Map<string, Surface>()

  const city = new T.Group()
  city.rotation.x = -Math.PI / 2
  city.position.set(-origin[0], -origin[2], origin[1])
  const lampGlass: T.Mesh[] = []

  // Each material group stores positions, normals, linear vertex colors and UVs, in that order.
  const parts = parseBlocks(await read('city.json'))
  let index = 0
  for (const part of parts) {
    const data = await read(part.name)
    let offset = 0
    for (const [count, tag, r, m, e, hue] of part.groups) {
      const g = new T.BufferGeometry()
      for (const [key, width] of [
        ['position', 3],
        ['normal', 3],
        ['color', 3],
        ['uv', 2],
      ] as const) {
        g.setAttribute(
          key,
          new T.BufferAttribute(new Float32Array(data, offset, count * width), width),
        )
        offset += 4 * count * width
      }
      // Exact static bounds from tools/bounds.ts, before the city transform.
      const bounds = spheres[index++]
      if (bounds) g.boundingSphere = new T.Sphere(new T.Vector3().fromArray(bounds), bounds[3])
      if (tag === 'window') mapWindows(g)
      if (tag === 'water') g.setAttribute('puddle', g.getAttribute('uv'))
      if (tag === 'road' || tag === 'paving' || tag === 'flags')
        g.setAttribute('cobbles', g.getAttribute('uv'))
      if (tag === 'walker-cloth') g.setAttribute('rainwear', g.getAttribute('uv'))
      const mesh = new T.Mesh(g, await surface(surfaces, weather, tag, r, m, e, hue))
      mesh.castShadow = true
      if (tag === 'lamp') lampGlass.push(mesh)
      mesh.receiveShadow = !mesh.material.transparent
      city.add(mesh)
    }
    if (offset !== data.byteLength) throw Error('bad ' + part.name)
  }
  // Retain the dry values. Returning to the same forecast must give the
  // same materials regardless of how many times the weather changed.
  const paving: Paving[] = []
  for (const [id, material] of surfaces) {
    const tag = id.split('/')[0]
    if (tag === 'paving' || tag === 'road' || tag === 'flags' || tag === 'water') {
      paving.push({
        material,
        base: material.color.clone(),
        roughness: material.roughness,
        normal: material.normalScale.x,
        metalness: material.metalness,
      })
    }
  }
  const emissions = [...surfaces.values()]
    .filter((mat) => mat.emissive.getHex() !== 0)
    .map((material) => ({ material, intensity: material.emissiveIntensity }))
  // Hybrid reserves its temporal visibility channels in traversal order.
  // Put the key before the two floodlights and the eight point lights.
  const lighting = createLighting(scene, city, clouds, sky, emissions, lampGlass, paving)
  scene.add(city)
  return lighting
}

// The two native renderers can share the same raw HDR sky, whereas the TSL
// cloud shader and the fog models differ. Keep them out of lighting tests.
export function useReferenceSky(scene: T.Scene) {
  scene.backgroundNode = null
  scene.background = scene.environment
  scene.backgroundIntensity = scene.environmentIntensity
  scene.fog = null
}
