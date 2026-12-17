import * as T from 'three/webgpu'

// A single linear-light lookup for dark rooms, incandescent light and cooler
// shop windows. All panes share one material, including in secondary rays.
const colours = [0x000000, 0xffdb9e, 0x000000, 0x976442, 0xffb865, 0x000000, 0x000000, 0xa9b6c5]

export function windowMap() {
  const pixels = new Uint8Array(colours.length * 4)
  colours.forEach((hex, i) => {
    const c = new T.Color(hex)
    pixels.set([c.r * 255, c.g * 255, c.b * 255, 255], i * 4)
  })
  const map = new T.DataTexture(pixels, colours.length, 1)
  map.colorSpace = T.LinearSRGBColorSpace
  map.needsUpdate = true
  return map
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
    const room = pane ? Math.imul(seed, 0x9e3779b1) >>> 29 : 0
    const end = i + (pane ? 6 : 3)
    for (; i < end; i++) uv.setXY(i, (room + 0.5) / colours.length, 0.5)
  }
}
