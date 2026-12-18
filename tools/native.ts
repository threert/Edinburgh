import { existsSync } from 'node:fs'
import manifest from '../threert.json' with { type: 'json' }
import { join, resolve } from 'node:path'
import { spawnSync, type SpawnSyncOptions } from 'node:child_process'

const root = join(import.meta.dirname, '..')
const project = join(root, 'viewer')
const output = join(root, 'dist')
const [command, ...args] = process.argv.slice(2)
function run(program: string, argv: string[], options: SpawnSyncOptions) {
  const child = spawnSync(program, argv, { stdio: 'inherit', ...options })
  if (child.error) throw child.error
  process.exitCode = child.status ?? 1
}
if (command === 'build') {
  const additive = args.includes('--additive')
  const checkout = args.find((arg) => arg !== '--additive')
  const sdk = resolve(checkout || process.env.THREERT_DIR || join(root, '..', 'ThreeRT'))
  const cli = join(sdk, 'cli', 'threert.ts')
  if (!existsSync(cli))
    throw new Error(
      'Point THREERT_DIR at a ThreeRT checkout or pass its path to npm run build -- <path>. See README.md.',
    )
  const preset = manifest.hybrid
  // Older ThreeRT checkouts still run the clock using their additive sky.
  const help = spawnSync(process.execPath, [cli, '--help'], { cwd: sdk, encoding: 'utf8' })
  if (help.error) throw help.error
  const tracedSky = help.stdout.includes('--diffuse-bounces')
  const localShadows = help.stdout.includes('--shadow-lights')
  if (!tracedSky && !additive)
    console.warn(
      'This ThreeRT version lacks traced sky visibility. Using its default indirect light.',
    )
  run(
    process.execPath,
    [
      cli,
      'build',
      'desktop',
      '--renderer',
      'hybrid',
      '--project',
      project,
      '--entry',
      'main.ts',
      '--html',
      'threert.html',
      '--assets',
      'scene',
      '--out',
      output,
      '--effects',
      preset.effects,
      '--quality',
      preset.quality,
      '--render-scale',
      String(preset.renderScale),
      '--ray-sampling',
      preset.raySampling,
      ...(tracedSky && !additive ? ['--diffuse-bounces', String(preset.diffuseBounces)] : []),
      ...(localShadows ? ['--shadow-lights', String(preset.maxShadowLights)] : []),
      '--denoiser',
      preset.denoiser,
    ],
    { cwd: sdk },
  )
} else if (command === 'start') {
  const exe = join(output, process.platform === 'win32' ? 'threert-hybrid.exe' : 'threert-hybrid')
  if (!existsSync(exe)) throw new Error('Build the native viewer first with npm run build.')
  const env: NodeJS.ProcessEnv = { ...process.env, THREERT_HWRT: process.env.THREERT_HWRT ?? '1' }
  if (process.platform === 'win32') env.WGPU_BACKEND ??= 'vulkan'
  run(exe, ['--window', '--size', '1280x720', ...args], { cwd: output, env })
} else throw new Error('Expected build or start')
