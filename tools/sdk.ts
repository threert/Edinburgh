import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, renameSync, rmSync } from 'node:fs'
import { join, resolve } from 'node:path'

const source = 'https://github.com/meshy-dev/ThreeRT.git'
// Each entry starts with a checkout, followed by merges in order. Local
// merge IDs depend on the author and date. The resulting Git tree is fixed.
const revisions = {
  hybrid: {
    tree: '35ba4082c4d7426ba443ad8e14525dd6b30fdc4a',
    commits: [
      'ec02014fbab747b3a969fb857cdef7468797b9c9', // #440 includes #424 and #434
      '2dc8fa8edcc932a4cb1ed83a41fa4ff57715b74a', // #427
      '9d89e20afc1ffe50980a11de59c084c785667665', // #428
      '763d9e784ff0c984a6ed38f5f621a41521278460', // #432
      'd9604378e9be6dab2b92ddbe2022d64234aaaad2', // #436
      '3fafd074c893b7ba1956e24ebf89f29b27b68d21', // #437
      'a017738c0768205db4149893532d96461aa54e02', // #450 includes #447
    ],
  },
  path: {
    tree: '4a7e75c5176fb7b5c1219a0e01cfbfb9002fe1b0',
    commits: [
      '4600ccf435973071e0a114660d217169413a92d8', // #429
      '1bf68deda8b5e795ef30be6256f46ee6d0a192c2', // #422
      '31354d146ee86e50ac4b6f248e4a6a6d9c23ddac', // #430
      '4ca62c0a65a283142f7e20fbf1bc269ad9a2d333', // #431
    ],
  },
} as const
type Mode = keyof typeof revisions
const root = join(import.meta.dirname, '..')
const cache = join(root, '.local')

function checkout(mode: Mode) {
  return join(cache, 'ThreeRT-' + mode + '-' + revisions[mode].tree.slice(0, 12))
}

export function sdkDirectory(mode: Mode, override?: string): string {
  const sdk = checkout(mode)
  const local = existsSync(sdk) ? sdk : undefined
  if (mode === 'path')
    return resolve(override || process.env.THREERT_PATH_DIR || local || sdkDirectory('hybrid'))
  return resolve(override || process.env.THREERT_DIR || local || join(root, '..', 'ThreeRT'))
}

function verify(cwd: string, tree: string) {
  const actual = execFileSync('git', ['rev-parse', 'HEAD^{tree}'], { cwd, encoding: 'utf8' }).trim()
  if (actual !== tree) throw new Error(`Expected ThreeRT tree ${tree}, got ${actual} in ${cwd}`)
  try {
    execFileSync('git', ['diff', '--exit-code', '--stat', 'HEAD'], { cwd, stdio: 'inherit' })
  } catch (cause) {
    throw new Error(`Check local changes in ${cwd} before reusing this ThreeRT build.`, { cause })
  }
}

function prepare(mode: Mode) {
  const npm = process.env.npm_execpath
  if (!npm) throw new Error(`Run npm run sdk:${mode}`)
  const { commits, tree } = revisions[mode]
  const target = checkout(mode)
  if (existsSync(target)) {
    verify(target, tree)
  } else {
    mkdirSync(cache, { recursive: true })
    const cwd = mkdtempSync(join(cache, mode + '-'))
    const git = (...args: string[]) => execFileSync('git', args, { cwd, stdio: 'inherit' })
    try {
      git('init', '--quiet')
      git('fetch', '--no-tags', '--depth=64', source, ...commits)
      git('checkout', '--detach', commits[0])
      for (const commit of commits.slice(1))
        git(
          '-c', 'user.name=EdinburghRT', '-c', 'user.email=build@example.invalid',
          'merge', '--no-edit', '--no-gpg-sign', '--no-stat', commit,
        )
      verify(cwd, tree)
      execFileSync(process.execPath, [npm, 'ci'], { cwd, stdio: 'inherit' })
      renameSync(cwd, target)
    } finally {
      rmSync(cwd, { recursive: true, force: true })
    }
  }
  if (mode === 'path')
    execFileSync(process.execPath, [npm, 'run', 'build', '--', '--renderer', 'path'], {
      cwd: target,
      stdio: 'inherit',
    })
  console.log(`ThreeRT ${mode} ready in ${target}`)
}

if (import.meta.main) {
  const mode = process.argv[2]
  if (mode !== 'hybrid' && mode !== 'path') throw new Error('Expected hybrid or path')
  prepare(mode)
}
