// Only storage is compressed. Restore the exact bytes used by Three.js and by ThreeRT.
import { createHash } from 'node:crypto'
import { existsSync, readFileSync, writeFileSync, renameSync } from 'node:fs'
import { join } from 'node:path'
import { brotliDecompressSync } from 'node:zlib'
import manifest from '../geometry/manifest.json' with { type: 'json' }

const root = join(import.meta.dirname, '..')
const data = join(root, 'geometry')
const assets = join(root, 'viewer', 'scene')
const hash = (bytes: Uint8Array) => createHash('sha256').update(bytes).digest('hex')
let restored = 0,
  total = 0
for (const [name, { bytes, sha256 }] of Object.entries(manifest)) {
  if (!/^[a-z0-9-]+\.(?:bin|jpg|json)$/.test(name)) throw new Error('Unexpected asset name ' + name)
  const file = join(assets, name)
  total += bytes
  if (existsSync(file) && hash(readFileSync(file)) === sha256) continue
  if (!name.endsWith('.bin')) throw new Error('Missing or modified scene asset: ' + name)
  const unpacked = brotliDecompressSync(readFileSync(join(data, name + '.br')), {
    maxOutputLength: bytes,
  })
  if (unpacked.length !== bytes || hash(unpacked) !== sha256)
    throw new Error('Geometry checksum mismatch for ' + name)
  writeFileSync(file + '.part', unpacked)
  renameSync(file + '.part', file)
  restored++
}
console.log(
  'Scene ready. Verified ' +
    Object.keys(manifest).length +
    ' files (' +
    (total / 1048576).toFixed(1) +
    ' MiB). Restored ' +
    restored +
    '.',
)
