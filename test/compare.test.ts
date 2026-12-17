import assert from 'node:assert/strict'
import { join } from 'node:path'
import test from 'node:test'
import { comparison } from '../tools/compare-options.ts'

test('the live and offline references keep separate sample budgets and output folders', () => {
  for (const [flags, folder, size, frames, samples, bounces] of [
    [[], 'out', '512x288', 16, 8, 5],
    [['--hd'], join('out', 'hd'), '1280x720', 32, 8, 5],
    [['--offline'], join('out', 'offline'), '512x288', 1, 2048, 8],
    [['--offline', '--hd'], join('out', 'offline', 'hd'), '1280x720', 1, 2048, 8],
  ] as const) {
    const c = comparison(['--paired', 'royal-mile', '17.5', ...flags])
    assert.equal(c.paired, true)
    assert.equal(c.only, 'royal-mile')
    assert.equal(c.hour, 17.5)
    assert.deepEqual(
      [c.directory, c.size, c.pathFrames, c.spp, c.bounces],
      [folder, size, frames, samples, bounces],
    )
    for (const [mode, name] of [['--cycle', 'playback'], ['--tour', 'tour'], ['--lights', 'lights']] as const)
      assert.equal(comparison([mode, ...flags]).directory, join(folder, name))
  }
})

test('reject incompatible replays, unknown views and invalid hours before loading the scene', () => {
  assert.equal(comparison(['--cycle', 'rain']).only, 'rain')
  assert.equal(comparison(['crown', '0']).hour, 0)
  for (const args of [
    ['--paired', '--lights'], ['--tour', '--cycle'], ['--lights', 'entrance'],
    ['--cycle', 'rain', '6'], ['--tour', 'crown'], ['constructor'], [''], ['rain', ''],
    ['rain', '24'], ['rain', 'NaN'], ['rain', '0', '12'], ['--offlne'],
  ])
    assert.throws(() => comparison(args))
})
