import { readFileSync, writeFileSync, mkdirSync, existsSync, renameSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { spawnSync } from 'node:child_process'
import assert from 'node:assert/strict'
import type { WalkHooks } from '../viewer/main.ts'

export type Resolution = `${number}x${number}`
interface CaptureOptions {
  name: string
  size: Resolution
  frames: number
  directory?: string
  sequence?: string
}

const root = join(import.meta.dirname, '..')
const results = join(root, 'out')

// The host resolves assets relative to the entry. A temporary sibling keeps
// the installed sample.js intact and uses the same renderer and asset table.
export function capture<Args extends unknown[]>(
  { name, size, frames, sequence, directory = 'dist' }: CaptureOptions,
  hook: (...args: Args) => WalkHooks,
  ...args: Args
): string {
  const app = join(root, directory)
  const host = join(app, process.platform === 'win32' ? 'threert-hybrid.exe' : 'threert-hybrid')
  if (!existsSync(host))
    throw new Error('Run npm run ' + (directory === 'dist-walk' ? 'build' : 'classic:build') + ' before native checks.')
  mkdirSync(results, { recursive: true })
  const timeout = sequence ? 1800 : 240
  const shot = join(results, name + '.png')
  const temporaryShot = join(results, `capture-${process.pid}.png`)
  const script = join(app, 'capture-' + process.pid + '.js')
  const env: NodeJS.ProcessEnv = {
    ...process.env,
    THREERT_HWRT: '1',
    THREERT_STORAGE_DIR: join(results, 'scratch'),
  }
  if (directory === 'dist-walk') env.THREERT_RT_UPDATE ??= 'all'
  if (process.platform === 'win32') env.WGPU_BACKEND ??= 'vulkan'
  // Node has stripped the types. The hook runs inside the native JS host, so it
  // may use its arguments and host globals but cannot close over Node values.
  const prelude = `globalThis.WALK_TEST=(${hook.toString()})(...${JSON.stringify(args)});\n`
  writeFileSync(script, prelude + readFileSync(join(app, 'sample.js'), 'utf8'), { flag: 'wx' })
  try {
    const run = spawnSync(
      host,
      [
        '--live',
        ...(sequence || directory === 'dist-walk' ? ['--runtime', join(app, 'runtime.js')] : []),
        '--frames',
        String(frames),
        '--size',
        size,
        '--script',
        script,
        '--timeout',
        String(timeout),
        ...(sequence ? ['--sequence', sequence] : ['--shot', temporaryShot]),
      ],
      {
        cwd: app,
        env,
        encoding: 'utf8',
        windowsHide: true,
        timeout: (timeout + 20) * 1000,
        maxBuffer: 16 * 1024 * 1024,
      },
    )
    if (run.error) throw run.error
    const log = run.stdout + run.stderr
    writeFileSync(join(results, name + '.log'), log)
    assert(run.status === 0 && !/validation error|panicked|\[error\]/i.test(log), log.slice(0, 1600))
    assert(
      log.includes('frames=' + frames + ' ') &&
        (sequence
          ? existsSync(join(sequence, String(frames - 1).padStart(5, '0') + '.png'))
          : existsSync(temporaryShot)),
      'Incomplete capture. Check ' + name + '.log',
    )
    let entry: unknown
    for (const [, json] of log.matchAll(/\bentry (\{[^\r\n]*\})/g)) {
      if (json) entry = JSON.parse(json)
    }
    assert(
      entry &&
        typeof entry === 'object' &&
        'active' in entry &&
        entry.active === true &&
        'reflectionMode' in entry &&
        entry.reflectionMode === 'hardware' &&
        'instances' in entry &&
        typeof entry.instances === 'number' &&
        entry.instances > 0,
      'No active hardware ray tracing. Check out/' + name + '.log',
    )
    if (!sequence) renameSync(temporaryShot, shot)
    console.log(name, frames + ' frames', size, entry.instances + ' instances, hardware RT')
    return log
  } finally {
    rmSync(script, { force: true })
    rmSync(temporaryShot, { force: true })
  }
}
