import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import type { imageError } from './image-error.ts'

type Score = ReturnType<typeof imageError>
export type LightingRow = Score & { name: string; hour: number; additive?: Score }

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
    additive?: Score
    quality: { tracedSky: boolean; diffuseBounces: number }
    size: string
    hybridFrames: number
    playback?: boolean
    tour?: boolean
    pathFrames: number
    spp: number
    bounces: number
  },
) {
  const rows = result.rows.map((row) => {
    const image = (kind: string) => {
      const file = join(out, row.name + '-' + row.hour + 'h-' + kind + '.png')
      return 'data:image/png;base64,' + readFileSync(file).toString('base64')
    }
    return {
      ...row,
      path: image('path'),
      hybrid: image('hybrid'),
      baseline: row.additive && image('additive'),
    }
  })
  const template = readFileSync(join(import.meta.dirname, 'lighting-report.html'), 'utf8')
  const data = JSON.stringify({ ...result, rows }).replaceAll('<', '\\u003c')
  writeFileSync(
    join(out, 'lighting.html'),
    template.replace('/* CAPTURES */', () => data),
  )
}
