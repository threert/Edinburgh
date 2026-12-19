import * as T from 'three/webgpu'
import { runningSpeed, walkingSpeed } from './locomotion.ts'

export function runWeight(speed: number) {
  return T.MathUtils.smoothstep(speed, walkingSpeed + 0.16, runningSpeed - 0.12)
}

// Measured distance during ground contact, pulled back to a whole cycle.
// The walk clip ends one sample before returning to the beginning.
export function strideLength(speed: number) {
  return T.MathUtils.lerp(1.502, 2.938, runWeight(speed))
}

export function loop(clip: T.AnimationClip) {
  const result = clip.clone()
  const extend = clip.name === 'walk'
  for (const t of result.tracks) {
    const n = t.times.length
    if (n < 3) continue
    const size = t.getValueSize()
    const count = extend ? n : n - 1
    // Close in the local rotation frame, respecting the quaternion double cover.
    const values = new Float32Array((count + 1) * size)
    const times = new Float32Array(count + 1)
    const quaternion = t.ValueTypeName === 'quaternion'
    for (let j = 0; j <= count; j++) {
      times[j] = (clip.duration * j) / count
      const i = j % count
      const current = i * size,
        prev = ((i + count - 1) % count) * size,
        next = ((i + 1) % count) * size
      let norm = 0
      let dotA = 0,
        dotB = 0
      for (let k = 0; k < size; k++) {
        dotA += t.values[prev + k]! * t.values[current + k]!
        dotB += t.values[next + k]! * t.values[current + k]!
      }
      for (let k = 0; k < size; k++) {
        const a = t.values[prev + k]! * (quaternion && dotA < 0 ? -1 : 1)
        const b = t.values[next + k]! * (quaternion && dotB < 0 ? -1 : 1)
        const v = t.values[current + k]! * 0.59 + (a + b) * 0.205
        values[j * size + k] = v
        norm += v * v
      }
      if (quaternion) for (let k = 0; k < size; k++) values[j * size + k] = values[j * size + k]! / Math.sqrt(norm)
    }
    t.times = times
    t.values = values
  }
  return result
}
