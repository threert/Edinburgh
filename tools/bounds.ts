// The city meshes are immutable. Compute Three's exact culling spheres in
// Node so a native launch need not scan 11.85 million vertices twice.
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { BufferAttribute, BufferGeometry } from 'three/webgpu'
import { parseBlocks } from '../viewer/assets.ts'

const root = join(import.meta.dirname, '..')
const assets = join(root, 'viewer', 'scene')
export function cullingSpheres() {
  const blocks = parseBlocks(JSON.parse(readFileSync(join(assets, 'city.json'), 'utf8')))
  const result: number[][] = []
  for (const { name, groups } of blocks) {
    const bytes = readFileSync(join(assets, name))
    let offset = bytes.byteOffset
    for (const [count] of groups) {
      const positions = new Float32Array(bytes.buffer, offset, count * 3)
      const g = new BufferGeometry()
      g.setAttribute('position', new BufferAttribute(positions, 3))
      g.computeBoundingSphere()
      const { center, radius } = g.boundingSphere!
      result.push([center.x, center.y, center.z, radius])
      offset += count * 11 * Float32Array.BYTES_PER_ELEMENT
    }
  }
  return result
}

if (import.meta.main) {
  const rows = cullingSpheres().map((row) => JSON.stringify(row))
  writeFileSync(join(root, 'geometry', 'spheres.json'), '[\n  ' + rows.join(',\n  ') + '\n]\n')
}
