import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { locomotion } from '../walk/humanoid.ts'

/** Exercise the real skin, hierarchy and clips in Node without a GPU or image decoder. */
export async function unpack(name: string) {
  const glb = readFileSync(join(import.meta.dirname, '../walk/scene', name + '.bin'))
  const n = glb.readUInt32LE(12)
  const doc = JSON.parse(glb.toString('utf8', 20, 20 + n))
  const maps = doc.materials[0]
  const images = doc.images.map((i: { bufferView: number }) => {
    const { byteOffset, byteLength } = doc.bufferViews[i.bufferView]
    return glb.subarray(28 + n + byteOffset, 28 + n + byteOffset + byteLength)
  }) as Buffer[]
  const textures = doc.textures as { source: number }[]
  delete doc.images
  delete doc.textures
  doc.materials = doc.materials.map(() => ({}))
  glb.fill(32, 20, 20 + n)
  glb.write(JSON.stringify(doc), 20, n)
  const { scene, animations } = await new GLTFLoader().parseAsync(Uint8Array.from(glb).buffer, '')
  return { scene, animations, maps, images, textures }
}

export async function fixture(floor: (x: number, y: number) => number) {
  const data = await unpack('space-marine')
  return { ...locomotion(data.scene, data.animations, floor), ...data }
}
