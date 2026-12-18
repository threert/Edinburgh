import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import test from 'node:test'
import { DataUtils } from 'three/webgpu'
import { addShelter } from '../tools/shelter.ts'
import { shelterGrid } from '../viewer/assets.ts'

test('rain lands on the highest triangle in either winding and misses vertical walls', () => {
  const grid = { width: 3, height: 2, ox: 10, oy: -4, scale: 2 }
  const top = new Float32Array(6)
  const roof = [10, -4, 10, 10, -3, 12, 11, -4, 10]
  const floor = [10, -4, 1, 11, -4, 1, 10, -3, 1]
  const wall = [10.25, -4, 45, 10.25, -3, 45, 10.25, -4, 42]
  addShelter(grid, top, new Float32Array([...floor, ...roof, ...wall, ...floor]))
  assert.deepEqual([...top], [10.5, 10.5, 0, 11.5, 0, 0])
})

test('the arcade roof shelters the passage and leaves the paving outside exposed', () => {
  const grid = shelterGrid
  const bytes = readFileSync(join(import.meta.dirname, '../viewer/scene/shelter.bin'))
  assert.equal(bytes.length, 2 * grid.width * grid.height)
  function top(x: number, y: number) {
    const i = Math.floor((x - grid.ox) * grid.scale)
    const j = Math.floor((y - grid.oy) * grid.scale)
    return DataUtils.fromHalfFloat(bytes.readUInt16LE(2 * (i + j * grid.width)))
  }
  for (const x of [-47, -44, -40, -33]) {
    assert(top(x, 302) > 91)
    assert(top(x, 310) > 85 && top(x, 310) < 88)
  }
})
