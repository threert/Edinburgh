// A matched lighting comparison, independent of the post-processed gallery.
import { spawnSync } from 'node:child_process'
import { existsSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import assert from 'node:assert/strict'
import { build } from 'esbuild'
import { PNG } from 'pngjs'
import { capture, type Resolution } from './offscreen.ts'
import { imageError } from './image-error.ts'
import { frame, views, type View } from './views.ts'

const root = join(import.meta.dirname, '..')
const out = join(root, 'out')
const sdk = resolve(process.env.THREERT_DIR || join(root, '..', 'ThreeRT'))
const pathSDK = resolve(process.env.THREERT_PATH_DIR || sdk)
const binary = 'threert-path-sample' + (process.platform === 'win32' ? '.exe' : '')
const pathHost = join(pathSDK, 'path', 'target', 'release', binary)
const runtime = join(pathSDK, 'out', 'path', 'runtime.js')
const size: Resolution = '512x288'
const hybridFrames = 13
const pathFrames = 16,
  spp = 8,
  bounces = 5
if (!existsSync(pathHost) || !existsSync(runtime))
  throw new Error('Build the ThreeRT path renderer first. See README.md or set THREERT_PATH_DIR.')

async function trace(name: string, view: View, hour: number) {
  const script = join(out, `path-${process.pid}.js`)
  const file = join(out, name + '.png')
  // Resolve a single copy of Three. The path renderer inspects materials and
  // geometry using the classes from its own checkout.
  const three = join(pathSDK, 'node_modules', 'three', 'build')
  await build({
    stdin: {
      loader: 'ts',
      resolveDir: pathSDK,
      contents: `
      import { PathTracedRenderer } from '@threert/three/path'
      import { renderPath } from ${JSON.stringify(join(import.meta.dirname, 'path-view.ts'))}
      renderPath(new PathTracedRenderer(), ${JSON.stringify(view)}, ${hour}).catch(error => {
        console.error(error, error.stack)
        __native.sys.exit(1)
      })
    `,
    },
    bundle: true,
    outfile: script,
    target: 'es2022',
    alias: {
      three: join(three, 'three.module.js'),
      'three/webgpu': join(three, 'three.webgpu.js'),
      'three/tsl': join(three, 'three.tsl.js'),
    },
  })
  try {
    rmSync(file, { force: true })
    const run = spawnSync(
      pathHost,
      [
        '--runtime',
        runtime,
        '--script',
        script,
        '--assets',
        join(root, 'viewer'),
        '--presets',
        join(pathSDK, 'presets'),
        '--shot',
        file,
        '--size',
        size,
        '--frames',
        String(pathFrames),
        '--spp',
        String(spp),
        '--bounces',
        String(bounces),
        '--scale',
        '1',
        '--timeout',
        '240',
      ],
      {
        cwd: pathSDK,
        encoding: 'utf8',
        timeout: 260000,
        windowsHide: true,
        env: { ...process.env, THREERT_HWRT: '1' },
      },
    )
    if (run.error) throw run.error
    const log = run.stdout + run.stderr
    writeFileSync(join(out, name + '.log'), log)
    assert(
      run.status === 0 &&
        !/validation error|panicked|\[error\]/i.test(log) &&
        log.includes('frames=' + pathFrames + ' ') &&
        log.includes('Path triangles 3950000') &&
        existsSync(file),
      'Incomplete path capture. Check out/' + name + '.log',
    )
  } finally {
    rmSync(script, { force: true })
  }
}

const [only, time] = process.argv.slice(2)
const entries: [string, number][] = only
  ? [[only, Number(time ?? 12)]]
  : [
      ['royal-mile', 12],
      ['royal-mile', 17.5],
      ['royal-mile', 0],
      ['arcade', 0],
      ['entrance', 0],
      ['entrance', 12],
      ['arcade', 12],
      ['rain', 12],
      ['rain', 0],
    ]
let quality:
  | { diffuseBounces: number; tracedSky: boolean; rayWidth: number; rayHeight: number }
  | undefined
const rows: (ReturnType<typeof imageError> & { name: string; hour: number })[] = []
for (const [name, hour] of entries) {
  const view = views[name]
  if (!Object.hasOwn(views, name) || !view || !(hour >= 0 && hour < 24))
    throw new Error('Expected a gallery view and an hour from 0 up to 24 (exclusive).')
  const base = name + '-' + hour + 'h'
  const log = capture(
    { name: base + '-hybrid', size, frames: hybridFrames },
    frame,
    view,
    hour,
    true,
  )
  const last = [...log.matchAll(/\bentry (\{[^\r\n]+\})/g)].at(-1)?.[1]
  assert(last, 'Missing hybrid render statistics')
  const stats = JSON.parse(last)
  assert.equal(stats.triangles, 3950000, 'Incomplete hybrid geometry')
  const settings = {
    diffuseBounces: stats.diffuseBounces ?? 1,
    tracedSky: stats.tracedSky ?? false,
    rayWidth: stats.rayWidth,
    rayHeight: stats.rayHeight,
  }
  quality ??= settings
  assert.deepEqual(settings, quality, 'Mixed ray budgets within a single run')
  await trace(base + '-path', view, hour)
  const read = (suffix: string) =>
    PNG.sync.read(readFileSync(join(out, base + '-' + suffix + '.png')))
  const metrics = imageError(read('hybrid'), read('path'))
  rows.push({ name, hour, ...metrics })
  console.log(base, metrics)
}
const mean = (key: keyof ReturnType<typeof imageError>) =>
  rows.reduce((sum, row) => sum + row[key], 0) / rows.length
const average = { mae: mean('mae'), rmse: mean('rmse'), ssim: mean('ssim') }
const result = { size, quality, hybridFrames, pathFrames, spp, bounces, average, rows }
writeFileSync(join(out, 'lighting.json'), JSON.stringify(result, null, 2) + '\n')
console.log('Average', average)
