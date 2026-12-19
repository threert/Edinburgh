import { mkdirSync } from 'node:fs'
import { join, basename } from 'node:path'
import { MeshoptSimplifier } from 'three/addons/libs/meshopt_simplifier.module.js'
import sources from '../../notices/character/inputs.json' with { type: 'json' }
import { glb } from './glb.mjs'

const [folder, dest = join(import.meta.dirname, '../../walk/scene')] = process.argv.slice(2)
await MeshoptSimplifier.ready
mkdirSync(dest, { recursive: true })
for (const { path, sha256 } of sources.filter((s) => s.path.startsWith('walkers/'))) {
  const name = basename(path, '.glb')
  const { doc, view, write } = glb(join(folder, name + '.glb'), sha256)
  const [pos, , , , , idx] = doc.accessors
  const vertices = view(pos.bufferView)
  const stride = doc.bufferViews[pos.bufferView].byteStride
  const index = view(idx.bufferView)
  if (stride !== 52 || pos.byteOffset !== 0 || idx.componentType !== 5125) throw Error('Unexpected attribute layout')
  const grid = new Float32Array(vertices.buffer, vertices.byteOffset, vertices.length / 4)
  const indices = new Uint32Array(index.buffer, index.byteOffset, idx.count)
  // Weight normal and UV error so folds, seams and the face survive decimation.
  // Keep entire original interleaved vertices, including the four joint weights.
  const attributes = new Float32Array(pos.count * 5)
  for (let i = 0; i < pos.count; i++) attributes.set(grid.subarray(i * 13 + 3, i * 13 + 8), i * 5)
  const [simplified] = MeshoptSimplifier.simplifyWithAttributes(
    indices,
    grid,
    13,
    attributes,
    5,
    [0.008, 0.008, 0.008, 0.17, 0.17],
    null,
    24000 * 3,
    0.009,
    ['Permissive', 'Prune'],
  )
  const [remap, count] = MeshoptSimplifier.compactMesh(simplified)
  const packed = Buffer.alloc(count * stride)
  pos.min = [Infinity, Infinity, Infinity]
  pos.max = [-Infinity, -Infinity, -Infinity]
  for (let i = 0; i < remap.length; i++) {
    const id = remap[i]
    if (id === 0xffffffff) continue
    vertices.copy(packed, id * stride, i * stride, (i + 1) * stride)
    for (let j = 0; j < 3; j++) {
      const v = grid[i * 13 + j]
      pos.min[j] = Math.min(pos.min[j], v)
      pos.max[j] = Math.max(pos.max[j], v)
    }
  }
  for (const attribute of doc.accessors.slice(0, 5)) attribute.count = count
  idx.count = simplified.length
  const reduced = Buffer.from(simplified.buffer, simplified.byteOffset, simplified.byteLength)
  console.log(name, count, 'vertices', idx.count / 3, 'triangles')
  write(
    join(dest, name + '.bin'),
    new Map([
      [pos.bufferView, packed],
      [idx.bufferView, reduced],
    ]),
  )
}
