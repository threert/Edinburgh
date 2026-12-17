// EdinburghRT on Cloudflare Workers (edinburgh.threert.app). The landing page and the browser viewer are static
// assets built by tools/web.ts into web/dist. The scene comes from the R2 bucket `edinburghrt`:
//
//   /scene/<file>                 -> scene/<file>     the browser viewer (viewer/assets.ts reads '/scene/' + name)
//   /threert/scene/<file>         -> scene/<file>     the ThreeRT client package reuses the same scene bytes
//   /threert/viewer/scene/<file>  -> scene/<file>     (files.json lists them relative to /threert/)
//   /threert/<path>               -> threert/<path>   the rest of the package (files.json, app.json, game.js)
//
// Each .bin is stored Brotli-compressed (the committed geometry/<name>.bin.br bytes) with Content-Encoding: br and
// is passed through untouched; the browser decodes it. Its ETag is the SHA-256 of the decoded file from
// geometry/manifest.json. JPEG and JSON files are stored as they are.
import manifest from '../geometry/manifest.json' with { type: 'json' }

interface StoredObject {
  size: number
  httpEtag: string
  httpMetadata?: { contentType?: string; contentEncoding?: string }
}
interface StoredBody extends StoredObject {
  body: ReadableStream<Uint8Array>
}
/** The part of an R2 bucket binding this Worker uses. */
export interface Bucket {
  head(key: string): Promise<StoredObject | null>
  get(key: string): Promise<StoredBody | null>
}
export interface Env {
  SCENE: Bucket
  ASSETS: { fetch(request: Request): Promise<Response> }
}
/** Workers-only: `manual` sends an already encoded body as it is. */
type WorkerResponseInit = ResponseInit & { encodeBody?: 'automatic' | 'manual' }

const checksums: Readonly<Record<string, { sha256: string } | undefined>> = manifest
const sceneFile = /^[a-z0-9-]+\.(?:bin|jpg|json)$/
// Path segments of letters, digits, '_', '-' and '.', never starting with a dot.
const packagePath = /^(?:[A-Za-z0-9_-][A-Za-z0-9._-]*\/)*[A-Za-z0-9_-][A-Za-z0-9._-]*$/
const types: Record<string, string> = {
  bin: 'application/octet-stream',
  jpg: 'image/jpeg',
  json: 'application/json; charset=utf-8',
  js: 'text/javascript; charset=utf-8',
  mjs: 'text/javascript; charset=utf-8',
  wasm: 'application/wasm',
  png: 'image/png',
  webp: 'image/webp',
  txt: 'text/plain; charset=utf-8',
}
const cors = {
  'access-control-allow-origin': '*',
  'access-control-expose-headers': 'ETag, Content-Encoding, Content-Length, X-Object-ETag',
}

/** The bucket key a request path reads, or null when the Worker does not serve that path. */
export function objectKey(pathname: string): string | null {
  for (const prefix of ['/scene/', '/threert/scene/', '/threert/viewer/scene/']) {
    if (pathname.startsWith(prefix)) {
      const name = pathname.slice(prefix.length)
      return sceneFile.test(name) ? 'scene/' + name : null
    }
  }
  if (pathname.startsWith('/threert/')) {
    const path = pathname.slice('/threert/'.length)
    return packagePath.test(path) ? 'threert/' + path : null
  }
  return null
}

function served(pathname: string) {
  return pathname.startsWith('/scene/') || pathname.startsWith('/threert/')
}

function sameTag(header: string | null, etag: string) {
  if (!header) return false
  const bare = (tag: string) => tag.trim().replace(/^W\//, '')
  return header.split(',').some((tag) => tag.trim() === '*' || bare(tag) === bare(etag))
}

function notFound() {
  return new Response('Not found\n', {
    status: 404,
    headers: { ...cors, 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store' },
  })
}

async function serve(request: Request, env: Env, key: string): Promise<Response> {
  const scene = key.startsWith('scene/')
  const known = scene ? checksums[key.slice('scene/'.length)]?.sha256 : undefined
  const condition = request.headers.get('if-none-match')
  const headers = new Headers({
    ...cors,
    // The scene changes only with a new release of the repository; package files change with every client build.
    'cache-control': scene ? 'public, max-age=2592000' : 'public, max-age=300',
    'x-content-type-options': 'nosniff',
  })
  if (known) {
    headers.set('etag', `"${known}"`)
    if (sameTag(condition, `"${known}"`)) return new Response(null, { status: 304, headers })
  }
  // A package file's ETag is the object's own, so a conditional request asks the bucket first.
  let meta: StoredObject | null = null
  if (condition && !known) {
    meta = await env.SCENE.head(key)
    if (!meta) return notFound()
    if (sameTag(condition, meta.httpEtag)) {
      headers.set('etag', meta.httpEtag)
      return new Response(null, { status: 304, headers })
    }
  }
  let object: StoredObject | null
  let body: ReadableStream<Uint8Array> | null = null
  if (request.method === 'HEAD') object = meta ?? (await env.SCENE.head(key))
  else {
    const full = await env.SCENE.get(key)
    object = full
    body = full?.body ?? null
  }
  if (!object) return notFound()
  if (!known) headers.set('etag', object.httpEtag)
  const extension = key.slice(key.lastIndexOf('.') + 1)
  headers.set(
    'content-type',
    (scene ? types[extension] : object.httpMetadata?.contentType) ??
      types[extension] ??
      'application/octet-stream',
  )
  const encoding = object.httpMetadata?.contentEncoding
  if (encoding) headers.set('content-encoding', encoding)
  headers.set('content-length', String(object.size))
  // tools/web.ts compares this with the local file before it uploads one again.
  headers.set('x-object-etag', object.httpEtag)
  const init: WorkerResponseInit = { headers, encodeBody: 'manual' }
  return new Response(body, init)
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const { pathname } = new URL(request.url)
    if (!served(pathname)) return env.ASSETS.fetch(request)
    if (request.method === 'OPTIONS') {
      return new Response(null, {
        status: 204,
        headers: {
          ...cors,
          'access-control-allow-methods': 'GET, HEAD, OPTIONS',
          'access-control-allow-headers': '*',
          'access-control-max-age': '86400',
        },
      })
    }
    if (request.method !== 'GET' && request.method !== 'HEAD') {
      return new Response('Method not allowed\n', {
        status: 405,
        headers: { ...cors, allow: 'GET, HEAD, OPTIONS' },
      })
    }
    const key = objectKey(pathname)
    return key ? serve(request, env, key) : notFound()
  },
}
