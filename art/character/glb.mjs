import { createHash } from 'node:crypto'
import { readFileSync, writeFileSync } from 'node:fs'

export const hash = (bytes) => createHash('sha256').update(bytes).digest('hex')

// Preserve the original texture streams, motion, hierarchy, skin and accessor layout.
// Repack only the buffer views selected by an importer.
export function glb(path, expectedHash) {
  const buf = readFileSync(path)
  if (hash(buf) !== expectedHash) throw Error('Unexpected GLB checksum for ' + path)
  const size = buf.readUInt32LE(12)
  const doc = JSON.parse(buf.toString('utf8', 20, 20 + size))
  const data = buf.subarray(28 + size)
  function view(index) {
    const { byteOffset = 0, byteLength } = doc.bufferViews[index]
    return data.subarray(byteOffset, byteOffset + byteLength)
  }
  function image(slot) {
    const m = doc.materials[0]
    const ref = m[slot] ?? m.pbrMetallicRoughness[slot]
    const image = doc.images[doc.textures[ref.index].source]
    if (image.mimeType !== 'image/jpeg') throw Error('Expected a JPEG')
    return image.bufferView
  }
  function write(destination, replacement) {
    let offset = 0
    const chunks = doc.bufferViews.map((entry, i) => {
      const bytes = replacement.get(i) ?? view(i)
      entry.byteOffset = offset
      entry.byteLength = bytes.length
      const pad = (4 - (bytes.length % 4)) % 4
      offset += bytes.length + pad
      return Buffer.concat([bytes, Buffer.alloc(pad)])
    })
    doc.buffers[0].byteLength = offset
    const json = Buffer.from(JSON.stringify(doc))
    const pad = Buffer.alloc((4 - (json.length % 4)) % 4, 32)
    const n = json.length + pad.length
    const header = Buffer.alloc(20)
    header.write('glTF')
    header.writeUInt32LE(2, 4)
    header.writeUInt32LE(28 + n + offset, 8)
    header.writeUInt32LE(n, 12)
    header.write('JSON', 16)
    const bin = Buffer.alloc(8)
    bin.writeUInt32LE(offset)
    bin.write('BIN', 4)
    const result = Buffer.concat([header, json, pad, bin, ...chunks])
    writeFileSync(destination, result)
    console.log(hash(result), destination)
  }
  return { doc, view, image, write }
}
