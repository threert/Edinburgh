import { court, runs, podium, level } from './close-grade.ts'
import { Elevation, type StreetMaterials } from './millwork.ts'

const stone = 0x786958,
  coping = 0x9e9079,
  basalt = 0x564f48,
  paint = 0x22262a,
  patina = 0x46382c

// Bracket lanterns sit on the masonry piers, clear of the casements.
// Each glass envelope and its point source use the same centre.
export const sconces = [1, 4].map((i) => {
  const y = 333.51 + (21.22 * i) / 7
  return { x: -46.93 + (0.51 * i) / 7 + 0.838, y, z: level(y) + 3.21 }
})
function bracket(m: StreetMaterials, x: number, y: number, z: number) {
  const f = new Elevation(x, y, 0, 1)
  f.block(m.metal, paint, -0.084, 0.084, z - 0.178, z + 0.564, -0.826, -0.61, 1, true)
  f.block(m.metal, paint, -0.026, 0.026, z + 0.427, z + 0.469, -0.693, 0.16, 1, true)
  f.turn(0, 0).strip(m.metal, paint, -0.653, z - 0.113, -0.193, z + 0.445, 0.055, 0)
  f.turnPost(
    m.metal,
    paint,
    0,
    0,
    [
      [z - 0.338, 0.001],
      [z - 0.281, 0.057],
      [z - 0.239, 0.119],
      [z - 0.211, 0.119],
      [z - 0.211, 0.077],
    ],
    6,
  )
  f.turnPost(
    m.metal,
    paint,
    0,
    0,
    [
      [z + 0.206, 0.169],
      [z + 0.206, 0.233],
      [z + 0.238, 0.233],
      [z + 0.34, 0.063],
      [z + 0.377, 0.063],
      [z + 0.391, 0.025],
      [z + 0.438, 0.025],
    ],
    6,
  )
  for (let k = 0; k < 6; k++) {
    const q = ((k + 0.5) * Math.PI) / 3
    const side = new Elevation(x, y, Math.cos(q), Math.sin(q))
    side.quad(
      m.metal,
      paint,
      [-0.009, z - 0.216, 0.105],
      [0.009, z - 0.216, 0.105],
      [0.011, z + 0.209, 0.193],
      [-0.011, z + 0.209, 0.193],
    )
  }
}

// Cast iron sections anchored between pairs of turned end posts.
function balusters(m: StreetMaterials, f: Elevation, a: number, b: number, z: number, d: number) {
  const n = Math.ceil((b - a) / 0.152)
  for (const h of [0.118, 0.72, 0.846])
    f.block(m.metal, paint, a, b, z + h, z + h + 0.032, d - 0.024, d + 0.024, 1, true)
  for (let i = 1; i < n; i++) {
    const u = a + ((b - a) * i) / n
    f.block(m.metal, paint, u - 0.011, u + 0.011, z + 0.126, z + 0.86, d - 0.011, d + 0.011, 1, true)
    f.turnPost(
      m.metal,
      paint,
      u,
      d,
      [
        [z + 0.83, 0.015],
        [z + 0.913, 0.029],
        [z + 1, 0.001],
      ],
      5,
    )
  }
}

function newel(m: StreetMaterials, f: Elevation, u: number, z: number, d: number) {
  f.turnPost(m.metal, paint, u, d, [
    [z - 0.044, 0.082],
    [z + 0.131, 0.081],
    [z + 0.188, 0.044],
    [z + 0.703, 0.042],
    [z + 0.729, 0.066],
    [z + 0.781, 0.056],
    [z + 0.917, 0.049],
    [z + 0.945, 0.074],
    [z + 0.978, 0.042],
    [z + 1.031, 0.079],
    [z + 1.083, 0.061],
    [z + 1.117, 0.001],
  ])
}

