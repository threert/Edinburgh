import * as T from 'three/webgpu'

// A single linear-light lookup for dark rooms, incandescent light and cooler
// shop windows. All panes share one material, including in secondary rays.
const colours = [0x000000, 0xffdb9e, 0x000000, 0x976442, 0xffb865, 0x000000, 0x000000, 0xa9b6c5]

// Eight switch-on times per colour, packed into a stationary lookup.
// Moving vertically through the rows lights rooms in the same order
// on every evening, including in the reflected street.
const groups = 8
const rooms = colours.length * groups
const levels = 96

export function windowMap() {
  const pixels = new Uint8Array(rooms * levels * 4)
  for (let i = 0; i < rooms; i++) {
    const c = new T.Color(colours[Math.floor(i / groups)]!)
    const on = (i % groups) / (groups - 1) * 0.78
    for (let j = 0; j < levels; j++) {
      const power = 255 * T.MathUtils.smoothstep(j / (levels - 1), on, on + 0.22)
      pixels.set([c.r * power, c.g * power, c.b * power, 255], (j * rooms + i) * 4)
    }
  }
  const map = new T.DataTexture(pixels, rooms, levels)
  map.minFilter = map.magFilter = T.LinearFilter
  map.colorSpace = T.LinearSRGBColorSpace
  map.needsUpdate = true
  return map
}

export function setWindowLight(map: T.Texture, level: number) {
  map.offset.y = (level - 0.5) * (1 - 1 / levels)
}

// Only the untextured 'window' groups use these UVs. A pane is a pair of
// triangles sharing the diagonal (0,2). Leave irregular trim unlit.
export function mapWindows(g: T.BufferGeometry) {
  const pos = g.getAttribute('position')
  const uv = g.getAttribute('uv')
  const same = (i: number, j: number) =>
    pos.getX(i) === pos.getX(j) && pos.getY(i) === pos.getY(j) && pos.getZ(i) === pos.getZ(j)
  for (let i = 0; i < pos.count; ) {
    const pane = i + 5 < pos.count && same(i, i + 3) && same(i + 2, i + 4)
    // Hash the position once at load time. Both triangles must select the
    // same texel, regardless of the order in which blocks arrive.
    const seed = Math.round(10 * (pos.getX(i) * 31 + pos.getY(i) * 17 + pos.getZ(i)))
    const room = pane ? Math.imul(seed, 0x9e3779b1) >>> 26 : 0
    const end = i + (pane ? 6 : 3)
    for (; i < end; i++) uv.setXY(i, (room + 0.5) / rooms, 0.5)
  }
}
