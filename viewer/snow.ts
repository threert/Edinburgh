import * as T from 'three/webgpu'
import {
  Fn, If, cameraViewMatrix, float, frameGroup, materialColor, mix, normalWorldGeometry, positionWorld,
  smoothstep, texture, uniform, vec2, vec3, vec4, vertexColor,
} from 'three/tsl'
import { footsteps } from './tracks.ts'
import { origin } from './scene.ts'

// A periodic height field at several scales breaks up the leading edge of
// a drift. Sample again at a finer scale for variation within white areas.
function drifts() {
  const size = 512
  let state = 726
  const data = new Uint8Array(size * size)
  const coarse = new Float32Array(size * size)
  for (let step = 128; step >= 1; step /= 2) {
    const width = size / step
    const noise = Float32Array.from({ length: width * width }, () => {
      state = (Math.imul(1664525, state) + 1013904223) >>> 0
      return state / 4294967296 - 0.5
    })
    const strength = (step / 128) ** 0.39
    for (let y = 0; y < size; y++) {
      const ty = T.MathUtils.smoothstep(y % step, 0, step)
      const row = Math.floor(y / step) * width
      const next = (row + width) % noise.length
      for (let x = 0; x < size; x++) {
        const tx = T.MathUtils.smoothstep(x % step, 0, step)
        const i = Math.floor(x / step)
        const j = (i + 1) % width
        const a = T.MathUtils.lerp(noise[row + i]!, noise[row + j]!, tx)
        const b = T.MathUtils.lerp(noise[next + i]!, noise[next + j]!, tx)
        const k = y * size + x
        coarse[k] = coarse[k]! + T.MathUtils.lerp(a, b, ty) * strength
        if (step === 1) data[k] = T.MathUtils.clamp(128 + coarse[k]! * 112, 0, 255)
      }
    }
  }
  const map = new T.DataTexture(data, size, size, T.RedFormat)
  map.wrapS = map.wrapT = T.RepeatWrapping
  map.magFilter = map.minFilter = T.LinearFilter
  map.needsUpdate = true
  return map
}

const exposure = new Map([
  ['road', 0.75], ['flags', 0.95], ['paving', 0.99], ['water', 0.62],
  ['roof', 1.2], ['kirk', 1.14], ['stone', 1.02], ['plain', 1.06],
  ['blocks', 1.02], ['rubble', 1.04], ['plaster', 1],
])

export function snowCover(ceiling: (position: T.Node<'vec3'>) => T.Node<'float'>) {
  const depth = uniform(0).setGroup(frameGroup)
  const field = texture(drifts())
  const tracks = footsteps()
  function coat(mat: T.MeshStandardNodeMaterial, tag: string, normal?: T.Node<'vec3'>) {
    const catchment = exposure.get(tag)
    if (!catchment) return
    const layer = Fn(() => {
      const snow = vec2(0).toVar()
      const up = normalWorldGeometry.y
      If(depth.greaterThan(0).and(up.greaterThan(0.21)), () => {
        const sky = smoothstep(-0.24, -0.09, positionWorld.y.add(origin[2]).sub(ceiling(positionWorld)))
        const spread = smoothstep(0.21, 0.9, up).mul(sky)
        const patches = field.sample(positionWorld.xz.mul(0.058)).level(float(0))
        const detail = field.sample(positionWorld.zx.mul(0.57)).level(float(0)).r
        const grain = patches.r.mul(0.76).add(detail.mul(0.24))
        const bank = depth.mul(catchment).mul(spread).add(grain.sub(0.5).mul(1.29))
        const cover = smoothstep(0.4, 0.82, bank).mul(spread).mul(smoothstep(0, 0.15, depth))
        snow.assign(vec2(cover, detail))
      })
      return snow
    })().toVar()
    if (normal) {
      mat.normalNode = Fn(() => {
        const result = normal.toVar()
        If(layer.x.greaterThan(0), () => {
          const tilt = tracks.slope.mul(layer.x).mul(1.34)
          result.assign(result.add(cameraViewMatrix.mul(vec4(tilt.x, 0, tilt.y, 0)).xyz).normalize())
        })
        return result
      })()
    }
    mat.vertexColors = false
    mat.colorNode = Fn(() => {
      const stone = materialColor.mul(vertexColor()).toVar()
      If(layer.x.greaterThan(0), () => {
        const white = vec3(0.77, 0.87, 1).mul(layer.y.mul(0.51).add(0.72))
        const frost = white.mul(stone.g.mul(3).clamp(0, 0.23).add(0.77))
        const powder = normal ? frost.mul(tracks.sink.mul(-0.73).add(1).add(tracks.rim.mul(0.34))) : frost
        stone.assign(vec4(mix(stone.rgb, powder, layer.x), stone.a))
      })
      return stone
    })()
  }
  return { coat, tracks, depth, accepts: (tag: string) => exposure.has(tag) }
}
