import type { HeightGrid } from './assets.ts'

// Stair nosings, the landings and the square share the survey's metre datum.
// Keep this section independent of meshes so a foot samples the same tread
// as the one that receives its shadow. +Y runs down the passage.
export const court = {
  x0: -47.046,
  x1: -43.835,
  start: 332.035,
  end: 356.872,
  wall: -44.237,
  gate: 352.892,
  lip: 85.684,
  grade: 84.372,
  low: 83.184,
}
export const runs = [
  { at: 332.546, step: 0.374, count: 8, from: court.lip, to: court.grade },
  { at: 347.782, step: 0.367, count: 7, from: court.grade, to: court.low },
]
export function level(y: number) {
  for (const f of runs) {
    const index = Math.floor((y - f.at) / f.step) + 1
    if (index <= 0) return f.from
    if (index < f.count) return f.from - ((f.from - f.to) * index) / f.count
  }
  return court.low
}
export function podium(x: number) {
  return court.lip + Math.min(0, x + 46.98) * 0.032
}
export function courtFloor(x: number, y: number) {
  if (y < 331.196 || x < -51.71 || x > -43.33 || y > court.end) return
  if (x < -46.933 && y < 333.51) return podium(x)
  if (x < court.x0) return
  if (x > court.wall) return 85.827 + (y - 331.196) * 0.014
  return level(y)
}
export function passageOpen(x: number, y: number) {
  if (y < 331.196 || x < -51.71 || x > -43.33 || y > court.end) return
  if (y < 332.061) return
  if (x < court.x0) return y < 332.834
  if (x > -43.66) return
  if (x >= court.wall - 0.059 || y > court.gate - 0.148) return false
  if (y < 332.847) return x > -46.517
  // Projecting courses and the return door step occupy the western edge.
  return x > -46.343 + 0.0241 * (y - 333.51)
}

// Rebuild only the affected area of the two rain grids. Elevation samples
// are at grid vertices, while a shelter sample covers the centre of a cell.
export function courtSamples(grid: HeightGrid, offset: number, apply: (index: number, height: number) => void) {
  const { ox, oy, width, height, scale } = grid
  const left = Math.max(0, Math.floor((-51.71 - ox) * scale)),
    right = Math.min(width, Math.ceil((-43.33 - ox) * scale))
  const end = Math.min(height, Math.ceil((court.end - oy) * scale))
  for (let row = Math.max(0, Math.floor((331.196 - oy) * scale)); row < end; row++) {
    for (let col = left; col < right; col++) {
      const z = courtFloor(ox + (col + offset) / scale, oy + (row + offset) / scale)
      if (z !== undefined) apply(row * width + col, z)
    }
  }
}
