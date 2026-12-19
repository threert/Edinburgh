import { DataUtils, MathUtils } from 'three/webgpu'

// The ceiling test for a falling drop is binary. The accumulated water film
// instead integrates a cone of wind directions and splashes over time.
// Blurring visibility (never height) keeps thin projections from producing
// infinitely sharp, waterproof silhouettes in the street below.
function spread(input: Float32Array, width: number, height: number, radius: number) {
  const temp = new Float32Array(input.length)
  const radiusX = Math.min(width - 1, radius),
    radiusY = Math.min(height - 1, radius)
  function pass(source: Float32Array, dest: Float32Array, n: number, lines: number, r: number, dx: number, dy: number) {
    const scale = 1 / (2 * r + 1)
    for (let j = 0; j < lines; j++) {
      const start = j * dy
      let sum = (r + 1) * source[start]!
      for (let x = 1; x <= r; x++) sum += source[start + dx * x]!
      for (let x = 0; x < n; x++) {
        dest[start + dx * x] = sum * scale
        sum += source[start + dx * Math.min(n - 1, x + r + 1)]! - source[start + dx * Math.max(0, x - r)]!
      }
    }
  }
  for (let i = 0; i < 2; i++) {
    pass(input, temp, width, height, radiusX, 1, width)
    pass(temp, input, height, width, radiusY, width, 1)
  }
}

export function rainfall(width: number, height: number, scale: number, tops: Uint16Array, ground: Float32Array) {
  if (tops.length !== width * height || ground.length !== tops.length) throw Error('Bad shelter or paving grid')
  const near = new Float32Array(tops.length),
    far = new Float32Array(tops.length)
  for (let i = 0; i < tops.length; i++) {
    const h = DataUtils.fromHalfFloat(tops[i]!) - ground[i]!
    const covered = MathUtils.smoothstep(h, 0.145, 0.29)
    const high = MathUtils.smoothstep(h, 2.6, 5.9)
    near[i] = covered * (1 - high)
    far[i] = covered * high
  }
  spread(near, width, height, Math.max(1, Math.round(0.306 * scale)))
  spread(far, width, height, Math.max(1, Math.round(0.81 * scale)))
  const exposure = new Uint8Array(tops.length)
  for (let i = 0; i < tops.length; i++) {
    exposure[i] = Math.round(255 * (1 - MathUtils.smoothstep(near[i]! + far[i]!, 0.057, 0.931)))
  }
  return exposure
}
