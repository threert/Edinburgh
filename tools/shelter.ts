// Regenerate the static rain and snow cover after editing the city meshes.
// Run npm run walk:scene, node tools/shelter.ts and npm run walk:scene again.
import { createHash } from 'node:crypto'
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { brotliCompressSync } from 'node:zlib'
import { DataUtils } from 'three/webgpu'
import { parseBlocks, shelterGrid, type HeightGrid } from '../walk/assets.ts'

// Project a block's Z-up triangles onto the same horizontal plane as the
// walker. At each texel centre keep the highest point, including overhangs.
export function addShelter(grid: HeightGrid, top: Float32Array, vertices: Float32Array) {
  const { ox, oy, width, height, scale } = grid
  for (let i = 0; i < vertices.length; i += 9) {
    const ax = (vertices[i]! - ox) * scale - 0.5
    const ay = (vertices[i + 1]! - oy) * scale - 0.5
    const bx = (vertices[i + 3]! - ox) * scale - 0.5
    const by = (vertices[i + 4]! - oy) * scale - 0.5
    const cx = (vertices[i + 6]! - ox) * scale - 0.5
    const cy = (vertices[i + 7]! - oy) * scale - 0.5
    const x0 = Math.max(0, Math.ceil(Math.min(ax, bx, cx)))
    const x1 = Math.min(width - 1, Math.floor(Math.max(ax, bx, cx)))
    if (x1 < x0) continue
    const y0 = Math.max(0, Math.ceil(Math.min(ay, by, cy)))
    const y1 = Math.min(height - 1, Math.floor(Math.max(ay, by, cy)))
    if (y1 < y0) continue
    const det = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax)
    if (det === 0) continue
    const az = vertices[i + 2]!
    const dzB = vertices[i + 5]! - az
    const dzC = vertices[i + 8]! - az
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        const b = ((x - ax) * (cy - ay) - (y - ay) * (cx - ax)) / det
        const c = ((bx - ax) * (y - ay) - (by - ay) * (x - ax)) / det
        if (b < 0 || c < 0 || b + c > 1) continue
        const idx = x + y * width
        top[idx] = Math.max(top[idx]!, az + b * dzB + c * dzC)
      }
    }
  }
}

const root = join(import.meta.dirname, '..')
export function shelter() {
  const assets = join(root, 'walk', 'scene')
  const top = new Float32Array(shelterGrid.width * shelterGrid.height)
  for (const { name, groups } of parseBlocks(JSON.parse(readFileSync(join(assets, 'city.json'), 'utf8')))) {
    const bytes = readFileSync(join(assets, name))
    let offset = bytes.byteOffset
    for (const [count] of groups) {
      addShelter(shelterGrid, top, new Float32Array(bytes.buffer, offset, count * 3))
      offset += count * 11 * Float32Array.BYTES_PER_ELEMENT
    }
  }
  return Uint16Array.from(top, DataUtils.toHalfFloat)
}

if (import.meta.main) {
  const geometry = join(root, 'walk', 'geometry')
  const file = join(geometry, 'manifest.json')
  const manifest = JSON.parse(readFileSync(file, 'utf8'))
  const bytes = Buffer.from(shelter().buffer)
  manifest['shelter.bin'] = {
    bytes: bytes.length,
    sha256: createHash('sha256').update(bytes).digest('hex'),
  }
  writeFileSync(join(geometry, 'shelter.bin.br'), brotliCompressSync(bytes))
  const sorted = Object.fromEntries(
    Object.keys(manifest)
      .sort()
      .map((key) => [key, manifest[key]]),
  )
  writeFileSync(file, JSON.stringify(sorted, null, 2) + '\n')
}
