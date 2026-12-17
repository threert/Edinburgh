import test from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import worker, { objectKey, type Bucket, type Env } from '../web/worker.ts'
import manifest from '../geometry/manifest.json' with { type: 'json' }

const root = join(import.meta.dirname, '..')

interface Stored {
  data: Uint8Array<ArrayBuffer>
  type?: string
  encoding?: string
}
function env(objects: Record<string, Stored>) {
  const reads: string[] = []
  const meta = (key: string) => {
    const object = objects[key]
    if (!object) return null
    const httpMetadata: { contentType?: string; contentEncoding?: string } = {}
    if (object.type) httpMetadata.contentType = object.type
    if (object.encoding) httpMetadata.contentEncoding = object.encoding
    return { size: object.data.length, httpEtag: `"etag-${key}"`, httpMetadata }
  }
  const bucket: Bucket = {
    async head(key) {
      reads.push('head ' + key)
      return meta(key)
    },
    async get(key) {
      reads.push('get ' + key)
      const object = meta(key)
      const data = objects[key]?.data
      return object && data ? { ...object, body: new Blob([data]).stream() } : null
    },
  }
  const value: Env = {
    SCENE: bucket,
    ASSETS: { fetch: async (request) => new Response('asset ' + new URL(request.url).pathname) },
  }
  return { env: value, reads }
}
const request = (path: string, init?: RequestInit) =>
  worker.fetch(new Request('https://edinburgh.threert.app' + path, init), env({}).env)

test('request paths map to bucket keys', () => {
  assert.equal(objectKey('/scene/block0.bin'), 'scene/block0.bin')
  assert.equal(objectKey('/scene/kirk-n.jpg'), 'scene/kirk-n.jpg')
  assert.equal(objectKey('/threert/viewer/scene/kirk.jpg'), 'scene/kirk.jpg')
  assert.equal(objectKey('/threert/scene/block0.bin'), 'scene/block0.bin')
  assert.equal(objectKey('/threert/scene/city.json'), 'scene/city.json')
  assert.equal(objectKey('/threert/viewer/scene/city.json'), 'scene/city.json')
  assert.equal(objectKey('/threert/files.json'), 'threert/files.json')
  assert.equal(objectKey('/threert/game.js'), 'threert/game.js')
  assert.equal(objectKey('/threert/a/b_c-1.2.png'), 'threert/a/b_c-1.2.png')
  for (const path of [
    '/scene/',
    '/scene/x.txt',
    '/scene/a/b.bin',
    '/scene/%2e%2e.bin',
    '/threert/',
    '/threert/.hidden',
    '/threert/a//b',
    '/threert/a/../b',
    '/threert/viewer/scene/x.txt',
    '/threert/scene/x.txt',
    '/threert/scene/a/b.bin',
    '/play/',
  ]) {
    assert.equal(objectKey(path), null, path)
  }
})

test('geometry passes through Brotli-encoded with the manifest checksum as its ETag', async () => {
  const data = new Uint8Array([11, 22, 33, 44, 55])
  const { env: e, reads } = env({
    'scene/block0.bin': { data, type: 'application/octet-stream', encoding: 'br' },
  })
  const response = await worker.fetch(new Request('https://x/scene/block0.bin'), e)
  assert.equal(response.status, 200)
  assert.equal(response.headers.get('content-encoding'), 'br')
  assert.equal(response.headers.get('content-type'), 'application/octet-stream')
  assert.equal(response.headers.get('content-length'), '5')
  assert.equal(response.headers.get('etag'), `"${manifest['block0.bin'].sha256}"`)
  assert.equal(response.headers.get('x-object-etag'), '"etag-scene/block0.bin"')
  assert.equal(response.headers.get('access-control-allow-origin'), '*')
  assert.match(response.headers.get('cache-control') ?? '', /max-age=\d{6,}/)
  assert.deepEqual(new Uint8Array(await response.arrayBuffer()), data)
  assert.deepEqual(reads, ['get scene/block0.bin'])

  // The ThreeRT package's copy is the same object with the same headers.
  const packaged = await worker.fetch(new Request('https://x/threert/scene/block0.bin'), e)
  assert.equal(packaged.status, 200)
  for (const header of ['content-encoding', 'content-type', 'content-length', 'etag', 'cache-control']) {
    assert.equal(packaged.headers.get(header), response.headers.get(header), header)
  }
  assert.deepEqual(new Uint8Array(await packaged.arrayBuffer()), data)

  const head = await worker.fetch(new Request('https://x/scene/block0.bin', { method: 'HEAD' }), e)
  assert.equal(head.status, 200)
  assert.equal(head.headers.get('content-length'), '5')
  assert.equal(await head.text(), '')

  const cached = await worker.fetch(
    new Request('https://x/scene/block0.bin', {
      headers: { 'if-none-match': `W/"${manifest['block0.bin'].sha256}"` },
    }),
    e,
  )
  assert.equal(cached.status, 304)
  assert.deepEqual(reads, ['get scene/block0.bin', 'get scene/block0.bin', 'head scene/block0.bin'])
})

