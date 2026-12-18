// A matched lighting comparison, independent of the post-processed gallery.
import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import assert from 'node:assert/strict'
import { build } from 'esbuild'
import { PNG } from 'pngjs'
import { capture } from './offscreen.ts'
import { comparison } from './compare-options.ts'
import { changeError, imageError } from './image-error.ts'
import manifest from '../threert.json' with { type: 'json' }
import {
  captureName,
  meanScore,
  writeReport,
  type LightingRow,
  type ManualLights,
} from './lighting-report.ts'
import { captureSwitches } from './city-lights.ts'
import { frame, views, type View } from './views.ts'
import { captureDay, cycleFrames, dayObservations, dayTick } from './cycle.ts'
import { captureTour, tourFrames } from './tour.ts'

const root = join(import.meta.dirname, '..')
const {
  playback, tour, switches, dayNight, paired, offline, adjacent, only, hour, directory, size, pathFrames, spp, bounces,
} = comparison(process.argv.slice(2))
const out = join(root, directory)
const sdk = resolve(process.env.THREERT_DIR || join(root, '..', 'ThreeRT'))
const pathSDK = resolve(process.env.THREERT_PATH_DIR || sdk)
const binary = 'threert-path-sample' + (process.platform === 'win32' ? '.exe' : '')
const pathHost = join(pathSDK, 'path', 'target', 'release', binary)
const runtime = join(pathSDK, 'out', 'path', 'runtime.js')
const hybridFrames = playback ? cycleFrames : tour ? tourFrames : 13
const timeout = offline ? 2400 : 240
if (!existsSync(pathHost) || !existsSync(runtime))
  throw new Error('Build the ThreeRT path renderer first. See README.md or set THREERT_PATH_DIR.')

async function trace(
  name: string,
  view: View,
  hour: number,
  shadowLights: number,
  lights?: ManualLights,
) {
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
      renderPath(new PathTracedRenderer(), ${JSON.stringify(view)}, ${hour},
        ${JSON.stringify(lights ?? 'auto')}, ${shadowLights}).catch(error => {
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
        String(offline ? 1 : spp),
        ...(offline ? ['--reference-spp', String(spp)] : []),
        '--bounces',
        String(bounces),
        '--scale',
        '1',
        '--timeout',
        String(timeout),
      ],
      {
        cwd: pathSDK,
        encoding: 'utf8',
        timeout: (timeout + 20) * 1000,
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
      'Incomplete path capture. Check ' + join(out, name + '.log'),
    )
    // An older sample may accept unknown options and return its live preview.
    if (offline)
      assert(
        log.includes('offline reference spp=' + spp + ' denoiser=off'),
        'The path host did not confirm an offline render. Rebuild it with --reference-spp support.',
      )
  } finally {
    rmSync(script, { force: true })
  }
}

const entries: [string, number, View?, ManualLights?][] =
  playback || tour || switches || dayNight
    ? []
    : only
      ? [[only, hour]]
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

function hybrid(name: string, view: View, hour: number, diffuseBounces?: number) {
  const log = capture(
    {
      name,
      directory: out,
      size,
      frames: hybridFrames,
      ...(diffuseBounces ? { diffuseBounces } : {}),
    },
    frame,
    view,
    hour,
    true,
  )
  return qualityOf(log)
}

function qualityOf(log: string) {
  const last = [...log.matchAll(/\bentry (\{[^\r\n]+\})/g)].at(-1)?.[1]
  assert(last, 'Missing hybrid render statistics')
  const stats = JSON.parse(last)
  assert.equal(stats.triangles, 3950000, 'Incomplete hybrid geometry')
  return {
    shadowLights: Number(stats.lights ?? 3),
    diffuseBounces: Number(stats.diffuseBounces ?? 1),
    tracedSky: stats.tracedSky === true,
    rayWidth: Number(stats.rayWidth),
    rayHeight: Number(stats.rayHeight),
  }
}

