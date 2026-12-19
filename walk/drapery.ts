import * as T from 'three/webgpu'

// Sixteen backlit textiles, including roller blinds, drawn curtains and
// half-height café curtains. The linear transmittance texture is shared
// by all the recessed windows. Each tile has a dark border for mipmapping.
const cols = 4,
  width = 64,
  height = 96,
  margin = 3
export function sashUV(out: number[], seed: number, right: boolean, upper: boolean) {
  // Use different hash bits than the electrical circuit. Changing the
  // window covering has no effect on when a flat switches its lights on.
  const mixed = Math.imul(seed ^ (seed >>> 15), 0x2c1b3c6d)
  const tile = (mixed ^ (mixed >>> 16)) & 15
  out.push(
    ((tile % cols) + (right ? width - margin : margin) / width) / cols,
    ((tile >> 2) + (upper ? height - margin : margin) / height) / cols,
  )
}
export function drapery() {
  const w = width * cols,
    h = height * cols
  const pixels = new Uint8Array(w * h * 4)
  const { cos, sin, abs, min, exp } = Math
  const { clamp, smoothstep } = T.MathUtils
  for (let tile = 0; tile < 16; tile++) {
    const type = tile % 4,
      variation = tile >> 2
    const centre = 0.5 + 0.28 * cos(tile * 11.1)
    const level = [1, 0.49, 0.88, 0.71][variation]!
    const valance = 0.91 - variation * 0.137
    for (let y = 0; y < height; y++)
      for (let x = 0; x < width; x++) {
        const u = (x + 0.5 - margin) / (width - 2 * margin),
          v = (y + 0.5 - margin) / (height - 2 * margin)
        const edge = min(u, 1 - u, v, 1 - v)
        const frame = abs(u - 0.5) < 0.016 || abs(v - 0.5) < 0.015 || edge < 0.024
        const fold = 0.67 + 0.245 * cos(u * 67 + tile + v * 1.62) + 0.085 * sin(u * 103 - v * 2)
        const glow = 0.21 + 0.52 * exp(-3.8 * (u - centre) ** 2 - 3.2 * (v - 0.685) ** 2) + 0.22 * v
        const left = 0.06 + 0.084 * variation + 0.09 * v * v
        const right = 0.846 + 0.076 * sin(tile * 3.5) - 0.13 * v * v
        let transmission = u < left || u > right ? 0.186 * fold : 1
        if (type === 1 && v > valance) transmission = 0.1 + 0.06 * cos(v * 123)
        if (type === 2 && v < 0.435 + 0.019 * sin(33 * u)) transmission = 0.275 * fold
        if (type === 3) transmission *= 0.75 * fold
        const luminance = frame ? 0.015 : glow * level * transmission * (0.47 + 0.53 * smoothstep(edge, 0, 0.175))
        const value = 255 * clamp(luminance, 0, 1)
        const i = 4 * (x + (tile % cols) * width + w * (y + variation * height))
        pixels[i] = value
        pixels[i + 1] = value * (0.98 - 0.09 * (1 - transmission))
        pixels[i + 2] = value * (0.96 - 0.21 * (1 - transmission))
        pixels[i + 3] = 255
      }
  }
  const map = new T.DataTexture(pixels, w, h)
  map.colorSpace = T.LinearSRGBColorSpace
  map.generateMipmaps = true
  map.magFilter = T.LinearFilter
  map.minFilter = T.LinearMipmapLinearFilter
  map.needsUpdate = true
  return map
}
