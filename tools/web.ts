// edinburgh.threert.app: `node tools/web.ts build` writes the site to web/dist (the landing page from web/site and
// docs/*.webp, the browser viewer from viewer/ under /play/). `node tools/web.ts deploy` builds, puts every scene file
// the live site does not already serve into the R2 bucket, then deploys the Worker (web/wrangler.jsonc).
//
// R2 holds each .bin as the committed Brotli bytes (geometry/<name>.bin.br) with Content-Encoding: br; JPEG and JSON
// files go up as they are. A file is sent again only when the live Worker reports a different size or MD5 for it.
import { createHash } from 'node:crypto'
import { copyFileSync, cpSync, createReadStream, mkdirSync, readdirSync, readFileSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { spawnSync } from 'node:child_process'
import { brotliDecompressSync } from 'node:zlib'
import { build, preview } from 'vite'
import manifest from '../geometry/manifest.json' with { type: 'json' }

const ORIGIN = 'https://edinburgh.threert.app'
const BUCKET = 'edinburghrt'
const root = join(import.meta.dirname, '..')
const web = join(root, 'web')
const dist = join(web, 'dist')
const config = join(web, 'wrangler.jsonc')
const hash = (algorithm: 'md5' | 'sha256', bytes: Uint8Array) =>
  createHash(algorithm).update(bytes).digest('hex')

async function site() {
  rmSync(dist, { recursive: true, force: true })
  await build({
    configFile: false,
    root: join(root, 'viewer'),
    base: '/play/',
    logLevel: 'warn',
    build: {
      outDir: join(dist, 'play'),
      emptyOutDir: true,
      target: 'es2022',
      chunkSizeWarningLimit: 4096,
    },
  })
  cpSync(join(web, 'site'), dist, { recursive: true })
  mkdirSync(join(dist, 'media'), { recursive: true })
  for (const name of readdirSync(join(root, 'docs'))) {
    if (name.endsWith('.webp')) copyFileSync(join(root, 'docs', name), join(dist, 'media', name))
  }
  console.log('Site built in web/dist.')
}

// The real Worker reads the scene from R2. Serve the verified local files
// for a walk launched from the preview page, without duplicating assets.
async function serve() {
  const server = await preview({
    configFile: false,
    root,
    appType: 'mpa',
    build: { outDir: dist },
    preview: { host: '127.0.0.1' },
    plugins: [{
      name: 'local-scene',
      configurePreviewServer(server) {
        server.middlewares.use('/scene', (req, res, next) => {
          const name = req.url?.slice(1).split('?')[0]
          if ((req.method !== 'GET' && req.method !== 'HEAD') || !name || !Object.hasOwn(manifest, name))
            return next()
          const type = name.endsWith('.jpg') ? 'image/jpeg' :
            name.endsWith('.json') ? 'application/json' : 'application/octet-stream'
          res.setHeader('Content-Type', type)
          res.setHeader('Content-Length', manifest[name as keyof typeof manifest].bytes)
          if (req.method === 'HEAD') return res.end()
          const stream = createReadStream(join(root, 'viewer', 'scene', name))
          res.once('close', () => stream.destroy())
          stream.on('error', next).pipe(res)
        })
      },
    }],
  })
  server.printUrls()
  console.log('Evening preview: ' + server.resolvedUrls?.local[0] + 'evening/')
}

function wrangler(...args: string[]) {
  const npx = process.platform === 'win32' ? 'npx.cmd' : 'npx'
  const child = spawnSync(npx, ['--yes', 'wrangler@4', ...args, '--config', config], {
    cwd: root,
    stdio: 'inherit',
    shell: process.platform === 'win32',
  })
  if (child.error) throw child.error
  if (child.status !== 0) throw new Error('wrangler ' + args.join(' ') + ' failed')
}

/** True when the live site already serves exactly these bytes for scene/<name>. */
async function stored(name: string, bytes: Uint8Array): Promise<boolean> {
  try {
    const response = await fetch(`${ORIGIN}/scene/${name}`, {
      method: 'HEAD',
      // The edge compresses JSON for a client that accepts it and then sends no Content-Length; the geometry is
      // stored compressed and keeps its length only when Brotli is accepted.
      headers: { 'accept-encoding': name.endsWith('.bin') ? 'br' : 'identity' },
      signal: AbortSignal.timeout(15000),
    })
    if (!response.ok || Number(response.headers.get('content-length')) !== bytes.length)
      return false
    // An object put in one piece has its MD5 as its ETag; one put in parts has "<hash>-<parts>".
    const md5 = /^"?([0-9a-f]{32})"?$/.exec(response.headers.get('x-object-etag') ?? '')?.[1]
    return !md5 || md5 === hash('md5', bytes)
  } catch {
    return false
  }
}

async function upload() {
  for (const [name, { bytes, sha256 }] of Object.entries(manifest)) {
    const geometry = name.endsWith('.bin')
    const file = geometry ? join(root, 'geometry', name + '.br') : join(root, 'viewer', 'scene', name)
    const data = readFileSync(file)
    if (await stored(name, data)) {
      console.log(`scene/${name}: up to date`)
      continue
    }
    const decoded = geometry ? brotliDecompressSync(data, { maxOutputLength: bytes }) : data
    if (decoded.length !== bytes || hash('sha256', decoded) !== sha256)
      throw new Error(`${file} does not match geometry/manifest.json`)
    const type = geometry
      ? 'application/octet-stream'
      : name.endsWith('.jpg')
        ? 'image/jpeg'
        : 'application/json'
    wrangler(
      'r2',
      'object',
      'put',
      `${BUCKET}/scene/${name}`,
      '--file',
      file,
      '--content-type',
      type,
      ...(geometry ? ['--content-encoding', 'br'] : []),
      '--remote',
    )
  }
}

async function check() {
  for (const path of ['/', '/play/', '/scene/city.json']) {
    const response = await fetch(ORIGIN + path, { signal: AbortSignal.timeout(15000) })
    console.log(`${response.status} ${ORIGIN}${path}`)
    await response.body?.cancel()
    if (!response.ok) process.exitCode = 1
  }
}

const [command] = process.argv.slice(2)
if (command === 'build' || command === 'preview') {
  await site()
  if (command === 'preview') await serve()
} else if (command === 'deploy') {
  await site()
  await upload()
  wrangler('deploy')
  await check()
} else throw new Error('Expected build, preview or deploy')
