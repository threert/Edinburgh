import { join } from 'node:path'
import { parseArgs } from 'node:util'
import { views } from './views.ts'

export function comparison(args: string[]) {
  const flag = { type: 'boolean' } as const
  const { values, positionals } = parseArgs({
    args,
    options: {
      paired: flag, cycle: flag, tour: flag, lights: flag, 'day-night': flag,
      hd: flag, offline: flag, adjacent: flag,
    },
    allowPositionals: true,
  })
  const { paired, cycle: playback, tour, lights: switches, hd, offline, adjacent } = values
  const dayNight = values['day-night']
  if (adjacent && !playback && !tour) throw Error('Use --adjacent with --tour or --cycle.')
  const modes = [paired, playback, tour, switches, dayNight].filter(Boolean)
  if (modes.length > 1 || positionals.length > (tour || switches || dayNight ? 0 : playback ? 1 : 2))
    throw Error('Choose [--paired] [camera [hour]], --cycle [camera], --tour, --day-night or --lights.')
  const [only, time] = positionals
  if (only !== undefined && !Object.hasOwn(views, only)) throw Error('Unknown view ' + only)
  const hour = Number(time ?? 12)
  if (!(hour >= 0 && hour < 24) || time?.trim() === '')
    throw Error('Expected an hour from 0 up to 24 (exclusive).')
  const series = playback ? 'playback' : tour ? 'tour' : switches ? 'lights' : dayNight ? 'day-night' : ''
  return {
    playback, tour, switches, dayNight, paired, offline, adjacent, only, hour,
    directory: join('out', offline ? 'offline' : '', hd ? 'hd' : '', series, adjacent ? 'adjacent' : ''),
    size: hd ? '1280x720' : '512x288',
    // Offline submission uses a single preview to build the final world.
    // The reference retraces it at full resolution with a fresh sample set.
    pathFrames: offline ? 1 : hd ? 32 : 16,
    spp: offline ? 2048 : 8,
    bounces: offline ? 8 : 5,
  } as const
}
