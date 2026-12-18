// Refresh the six optional movies in web/site/evening. Run after a native
// build, on a machine with hardware tracing and FFmpeg with libx264.
import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { spawnSync } from 'node:child_process'
import { eveningSeconds, lastLight, moonrise } from '../viewer/evening.ts'
import type { WalkHooks } from '../viewer/main.ts'
import type { Weather } from '../viewer/weather.ts'
import { capture } from './offscreen.ts'

declare const __native: {
  sys: {
    key(key: string, code: string, down: 0 | 1, repeat: number, modifiers: number): void
    shot(path: string): void
  }
}

function sunset(dir: string, view: number, forecast: Weather, start: number, warm: number, end: number, tail: number): WalkHooks {
  function tap(code: string, modifiers = 0) {
    __native.sys.key(code, code, 1, 0, modifiers)
    __native.sys.key(code, code, 0, 0, modifiers)
  }
  return {
    hour: start,
    weather: forecast,
    before(frame) {
      if (!frame) tap('Digit' + view)
      if (frame === warm + 1) tap('KeyN', 1)
    },
    after(frame, _pose, hour, _renderer, cut, lights, weather) {
      const i = frame - warm
      if (i < 0 || i > end + tail) return
      if (cut || lights !== 'auto' || weather !== forecast) throw Error('Unexpected light change at ' + i)
      // Let temporal history settle on the final, stationary moon.
      if (i >= end && i < end + tail) return
      const index = Math.min(i, end)
      __native.sys.shot(dir + '/s' + String(index).padStart(3, '0') + '.png')
      console.log('sunset', index, hour)
    },
  }
}

const out = join(import.meta.dirname, '..', 'out', 'evening')
const film = join(out, 'film')
mkdirSync(film, { recursive: true })
const ffmpeg = spawnSync('ffmpeg', ['-hide_banner', '-encoders'], { encoding: 'utf8' })
assert(ffmpeg.stdout?.includes(' libx264 '), 'Install FFmpeg with libx264 to record the evening.')
const fps = 30
const warm = 24
const frames = fps * eveningSeconds
const tail = 18
let minutes: number[] | undefined
const filter = process.argv[2]
for (const view of [4, 7]) {
  for (const sky of ['gold', 'rain', 'snow'] as const) {
    const name = sky + view
    if (filter && name !== filter) continue
    const dir = mkdtempSync(join(out, name + '-'))
    try {
      const log = capture({
        name,
        directory: dir,
        size: '1536x864',
        frames: warm + frames + tail + 2,
        sequence: true,
        renderScale: 1,
        timeout: 610,
      }, sunset, dir, view, sky, lastLight, warm, frames, tail)
      const times = [...log.matchAll(/\[log\] sunset (\d+) ([\d.]+)/g)].map((m, i) => {
        assert.equal(Number(m[1]), i)
        return Math.floor(Number(m[2]) * 60 + 1e-8)
      })
      assert.equal(times.length, frames + 1)
      assert.equal(times[0], Math.round(lastLight * 60))
      assert.equal(times[frames], Math.round(moonrise * 60))
      minutes ??= times
      assert.deepEqual(times, minutes, 'The split view needs matching clocks')
      const encode = spawnSync('ffmpeg', [
        '-loglevel', 'error', '-y', '-framerate', String(fps), '-i', join(dir, 's%03d.png'),
        '-frames:v', String(times.length), '-vf', 'scale=1280:720:flags=lanczos:out_color_matrix=bt709,format=yuv420p',
        '-an', '-c:v', 'libx264', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709',
        '-g', String(fps), '-sc_threshold', '0', '-crf', sky === 'gold' ? '24' : '25', '-preset', 'slow',
        '-threads', '4', '-movflags', '+faststart', join(film, name + '.mp4'),
      ], { stdio: 'inherit' })
      assert.equal(encode.status, 0, 'Failed to encode ' + name)
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  }
}
assert(minutes, 'Choose gold4, rain4, snow4, gold7, rain7 or snow7')
writeFileSync(join(out, 'times.js'),
  '// Captured clock minutes at 30 fps. Regenerate with npm run gallery:evening.\nexport default ' +
  JSON.stringify(minutes) + '\n')
console.log('Preview the movies in ' + out + ' before copying film/ and times.js into web/site/evening/.')
