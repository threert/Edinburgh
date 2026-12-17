import * as T from 'three/webgpu'
import { fabric, isFabric } from './wardrobe.ts'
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
    t.anisotropy = 4
    return t
  })
  textures.set(name, texture)
  return texture
}

const surfaces = new Map<string, T.MeshStandardMaterial>()
async function surface(tag: string, r: number, m: number, e: number, hue?: RGB) {
  const id = [tag, r, m, e, hue].join('/')
  const cached = surfaces.get(id)
  if (cached) return cached
  const mat = new T.MeshStandardMaterial({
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
  surfaces.set(id, mat)
  return mat
}

// The original file is Z-up, in metres. Rebase the square before tracing rays.
export const origin = [-14, 320, 87] as const
export async function buildScene(scene: T.Scene) {
  scene.background = await environment('clouds')
  scene.environment = await environment('sky')
  scene.backgroundIntensity = 0.77
  scene.environmentIntensity = 0.235

  const city = new T.Group()
  city.rotation.x = -Math.PI / 2
  city.position.set(-origin[0], -origin[2], origin[1])
  scene.add(city)

  // Each material group stores positions, normals, linear vertex colors and UVs, in that order.
  const parts = parseBlocks(await read('city.json'))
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
      if (tag === 'walker-cloth') g.setAttribute('rainwear', g.getAttribute('uv'))
      const mesh = new T.Mesh(g, await surface(tag, r, m, e, hue))
      mesh.castShadow = mesh.receiveShadow = true
      city.add(mesh)
    }
    if (offset !== data.byteLength) throw Error('bad ' + part.name)
  }
  const sun = new T.DirectionalLight(0xffe4c7, 1.32)
  sun.position.set(-0.601, 0.438, 0.668)
  sun.castShadow = true
  scene.add(sun, new T.HemisphereLight(0xfffaff, 0xa29aa0, 1.58))
  scene.fog = new T.FogExp2(0xa8a4aa, 0.0005)
}
