import { existsSync } from 'node:fs'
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
  const sdk = resolve(args[0] || process.env.THREERT_DIR || join(root, '..', 'ThreeRT'))
  const cli = join(sdk, 'cli', 'threert.ts')
  if (!existsSync(cli))
    throw new Error(
      'Point THREERT_DIR at a ThreeRT checkout or pass its path to npm run build -- <path>. See README.md.',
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
      'world',
      '--quality',
      'balanced',
      '--render-scale',
      '0.75',
      '--ray-sampling',
      'sobol',
      '--denoiser',
      'temporal',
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