test('the ThreeRT package shares the scene objects and 404s cleanly until it is uploaded', async () => {
  const jpeg = new Uint8Array([0xff, 0xd8, 0xff])
  const { env: e, reads } = env({
    'scene/kirk.jpg': { data: jpeg, type: 'image/jpeg' },
    'threert/app.json': { data: new TextEncoder().encode('{}'), type: 'application/json' },
  })
  const shared = await worker.fetch(new Request('https://x/threert/viewer/scene/kirk.jpg'), e)
  assert.equal(shared.status, 200)
  assert.equal(shared.headers.get('content-type'), 'image/jpeg')
  assert.equal(shared.headers.get('content-encoding'), null)
  assert.equal(shared.headers.get('etag'), `"${manifest['kirk.jpg'].sha256}"`)
  assert.deepEqual(new Uint8Array(await shared.arrayBuffer()), jpeg)

  const app = await worker.fetch(new Request('https://x/threert/app.json'), e)
  assert.equal(app.status, 200)
  assert.equal(app.headers.get('etag'), '"etag-threert/app.json"')
  assert.equal(app.headers.get('cache-control'), 'public, max-age=300')
  assert.equal(await app.text(), '{}')

  const again = await worker.fetch(
    new Request('https://x/threert/app.json', {
      headers: { 'if-none-match': '"etag-threert/app.json"' },
    }),
    e,
  )
  assert.equal(again.status, 304)

  const missing = await worker.fetch(new Request('https://x/threert/files.json'), e)
  assert.equal(missing.status, 404)
  assert.equal(missing.headers.get('access-control-allow-origin'), '*')
  assert.deepEqual(reads, [
    'get scene/kirk.jpg',
    'get threert/app.json',
    'head threert/app.json',
    'get threert/files.json',
  ])
})

test('other methods, bad paths and the rest of the site', async () => {
  assert.equal((await request('/scene/block0.bin', { method: 'POST' })).status, 405)
  const preflight = await request('/threert/game.js', { method: 'OPTIONS' })
  assert.equal(preflight.status, 204)
  assert.match(preflight.headers.get('access-control-allow-methods') ?? '', /HEAD/)
  assert.equal((await request('/scene/x.txt')).status, 404)
  assert.equal((await request('/threert/')).status, 404)
  assert.equal(await (await request('/play/')).text(), 'asset /play/')
  assert.equal(await (await request('/')).text(), 'asset /')
})

test('threert.json points at files in this repository and at the live site', () => {
  const app: Record<string, unknown> = JSON.parse(
    readFileSync(join(root, 'threert.json'), 'utf8'),
  )
  for (const key of ['root', 'entry', 'html', 'assets', 'poster']) {
    const path = app[key]
    assert(typeof path === 'string' && existsSync(join(root, path)), key)
  }
  assert.equal(app.web, 'https://edinburgh.threert.app/play/')
  assert.equal(app.package, 'https://edinburgh.threert.app/threert/')
})
