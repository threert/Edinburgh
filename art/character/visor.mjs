// Optional texture authoring step. The checked-in scalar mask is used by import-armor.
import { createRequire } from 'node:module'
import { join, resolve } from 'node:path'
import { glb } from './glb.mjs'
import sources from '../../notices/character/inputs.json' with { type: 'json' }
const [folder, tooling = '.'] = process.argv.slice(2)
const sharp = createRequire(resolve(tooling, 'package.json'))('sharp')
const id = sources.find((s) => s.path === 'gear/space-marine.glb')
const detail = glb(join(folder, 'space-marine.glb'), id.sha256)
const orm = detail.view(detail.image('metallicRoughnessTexture'))
const { data, info } = await sharp(orm).extractChannel('green').raw().toBuffer({ resolveWithObject: true })
// For this asset the smoked shield is the sole polished region in the
// roughness map. Follow its boundary across the UV islands and mip levels.
for (let i = 0; i < data.length; i++) {
  const t = Math.max(0, Math.min(1, (data[i] - 72) / 60))
  data[i] = Math.round(255 * (1 - t * t * (3 - 2 * t)))
}
await sharp(data, { raw: { width: info.width, height: info.height, channels: 1 } })
  .resize(2048, 2048)
  .toColourspace('b-w')
  .png({ compressionLevel: 9 })
  .toFile(join(import.meta.dirname, 'visor.png'))
