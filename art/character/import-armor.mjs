import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { glb } from './glb.mjs'
import sources from '../../notices/character/inputs.json' with { type: 'json' }

const [folder, destination = join(import.meta.dirname, '../../walk/scene/space-marine.bin')] = process.argv.slice(2)
function open(name) {
  const key = sources.find((s) => s.path === 'gear/' + name + '.glb')
  return glb(join(folder, name + '.glb'), key.sha256)
}
const rig = open('space-marine-rigged')
const detail = open('space-marine')
// The two versions share the same UV charts. Keep the rigged geometry,
// animation takes and the three source JPEGs.
const slots = ['baseColorTexture', 'metallicRoughnessTexture', 'normalTexture']
const replacement = new Map(slots.map((slot) => [rig.image(slot), detail.view(detail.image(slot))]))
const { doc } = rig
const primary = doc.meshes[0].primitives[0]
const layout = doc.accessors[primary.attributes.POSITION]
const indexLayout = doc.accessors[primary.indices]
const stride = doc.bufferViews[layout.bufferView].byteStride
if (stride !== 52 || indexLayout.componentType !== 5125 || indexLayout.count !== 900000)
  throw Error('Unexpected skin topology')
const vertices = Buffer.from(rig.view(layout.bufferView))
const head = doc.skins[0].joints.findIndex((n) => doc.nodes[n].name === 'Head')
if (head < 0) throw Error('Missing helmet joint')
// Keep the helmet rigid, feathering the weight change into the neck seal.
// The shell and visor stay on the original continuous surface.
for (let offset = 0; offset < vertices.length; offset += stride) {
  const j = offset + 32,
    w = offset + 36
  for (let k = 0; k < 4; k++) {
    if (vertices[j + k] !== head) continue
    const t = Math.min(1, Math.max(0, (vertices.readFloatLE(w + 4 * k) - 0.48) / 0.4))
    if (!t) continue
    const rigid = t * t * (3 - 2 * t)
    for (let l = 0; l < 4; l++) {
      const p = w + 4 * l
      vertices.writeFloatLE((1 - rigid) * vertices.readFloatLE(p) + (k === l ? rigid : 0), p)
    }
    break
  }
}
replacement.set(layout.bufferView, vertices)

// A standard glTF coating mask keeps the shield smooth at oblique angles.
// No second skinned mesh, duplicate triangles or extra transparency pass.
const mask = readFileSync(join(import.meta.dirname, 'visor.png'))
const bufferView = doc.bufferViews.push({ buffer: 0, byteOffset: 0, byteLength: mask.byteLength }) - 1
replacement.set(bufferView, mask)
const source = doc.images.push({ name: 'Visor coating', mimeType: 'image/png', bufferView }) - 1
const index = doc.textures.push({ source }) - 1
const material = doc.materials[primary.material]
material.name = 'Field suit'
material.extensions = {
  KHR_materials_clearcoat: {
    clearcoatTexture: { index },
    clearcoatFactor: 0.85,
    clearcoatRoughnessFactor: 0.065,
  },
}
doc.extensionsUsed = Object.keys(material.extensions)
rig.write(destination, replacement)
