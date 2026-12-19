import { read as original, type HeightGrid } from '../viewer/assets.ts'
export * from '../viewer/assets.ts'

// Highest surface at the centre of each weather cell, in source metres.
export const shelterGrid: HeightGrid = { ox: -80, oy: 278, width: 1280, height: 832, scale: 8 }

type Data = `${string}.bin`
type Index = 'city.json' | 'ground.json' | 'paving-height.json'
let stream: ((name: Data) => Promise<ArrayBuffer>) | undefined
/** Browser-only prefetch. Native entry points keep their own pinned asset loader. */
export function installStream(reader: (name: Data) => Promise<ArrayBuffer>) {
  stream = reader
}
export function read(name: Data): Promise<ArrayBuffer>
export function read(name: Index): Promise<unknown>
export function read(name: Data | Index) {
  if (name.endsWith('.bin')) return (stream ?? original)(name as Data)
  return original(name as Index)
}