// Replace the folded survey tiles with a continuous sandstone stair, a
// retaining wall for the upper square, and a recessed service court.
export function close(m: StreetMaterials) {
  for (const { x, y, z } of sconces) bracket(m, x, y, z)
  const f = new Elevation(0, 0),
    wall = new Elevation(0, 0, 0, 1)
  const { x0, x1, start, end, wall: x, gate, lip, low } = court
  // The pavement slopes into the door on the left of the opening.
  for (let i = 0; i < 6; i++) {
    const l = -51.71 + 0.805 * i,
      r = l + 0.805
    const zl = podium(l),
      zr = podium(r)
    f.quad(
      m.flags,
      stone,
      [l, zl, -331.196],
      [r, zr, -331.196],
      [r, zr, -333.57],
      [l, zl, -333.57],
      0.93 + (i % 3) * 0.033,
    )
    f.quad(m.dress, basalt, [l, zl - 2, -331.196], [r, zr - 2, -331.196], [r, zr, -331.196], [l, zl, -331.196])
  }
  // Dog-leg cap at the exposed end of the parapet.
  f.block(m.dress, basalt, x - 0.086, x1 + 0.202, 83.1, 86.115, -start - 0.368, -start + 0.158, 1, true)
  f.block(m.dress, coping, x - 0.119, x1 + 0.254, 86.072, 86.207, -start - 0.356, -start + 0.196, 1, true)
  f.block(m.wall, basalt, -51.73, x0, 82, 85.428, -333.71, -331.219)
  f.block(m.dress, basalt, -51.69, -51.457, 83.85, podium(-51.62), -333.57, -331.197)
  f.block(m.flags, stone, x0, x1, 82, lip, -start, -331.187, 1, true)
  const breaks = [start, ...runs.flatMap((r) => Array.from({ length: r.count }, (_, i) => r.at + i * r.step)), end]
  for (let k = 1; k < breaks.length; k++) {
    const a = breaks[k - 1]!,
      b = breaks[k]!,
      z = level((a + b) * 0.5)
    const n = Math.ceil((b - a) / 0.66)
    for (let j = 0; j < n; j++) {
      const l = a + (j * (b - a)) / n,
        r = l + (b - a) / n
      f.block(m.flags, 0x887870, x0, x + 0.042, z - 0.232, z, -r, -l, 0.941 + 0.035 * ((j + k) % 4), true)
      if (j === n - 1 && b < end)
        f.block(m.dress, coping, x0, x + 0.042, z - 0.06, z + 0.002, -r - 0.031, -r + 0.027, 0.924, true)
    }
  }
  f.block(m.wall, basalt, -47.182, -46.718, 82, lip + 0.147, -333.681, -332.124, 1, true)
  f.block(m.dress, coping, -47.243, -46.649, lip + 0.124, lip + 0.265, -333.676, -332.084, 1, true)
  // Square-side coping follows the slope in shallow stepped sections.
  const count = 12
  for (let i = 0; i < count; i++) {
    const a = start + ((end - start) * i) / count,
      b = start + ((end - start) * (i + 1)) / count
    const z = 86.058 + i * 0.031
    wall.block(m.wall, stone, a, b, 82.63, z, x, x1 + 0.075, 1, true)
    wall.block(m.dress, basalt, a, b, z - 0.153, z - 0.042, x - 0.058, x1 + 0.145, 1, true)
    wall.block(m.dress, coping, a - 0.003, b - 0.004, z - 0.045, z + 0.068, x - 0.103, x1 + 0.202, 1, true)
    wall.block(m.flags, 0x8d8176, a, b, 82.5, z - 0.193, x1, -43.281, 1, true)
    const d = x + 0.217
    newel(m, wall, a, z + 0.06, d)
    balusters(m, wall, a, b, z + 0.06, d)
    if (i === count - 1) newel(m, wall, b, z + 0.06, d)
    if (i % 2 === 0) wall.block(m.dress, basalt, a, a + 0.236, 82.61, z - 0.048, x - 0.073, x + 0.103, 1, true)
  }
  // Wall mounted handrails, including the sloping runs.
  for (const r of runs) {
    const a = r.at - r.step / 2,
      b = a + r.count * r.step
    const v = r.from + 0.872,
      t = r.to + 0.872,
      d = x - 0.156
    for (const depth of [d - 0.024, d + 0.024]) wall.strip(m.metal, paint, a, v, b, t, 0.052, depth)
    for (const h of [0.025, -0.025])
      wall.quad(
        m.metal,
        paint,
        [a, v + h, d - 0.025],
        [b, t + h, d - 0.025],
        [b, t + h, d + 0.025],
        [a, v + h, d + 0.025],
      )
    for (const u of [a, b]) {
      const z = u === a ? v : t
      wall.block(m.metal, patina, u - 0.026, u + 0.026, z - 0.027, z + 0.029, d - 0.028, x + 0.021, 1, true)
    }
  }
  // The gated end connects the two walls below the last landing.
  const centre = (x - 46.42) / 2
  f.block(m.wall, stone, -46.648, x1 + 0.17, 81.7, 86.314, -end - 0.05, -end + 0.587, 1, true)
  f.block(m.dress, coping, -46.691, x1 + 0.21, 86.313, 86.492, -end - 0.095, -end + 0.639, 1, true)
  f.block(m.timber, 0x30423c, -46.52, x, low - 0.085, low + 2.85, -gate - 0.192, -gate, 1, true)
  for (let j = -7; j <= 7; j++) {
    const u = centre + j * 0.144
    f.block(m.metal, paint, u - 0.016, u + 0.016, low, low + 2.79, -gate - 0.04, -gate + 0.114, 1, true)
  }
  for (const z of [0.34, 1.18, 2.31])
    f.block(m.metal, paint, -46.52, x, low + z, low + z + 0.047, -gate + 0.092, -gate + 0.141, 1, true)
  f.block(m.dress, basalt, -46.65, x + 0.092, low + 2.69, low + 2.916, -gate - 0.255, -gate + 0.247, 1, true)
}
