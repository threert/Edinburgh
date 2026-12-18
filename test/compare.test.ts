import assert from 'node:assert/strict'
import { join } from 'node:path'
import test from 'node:test'
import { comparison } from '../tools/compare-options.ts'
import { dayObservations, dayTick } from '../tools/cycle.ts'
import { tourFrame, tourFrames } from '../tools/tour.ts'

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
    for (const [mode, name] of [
      ['--cycle', 'playback'], ['--tour', 'tour'], ['--lights', 'lights'], ['--day-night', 'day-night'],
    ] as const)
      assert.equal(comparison([mode, ...flags]).directory, join(folder, name))
  }
})

test('reject incompatible replays, unknown views and invalid hours before loading the scene', () => {
  assert.equal(comparison(['--cycle', 'rain']).only, 'rain')
  assert.equal(comparison(['crown', '0']).hour, 0)
  for (const args of [
    ['--day-night', '--lights'], ['--day-night', 'rain'], ['--paired', '--day-night'],
    ['--paired', '--lights'], ['--tour', '--cycle'], ['--lights', 'entrance'],
    ['--cycle', 'rain', '6'], ['--tour', 'crown'], ['constructor'], [''], ['rain', ''],
    ['rain', '24'], ['rain', 'NaN'], ['rain', '0', '12'], ['--offlne'],
  ])
    assert.throws(() => comparison(args))
})

test('adjacent frames require a continuous replay and keep their own output', () => {
  for (const args of [[], ['--lights'], ['--day-night'], ['--paired'], ['rain', '12']])
    assert.throws(() => comparison(['--adjacent', ...args]), /--tour or --cycle/)
  for (const [flag, dir] of [['--tour', 'tour'], ['--cycle', 'playback']] as const) {
    const c = comparison(['--adjacent', '--offline', '--hd', flag])
    assert.equal(c.directory, join('out', 'offline', 'hd', dir, 'adjacent'))
    assert.equal(c.spp, 2048)
  }
})

test('each replay takes five groups of seven successive frames, including midnight', () => {
  const tour = Array.from({ length: tourFrames }, (_, i) => tourFrame(i, '512x288', true))
    .filter((frame) => frame.observe)
  const day = dayObservations(true)
  assert.deepEqual(day.filter((_, i) => i % 7 === 3), [6, 6.5, 17.5, 18, 0])
  assert.deepEqual(tour.filter((_, i) => i % 7 === 3).map((f) => f.hour), [6.1, 12.6, 18.1, 0.6, 1.8])
  for (const times of [day, tour.map((f) => f.hour)]) {
    assert.equal(times.length, 35)
    const ticks = times.map(dayTick)
    for (let i = 1; i < ticks.length; i++)
      assert.equal(ticks[i]! - ticks[i - 1]! === 1, i % 7 !== 0)
  }
  for (let i = 1; i < tour.length; i++) {
    if (i % 7 === 0) continue
    assert.equal(tour[i]!.name, tour[i - 1]!.name)
    assert.equal(tour[i]!.index, tour[i - 1]!.index + 1)
  }
})
