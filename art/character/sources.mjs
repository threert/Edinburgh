import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import sources from '../../notices/character/inputs.json' with { type: 'json' }
import { hash } from './glb.mjs'

const folder = process.argv[2]
if (!folder) throw Error('Specify a directory for the source files')
for (const { source, path, sha256 } of sources) {
  const output = join(folder, path)
  let bytes
  if (existsSync(output)) bytes = readFileSync(output)
  else {
    const response = await fetch(source)
    if (!response.ok) throw Error(source + ' HTTP ' + response.status)
    bytes = new Uint8Array(await response.arrayBuffer())
  }
  if (hash(bytes) !== sha256) throw Error('Unexpected source checksum for ' + path)
  if (!existsSync(output)) {
    mkdirSync(dirname(output), { recursive: true })
    writeFileSync(output, bytes, { flag: 'wx' })
  }
  console.log('Verified', output)
}