// Run the clock once. Never pause to let the hybrid denoiser converge at
// the observation times. Each path render below uses the matching instant.
let continuous: ReturnType<typeof qualityOf> | undefined
if (playback) {
  const camera = only ?? 'royal-mile'
  const view = views[camera]
  if (!Object.hasOwn(views, camera) || !view) throw Error('Unknown view ' + camera)
  const hours = dayObservations(adjacent)
  mkdirSync(out, { recursive: true })
  const shots: Record<number, string> = {}
  for (const hour of hours) {
    const file = join(out, camera + '-' + hour + 'h-hybrid.png')
    rmSync(file, { force: true })
    shots[dayTick(hour)] = file
    entries.push([camera, hour])
  }
  continuous = qualityOf(captureDay(view, size, shots, out))
} else if (tour) {
  const { log, observations } = captureTour(size, out, true, adjacent)
  continuous = qualityOf(log)
  for (const { name, hour, view } of observations) entries.push([name, hour, view])
} else if (switches || dayNight) {
  const sites = [
    ['royal-mile', 17.5],
    ['entrance', 0],
    ['arcade', 0],
    ['rain', 0],
  ] as const
  for (const [name, lampHour] of sites) {
    const view = views[name]!
    const mode = dayNight ? 'day-night' : lampHour
    const { log, states } = captureSwitches(name, view, mode, size, hybridFrames, out)
    const settings = qualityOf(log)
    continuous ??= settings
    assert.deepEqual(settings, continuous, 'Mixed ray budgets during light switches')
    for (const { hour, lights } of states)
      entries.push(lights ? [name, hour, view, lights] : [name, hour, view])
  }
}
let quality: ReturnType<typeof hybrid> | undefined
const rows: LightingRow[] = []
let previous: { name: string; tick: number; hybrid: PNG; reference: PNG } | undefined
for (const [name, hour, pose, lights] of entries) {
  const view = pose ?? views[name]
  if (!Object.hasOwn(views, name) || !view || !(hour >= 0 && hour < 24))
    throw new Error('Expected a gallery view and an hour from 0 up to 24 (exclusive).')
  const base = captureName(name, hour, lights)
  // --paired starts from the additive build. A single launch option enables
  // the traced lighting preset so both captures reuse the same bundle.
  const baseline = paired ? hybrid(base + '-additive', view, hour) : undefined
  if (baseline?.tracedSky) throw new Error('Run npm run build -- --additive before --paired.')
  const settings =
    continuous ??
    hybrid(base + '-hybrid', view, hour, paired ? manifest.hybrid.diffuseBounces : undefined)
  if (baseline) {
    assert.equal(settings.tracedSky, true, 'The SDK must support --diffuse-bounces')
    assert.equal(settings.diffuseBounces, manifest.hybrid.diffuseBounces)
    assert.equal(settings.shadowLights, baseline.shadowLights)
    assert.equal(settings.rayWidth, baseline.rayWidth)
    assert.equal(settings.rayHeight, baseline.rayHeight)
  }
  quality ??= settings
  assert.deepEqual(settings, quality, 'Mixed ray budgets within a single run')
  await trace(base + '-path', view, hour, settings.shadowLights, lights)
  const read = (suffix: string) =>
    PNG.sync.read(readFileSync(join(out, base + '-' + suffix + '.png')))
  const reference = read('path')
  assert.equal(reference.width + 'x' + reference.height, size, 'Unexpected reference resolution')
  const current = read('hybrid')
  const metrics = imageError(current, reference)
  let change: number | undefined
  if (adjacent) {
    const tick = dayTick(hour)
    if (previous?.name === name && tick === previous.tick + 1)
      change = changeError(previous.hybrid, current, previous.reference, reference)
    previous = { name, tick, hybrid: current, reference }
  }
  rows.push({
    name,
    hour,
    ...metrics,
    ...(change !== undefined ? { change } : {}),
    ...(pose ? { pose } : {}),
    ...(lights ? { lights } : {}),
    ...(switches || dayNight ? { first: imageError(read('first'), reference) } : {}),
    ...(paired ? { additive: imageError(read('additive'), reference) } : {}),
  })
  console.log(base, metrics)
}
assert(quality)
const average = meanScore(rows)
const changes = rows.flatMap((row) => (row.change === undefined ? [] : [row.change]))
if (adjacent) assert.equal(changes.length, 5 * 6, 'Expected five sequences of seven consecutive frames')
const result = {
  size,
  ...(adjacent ? { change: changes.reduce((a, b) => a + b, 0) / changes.length } : {}),
  quality,
  hybridFrames,
  ...(playback ? { playback: true } : {}),
  ...(tour ? { tour: true } : {}),
  ...(offline ? { offline: true } : {}),
  pathFrames,
  spp,
  bounces,
  average,
  rows,
  ...(switches || dayNight ? { first: meanScore(rows.map((row) => row.first!)) } : {}),
  ...(paired ? { additive: meanScore(rows.map((row) => row.additive!)) } : {}),
}
writeFileSync(join(out, 'lighting.json'), JSON.stringify(result, null, 2) + '\n')
writeReport(out, result)
console.log('Average', average)
if (adjacent) console.log('Mean frame-to-frame RGB change error', result.change)
if (result.additive) console.log('Additive average', result.additive)
if (result.first) console.log('First frame after a switch', result.first)
console.log('Open', join(out, 'lighting.html'), 'for the interactive comparison.')
