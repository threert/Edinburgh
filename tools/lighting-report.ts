import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import type { CityLights } from '../viewer/lighting.ts'
import type { imageError } from './image-error.ts'

type Score = ReturnType<typeof imageError>
export type ManualLights = Exclude<CityLights, 'auto'>
export type LightingRow = Score & {
  name: string
  hour: number
  additive?: Score
  lights?: ManualLights
  first?: Score
  change?: number
}

export function captureName(name: string, hour: number, lights?: ManualLights) {
  return name + '-' + hour + 'h' + (lights ? '-lights-' + lights : '')
}

export function meanScore(scores: Score[]): Score {
  const mean = (key: keyof Score) => scores.reduce((sum, row) => sum + row[key], 0) / scores.length
  return { mae: mean('mae'), rmse: mean('rmse'), ssim: mean('ssim') }
}

// Embed original PNGs so a single file works offline or in a review attachment.
// Restrict the filenames to the validated camera names from views.ts.
export function writeReport(
  out: string,
  result: {
    rows: LightingRow[]
    average: Score
    change?: number
    additive?: Score
    first?: Score
    quality: { tracedSky: boolean; diffuseBounces: number; shadowLights?: number }
    size: string
    hybridFrames: number
    playback?: boolean
    tour?: boolean
    offline?: boolean
    pathFrames: number
    spp: number
    bounces: number
  },
) {
  const rows = result.rows.map((row) => {
    const image = (kind: string) => {
      const file = join(out, captureName(row.name, row.hour, row.lights) + '-' + kind + '.png')
      return 'data:image/png;base64,' + readFileSync(file).toString('base64')
    }
    return {
      ...row,
      path: image('path'),
      hybrid: image('hybrid'),
      baseline: row.first ? image('first') : row.additive && image('additive'),
    }
  })
  const template = readFileSync(join(import.meta.dirname, 'lighting-report.html'), 'utf8')
  const data = JSON.stringify({ ...result, rows }).replaceAll('<', '\\u003c')
  writeFileSync(
    join(out, 'lighting.html'),
    template.replace('/* CAPTURES */', () => data),
  )
}
