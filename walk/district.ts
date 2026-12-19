import { MathUtils } from 'three/webgpu'
import { parseGrid, read, type HeightGrid } from './assets.ts'
import { furnished } from './forecourt.ts'
import { courtFloor, passageOpen } from './close-grade.ts'

type Anchor = { origin: readonly [number, number, number]; holding?: number }
export type District = ReturnType<typeof survey>

export function survey(
  block: HeightGrid,
  barriers: Float32Array,
  grid: HeightGrid,
  heights: Uint16Array,
  mobiles: readonly Anchor[],
) {
  const { lerp } = MathUtils
  if (block.width * block.height !== barriers.length || grid.width * grid.height !== heights.length)
    throw new Error('Invalid city collision field')
  function elevation(x: number, y: number) {
    const floor = courtFloor(x, y)
    if (floor !== undefined) return floor
    const i = (x - grid.ox) * grid.scale,
      j = (y - grid.oy) * grid.scale
    const a = Math.floor(i),
      b = Math.floor(j)
    if (a < 0 || b < 0 || a >= grid.width - 1 || b >= grid.height - 1) return 0
    const k = a + grid.width * b
    const q = heights[k]!,
      r = heights[k + 1]!,
      s = heights[k + grid.width]!,
      t = heights[k + grid.width + 1]!
    // An absent sample at a scan boundary must never pull down one foot.
    const h = q || r || s || t
    if (!h) return 0
    return 70 + 0.001 * lerp(lerp(q || h, r || h, i - a), lerp(s || h, t || h, i - a), j - b)
  }
  // The walkable mask was measured with stationary pedestrians. Restore
  // only their small footprints now that the corresponding meshes move.
  for (const {
    origin: [x, y],
    holding,
  } of mobiles) {
    const reach = Math.ceil(block.scale * (holding === undefined ? 0.63 : 0.96))
    for (let dx = -reach; dx <= reach; dx++)
      for (let dy = -reach; dy <= reach; dy++) {
        if (dx * dx + dy * dy > reach * reach) continue
        const i = Math.round((x - block.ox) * block.scale) + dx,
          j = Math.round((y - block.oy) * block.scale) + dy
        if (i < 0 || j < 0 || i >= block.width || j >= block.height) continue
        const k = i + j * block.width
        if (!barriers[k]) barriers[k] = elevation(x + dx / block.scale, y + dy / block.scale)
      }
  }
  function clear(x: number, y: number) {
    const passage = passageOpen(x, y)
    if (passage !== undefined) return passage
    const i = Math.round((x - block.ox) * block.scale),
      j = Math.round((y - block.oy) * block.scale)
    return (
      i >= 0 && j >= 0 && i < block.width && j < block.height && barriers[i + block.width * j]! > 0 && !furnished(x, y)
    )
  }
  function inside(x: number, y: number, r: number) {
    return clear(x, y) && clear(x - r, y) && clear(x + r, y) && clear(x, y - r) && clear(x, y + r)
  }
  return { elevation, inside, clear }
}

export async function district(mobiles: readonly Anchor[]): Promise<District> {
  return survey(
    parseGrid(await read('ground.json')),
    new Float32Array(await read('ground.bin')),
    parseGrid(await read('paving-height.json')),
    new Uint16Array(await read('paving-height.bin')),
    mobiles,
  )
}
