import type { Keyframe } from './rehearsal.ts'
import type { WalkHooks } from '../viewer/main.ts'
import type { Moment } from '../walk/relight.ts'
import type { Movement } from '../walk/locomotion.ts'
import type { play } from '../walk/play.ts'

type View = ReturnType<ReturnType<typeof play>['place']>
type Playback = WalkHooks & {
  timestep: number
  state(frame: number, state: Moment): void
  stats(frame: number, stats: unknown): void
  inspect(frame: number, body: Movement, view: View, tour: number): void
}

declare const __native: {
  sys: { key(code: string, key: string, down: boolean, repeat: boolean, modifiers: object): void }
}

export function keyboard(keys: Keyframe[], fps: number, lead: number): Playback {
  return {
    timestep: 1 / fps,
    before(i) {
      for (const [t, code, hold = 1 / fps] of keys) {
        const frame = i - lead
        if (frame === Math.round(t * fps)) __native.sys.key(code, code.slice(-1), true, false, {})
        if (frame === Math.round((t + hold) * fps)) __native.sys.key(code, code.slice(-1), false, false, {})
      }
    },
    state(i, s) {
      if (i >= lead && (i - lead) % fps === 0) console.log('weather', JSON.stringify({ frame: i - lead, ...s }))
    },
    inspect(i, body, view, tour) {
      if (i >= lead && (i - lead) % fps === 0) console.log('pose', JSON.stringify({ body, view, tour }))
    },
    stats(i, data) {
      if (i < lead) return
      const s = data as Record<string, unknown>
      if (
        !s.active ||
        s.rasterReason ||
        s.reflectionMode !== 'hardware' ||
        !s.tracedSky ||
        s.skippedMeshes ||
        s.pendingMeshes ||
        s.skippedTextures
      )
        throw Error('Incomplete native frame ' + i + ' ' + JSON.stringify(s))
    },
  }
}
