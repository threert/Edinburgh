import { Elevation, type StreetMaterials } from './millwork.ts'

// OS survey datum along the kerb. The district drops ~5 m per 100 m.
// Floors are level within each building. Shop thresholds step with the hill.
const section = [
  [-423.7, 67.4],
  [-391.6, 68.33],
  [-373.2, 68.4],
  [-349.5, 70.06],
  [-330.3, 71.19],
  [-296, 73.44],
  [-264.5, 75.23],
  [-228, 77.03],
  [-206.9, 77.92],
  [-190, 78.74],
  [-153, 80.58],
  [-127, 81.87],
  [-107, 82.89],
  [-87, 83.9],
  [-73, 84.58],
  [-62, 85.08],
  [-51, 85.55],
  [-33, 86.07],
] as const
export function highStreet(x: number) {
  let j = 1
  while (j < section.length - 1 && section[j]![0] < x) j++
  const [a, h] = section[j - 1]!,
    [b, t] = section[j]!
  return h + ((t - h) * (x - a)) / (b - a)
}

type House = {
  stone: number
  trim: number
  frame: number
  floors: number
  bays: number
  shops: number[]
  arches?: boolean
  attic?: boolean
  harl?: boolean
}
const putty = 0xd6c9ac,
  pitch = 0x2c2623,
  iron = 0x222225,
  gold = 0xc79847,
  soot = 0x433a32
// OSM ids only select the building elevation in the Edinburgh scene file.
// Number of upper floors, bay rhythm, stone, painted joinery and shop leases.
const bank: House = {
  stone: 0x625143,
  trim: 0x947e67,
  frame: 0x3a3028,
  floors: 4,
  bays: 7,
  shops: [0],
  arches: true,
  attic: true,
}
const guild: House = {
  ...bank,
  stone: 0x968576,
  trim: 0xc2af94,
  frame: 0x54463b,
  bays: 5,
  floors: 1,
  shops: [],
  attic: false,
}
const rear: House = { ...bank, stone: 0x78675b, trim: 0x9b8565, bays: 4, floors: 4, shops: [], attic: false }
const parcels: Record<string, House> = {
  '290684078': bank,
  '42438191': { stone: 0xb7ad98, trim: 0xd5c6ab, frame: putty, floors: 4, bays: 3, shops: [1] },
  '42438192': { stone: 0x98866d, trim: 0xbba488, frame: putty, floors: 4, bays: 9, shops: [2, 3, 4], attic: true },
  '42438193': { stone: 0x9c785f, trim: 0xc29979, frame: 0x493b34, floors: 4, bays: 3, shops: [5], attic: true },
  '290709849': { stone: 0xc6bda8, trim: 0x89765c, frame: 0x6e2c26, floors: 4, bays: 3, shops: [6], harl: true },
  '290709847': { stone: 0x786550, trim: 0x9f8769, frame: putty, floors: 4, bays: 4, shops: [7, 8] },
  '291358177': { stone: 0x9e8b73, trim: 0xad997f, frame: pitch, floors: 4, bays: 5, shops: [9, 10], attic: true },
  '42402002': { stone: 0x796653, trim: 0xb29d82, frame: putty, floors: 4, bays: 7, shops: [11, 12, 5] },
  '291358175': { stone: 0x8c806b, trim: 0xbfb18f, frame: pitch, floors: 3, bays: 4, shops: [6], attic: true },
  '70870593': { stone: 0x9a8469, trim: 0xc6ac87, frame: 0x4a382a, floors: 4, bays: 6, shops: [5, 12], attic: true },
  '288924185': { stone: 0x93836c, trim: 0xb7a689, frame: putty, floors: 4, bays: 4, shops: [8] },
  '70870586': { stone: 0xa39882, trim: 0xd5c5a8, frame: pitch, floors: 4, bays: 3, shops: [10], attic: true },
  '70870592': { stone: 0x7a6955, trim: 0xa48567, frame: putty, floors: 4, bays: 3, shops: [2] },
  '288924179': { stone: 0x947b5c, trim: 0xbc9a6e, frame: pitch, floors: 4, bays: 6, shops: [7, 3], attic: true },
  '70881208': { stone: 0x9e876b, trim: 0xb89a78, frame: pitch, floors: 5, bays: 10, shops: [9, 5, 12, 8] },
  '291920013': { stone: 0x998366, trim: 0xb99e7f, frame: putty, floors: 4, bays: 4, shops: [11] },
}
const colours = [
  0x312223, 0x136789, 0x74332a, 0x16443e, 0x212a39, 0x75252c, 0x26423f, 0x23626b, 0x292929, 0x412627, 0x1a3b4c,
  0x85412c, 0x1e4d62, 0x42222a,
]
export function board(row: number, blade = false): [number, number, number, number] {
  return [
    (blade ? 772 : 4) / 1024,
    1 - (row * 128 + 124) / 2048,
    (blade ? 1020 : 764) / 1024,
    1 - (row * 128 + 4) / 2048,
  ]
}
function hanging(f: Elevation, m: StreetMaterials, u: number, z: number, row: number) {
  const sign = f.turn(u, 0.15)
  const c = colours[row]!
  sign.block(m.metal, iron, -0.14, 1.37, z + 0.43, z + 0.489, -0.03, 0.03, 1, true)
  sign.strip(m.metal, iron, 0.02, z + 0.82, 0.73, z + 0.47, 0.048, 0.009)
  for (const x of [0.43, 1.04])
    sign.block(m.metal, iron, x - 0.012, x + 0.012, z + 0.22, z + 0.46, -0.014, 0.014, 1, true)
  sign.block(m.timber, c, 0.191, 1.277, z - 0.29, z + 0.27, -0.062, 0.062, 1, true)
  for (const side of [-1, 1]) {
    const edge = f.turn(u, 0.15, side)
    edge.face(
      m.sign,
      0xffffff,
      side > 0.0 ? 0.201 : -1.267,
      side > 0.0 ? 1.267 : -0.201,
      z - 0.277,
      z + 0.257,
      0.067,
      1,
      board(row, true),
    )
  }
  sign.turnPost(
    m.brass,
    gold,
    1.334,
    0,
    [
      [z + 0.395, 0.019],
      [z + 0.46, 0.064],
      [z + 0.53, 0.005],
    ],
    6,
  )
}

function shop(f: Elevation, m: StreetMaterials, l: number, r: number, z: number, h: number, row: number) {
  const c = colours[row]!,
    w = r - l,
    mid = (l + r) / 2,
    door = Math.min(1.48, w * 0.251)
  const sill = z + 0.534,
    head = h - 0.913
  f.block(m.dress, 0x847261, l, r, z - 2.85, z + 0.135, -0.6, 0.156)
  f.block(m.timber, c, l, r, z + 0.126, sill, -0.33, 0.185)
  f.block(m.timber, c, l, r, head, h, -0.16, 0.26)
  f.block(m.timber, c, l - 0.035, r + 0.035, h - 0.144, h + 0.017, -0.123, 0.389, 1.21)
  f.block(m.brass, gold, l, r, head, head + 0.033, 0.26, 0.325)
  const bw = Math.min(w * 0.41, 2.71)
  f.face(m.sign, 0xffffff, mid - bw, mid + bw, head + 0.068, h - 0.174, 0.272, 1, board(row))
  // Vitrines, recessed doors, brass rails and stepped bulkheads.
  for (const side of [-1, 1]) {
    const left = side < 0 ? l + 0.18 : mid + door / 2 + 0.064,
      right = side < 0 ? mid - door / 2 - 0.064 : r - 0.18
    const span = right - left,
      count = Math.ceil(span / 1.34)
    f.face(m.shop, 0x987150, left, right, sill, head, -0.405, 1, Math.round(31 * f.x) + row * 11 + side)
    f.block(m.timber, 0x533426, left, right, sill - 0.064, sill, -0.47, 0.243)
    f.block(m.timber, 0x714634, left, right, head - 0.09, head, -0.46, 0.18)
    f.block(m.timber, c, left, right, head - 0.454, head - 0.396, -0.046, 0.211)
    f.face(m.glass, 0xdeeafa, left, right, sill, head, 0.08)
    for (let i = 1; i < count; i++) {
      const x = left + (span * i) / count
      f.block(m.timber, c, x - 0.03, x + 0.03, sill, head, -0.019, 0.207)
    }
    for (let i = 0; i < 3; i++) {
      const shelf = sill + 0.016 + 0.46 * i
      f.block(m.timber, 0x553522, left + 0.043, right - 0.043, shelf, shelf + 0.049, -0.39, -0.012)
      const n = Math.round(span / 0.237)
      for (let j = 0; j < n; j++) {
        const x = left + (span * (j + 0.5)) / n,
          choice = (j * 11 + i * 7 + row) % 8
        if (choice === 0) continue
        f.block(
          m.timber,
          [0x402229, 0x632c1f, 0x894736, 0xb59667, 0x2a4538, 0x254e6a, 0xc3b896, 0x932e1a][choice]!,
          x - 0.089,
          x + 0.09,
          shelf + 0.047,
          shelf + 0.175 + 0.031 * choice,
          -0.28,
          -0.084,
        )
      }
    }
    for (const x of [side < 0 ? l + 0.1 : r - 0.1, mid + side * (door / 2 + 0.006)]) {
      f.block(m.timber, c, x - 0.088, x + 0.088, z + 0.12, head + 0.09, -0.464, 0.265)
      f.block(m.timber, c, x - 0.12, x + 0.12, head - 0.16, head + 0.051, -0.035, 0.313, 1.32)
      f.block(m.timber, c, x - 0.119, x + 0.119, z + 0.12, sill + 0.126, -0.041, 0.298, 0.746)
      f.face(m.brass, gold, x - 0.012, x + 0.012, sill + 0.168, head - 0.227, 0.271)
    }
    const p = (right + left) * 0.5
    f.block(m.timber, c, left + 0.051, right - 0.051, z + 0.191, sill - 0.089, 0.166, 0.21, 1.322)
    f.face(m.timber, c, p - span * 0.423, p + span * 0.423, z + 0.225, sill - 0.116, 0.218, 0.667)
  }
  f.block(m.timber, c, mid - door * 0.5, mid + door * 0.5, z + 0.12, head, -0.59, -0.283)
  f.face(
    m.shop,
    0x664d39,
    mid - door * 0.39,
    mid + door * 0.39,
    z + 0.524,
    head - 0.166,
    -0.274,
    1,
    Math.round(47 * f.y) + row + 19,
  )
  f.face(m.glass, 0xdddde3, mid - door * 0.39, mid + door * 0.39, z + 0.52, head - 0.155, -0.261)
  f.block(m.timber, c, mid - door * 0.46, mid + door * 0.46, z + 2.16, z + 2.25, -0.297, -0.208)
  f.block(m.brass, gold, mid - door * 0.38, mid - door * 0.34, z + 0.78, z + 1.32, -0.286, -0.126)
  f.block(m.dress, 0x938778, mid - door * 0.52, mid + door * 0.52, z + 0.087, z + 0.2, -0.337, 0.368)
  hanging(f, m, l + 0.19, h - 0.524, row)
  // Retractable cloth canopies with shallow striped valances.
  if ([2, 5, 8, 11].includes(row)) {
    const n = Math.ceil(w / 0.186)
    for (let i = 0; i < n; i++) {
      const a = l + 0.247 + ((w - 0.494) * i) / n,
        b = a + (w - 0.494) / n
      const dye = i % 3 ? c : 0xd4c49e
      f.quad(m.timber, dye, [a, head - 0.357, 1.419], [b, head - 0.357, 1.419], [b, head, 0.201], [a, head, 0.201])
      f.face(m.timber, dye, a, b, head - 0.517, head - 0.357, 1.419)
    }
    for (const x of [l + 0.281, r - 0.281])
      f.turn(x, 0).strip(m.metal, iron, 0.19, head - 0.757, 1.437, head - 0.35, 0.029, 0.02)
  }
}

function bankingHall(
  f: Elevation,
  m: StreetMaterials,
  h: House,
  w: number,
  ground: (u: number) => number,
  top: number,
  returnWall: boolean,
) {
  // The base course is level. Steps and door landings follow the street.
  const span = w / h.bays,
    radius = span * 0.314,
    spring = top - radius - 0.696
  const brown = 0x514438,
    sand = 0x806e57
  const floor = Math.min(ground(0), ground(w)) - 3.1
  f.block(m.wall, brown, 0, w, spring + radius + 0.13, top, -0.63, 0.082)
  for (let i = 0; i <= h.bays; i++) {
    const center = span * i,
      l = Math.max(0, center - span / 2 + radius),
      r = Math.min(w, center + span / 2 - radius)
    const z = ground(center)
    f.block(m.wall, brown, l, r, floor, spring + radius + 0.143, -0.593, 0.074)
    for (let j = 0; j < 11; j++) {
      const y = spring - j * 0.383
      if (y < z - 1.24) continue
      f.block(
        m.dress,
        brown,
        l + 0.012,
        r - 0.012,
        y - 0.371,
        y - 0.006,
        0.06,
        0.156 + 0.006 * (j % 3),
        0.83 + 0.09 * ((i * 3 + j * 7) % 5),
      )
    }
    f.block(m.dress, sand, l - 0.067, r + 0.067, spring - 0.126, spring + 0.054, 0.021, 0.254)
    f.block(m.dress, brown, l - 0.039, r + 0.039, spring - 0.201, spring - 0.122, 0.034, 0.204)
    f.block(m.dress, 0x464039, l - 0.061, r + 0.061, z - 0.971, z + 0.452, 0.034, 0.232)
    f.block(m.dress, sand, l - 0.077, r + 0.077, z + 0.452, z + 0.541, 0.021, 0.286, 0.743)
    if (i === h.bays) continue
    const u = center + span / 2
    const a = u - radius,
      b = u + radius,
      step = ground(u) + 0.148
    const door = returnWall ? i === Math.floor(h.bays / 2) : i === Math.floor(h.bays / 2) || i === h.bays - 1
    // Fill just the spandrels above each arch, leaving through-depth reveals.
    for (let s = 0; s < 16; s++) {
      const t0 = (Math.PI * (s + 1)) / 16,
        t1 = (Math.PI * s) / 16
      const x0 = u + radius * Math.cos(t0),
        x1 = u + radius * Math.cos(t1)
      f.quad(
        m.wall,
        brown,
        [x0, spring + radius * Math.sin(t0), 0.078],
        [x1, spring + radius * Math.sin(t1), 0.078],
        [x1, spring + radius + 0.152, 0.078],
        [x0, spring + radius + 0.152, 0.078],
        1,
        [x0 / 2, Math.sin(t0) / 2, x1 / 2, 0.62],
      )
    }
    f.arch(m.dress, sand, u, spring, radius, 0.299, -0.411, 0.227, 17)
    f.arch(m.dress, brown, u, spring, radius + 0.288, 0.067, 0.046, 0.219, 17)
    f.arch(m.timber, pitch, u, spring, radius - 0.074, 0.079, -0.427, -0.274, 17)
    f.quad(
      m.dress,
      0x95846b,
      [u - 0.13, spring + radius - 0.069, 0.273],
      [u + 0.13, spring + radius - 0.069, 0.273],
      [u + 0.191, spring + radius + 0.446, 0.273],
      [u - 0.191, spring + radius + 0.446, 0.273],
    )
    f.block(m.dress, 0x685c4e, a, b, floor, step + 0.007, -0.606, 0.319)
    f.block(m.dress, sand, a - 0.053, b + 0.053, step - 0.077, step + 0.024, -0.593, 0.484)
    f.face(door ? m.shade : m.shop, 0x795845, a, b, step, spring + radius, -0.481, 1, i * 83 + Math.round(f.x * 7))
    f.face(m.glass, 0xd9e3f4, a, b, step, spring + radius, -0.315)
    f.block(m.timber, iron, a, b, spring - 0.062, spring + 0.038, -0.454, -0.251)
    for (let j = 1; j < 8; j++) {
      const angle = (Math.PI * j) / 8
      f.strip(m.metal, iron, u, spring, u + Math.cos(angle) * radius, spring + Math.sin(angle) * radius, 0.028, -0.283)
    }
    f.arch(m.metal, iron, u, spring, 0.368, 0.031, -0.327, -0.245, 12)
    if (door) {
      for (const sign of [-1, 1]) {
        const x = u + sign * radius * 0.49
        f.block(m.timber, 0x422c21, x - 0.48 * radius, x + 0.48 * radius, step, spring - 0.038, -0.483, -0.223)
        for (const [lo, hi] of [
          [step + 0.127, step + 0.692],
          [step + 0.804, spring - 0.216],
        ] as const) {
          f.block(m.timber, 0x674329, x - 0.386 * radius, x + 0.386 * radius, lo, hi, -0.242, -0.177)
          f.face(m.timber, 0x38261d, x - 0.331 * radius, x + 0.331 * radius, lo + 0.057, hi - 0.061, -0.166)
        }
        const handle = u + sign * 0.124
        f.block(m.brass, gold, handle - 0.025, handle + 0.025, step + 0.812, step + 1.253, -0.196, -0.076)
      }
    } else {
      f.block(m.dress, brown, a, b, step, step + 0.441, -0.463, 0.12)
      f.block(m.dress, sand, a - 0.044, b + 0.044, step + 0.432, step + 0.557, -0.437, 0.327)
      for (let j = 0; j <= 4; j++) {
        const x = a + ((b - a) * j) / 4
        f.block(m.metal, iron, x - 0.021, x + 0.021, step + 0.544, spring, -0.467, -0.264)
      }
      for (const y of [spring - 0.658, spring - 1.278]) f.face(m.metal, iron, a, b, y - 0.02, y + 0.021, -0.249)
      // Wrought railings guard the deep stone window wells.
      for (let j = 1; j < 12; j++) {
        const x = a + ((b - a) * j) / 12
        f.face(m.metal, iron, x - 0.012, x + 0.012, step + 0.557, step + 1.004, 0.264)
      }
      f.block(m.metal, iron, a, b, step + 0.946, step + 0.99, 0.225, 0.303)
    }
  }
  if (!h.shops.length) return
  const row = returnWall ? 13 : 0
  f.block(m.timber, 0x2b201e, w * 0.5 - 2.27, w * 0.5 + 2.27, top - 0.23, top + 0.362, 0.165, 0.334)
  f.face(m.sign, 0xffffff, w * 0.5 - 2.227, w * 0.5 + 2.227, top - 0.211, top + 0.346, 0.345, 1, board(row))
  if (!returnWall) hanging(f, m, w - span * 2, top - 0.79, 0)
  f.block(m.metal, iron, w - 2.335, w - 0.56, top + 0.221, top + 0.573, -0.019, 0.114)
  f.face(m.sign, 0xffffff, w - 2.294, w - 0.584, top + 0.242, top + 0.557, 0.12, 1, board(14))
}

function windowBay(
  f: Elevation,
  m: StreetMaterials,
  h: House,
  u: number,
  sill: number,
  lintel: number,
  r: number,
  seed: number,
  near: boolean,
) {
  const l = u - r,
    b = u + r,
    t = h.trim,
    c = h.frame,
    glint = (seed >>> 9) % 12
  const light = (seed & 255) < 99 ? m.rooms[(seed >>> 12) % 3]! : m.shade
  const white = [
    0x5a4b3e, 0x947e62, 0x433d36, 0x766757, 0x252829, 0x4d4841, 0x886f53, 0x75675c, 0x3d372f, 0x363a39, 0x897a63,
    0x625747,
  ][glint]!
  // Four layers at independent depths, in front of a closed back wall.
  f.face(light, white, l, b, sill, lintel, -0.397, 1, seed)
  f.face(m.glass, 0xc2cfe0, l, b, sill, lintel, -0.185)
  const course = h.arches ? 0.159 : 0.106
  f.block(m.dress, t, l - course - 0.062, b + course + 0.062, sill - 0.138, sill + 0.024, -0.33, 0.188, 1.047)
  f.block(m.dress, t, l - course, b + course, lintel, lintel + course, -0.218, 0.085, 0.87)
  for (const x of [l, b]) {
    const a = x === l ? l - course : b
    f.block(m.dress, t, a, a + course, sill, lintel, -0.16, 0.063, 0.91)
    const v = x === l ? l : b - 0.055
    f.face(m.timber, c, v, v + 0.055, sill, lintel, -0.124)
  }
  const mid = (sill + lintel) / 2
  for (const y of [sill, mid - 0.042, lintel - 0.061]) f.face(m.timber, c, l, b, y, y + 0.065, -0.109)
  const panes = h.arches ? 3 : 2
  for (let j = 1; j < panes; j++) {
    const x = l + ((b - l) * j) / panes
    f.face(m.timber, c, x - 0.016, x + 0.016, sill, lintel, -0.142)
  }
  if (near) {
    for (const y of [(sill + mid) / 2, (mid + lintel) / 2]) f.face(m.timber, c, l, b, y - 0.013, y + 0.013, -0.132)
    f.block(
      m.dress,
      t,
      l - course - 0.031,
      b + course + 0.031,
      lintel + course,
      lintel + course + 0.057,
      -0.013,
      0.127,
      0.827,
    )
    if (h.arches) {
      f.block(m.dress, 0x685647, l - 0.076, b + 0.076, sill - 0.266, sill - 0.132, -0.023, 0.108)
      for (const x of [l - 0.076, b - 0.07])
        f.block(m.dress, t, x, x + 0.143, sill - 0.34, sill - 0.128, -0.014, 0.168, 0.791)
      f.block(m.dress, 0x302b25, l - 0.016, b + 0.016, lintel - 0.075, lintel, -0.229, 0.014)
      f.block(m.metal, iron, l - 0.081, b + 0.081, sill + 0.323, sill + 0.357, 0.098, 0.143, 1, true)
      for (let j = 0; j <= 9; j++) {
        const x = l - 0.053 + (j * (b - l + 0.106)) / 9
        f.face(m.metal, iron, x - 0.011, x + 0.011, sill + 0.02, sill + 0.329, 0.131)
      }
    }
  }
}

function chimney(f: Elevation, m: StreetMaterials, h: House, x: number, eaves: number, top: number) {
  f.block(m.wall, h.stone, x - 0.453, x + 0.453, eaves - 0.075, top, -3.51, -1.121, 0.94, true)
  for (const z of [top - 0.321, top - 0.098])
    f.block(m.dress, h.trim, x - 0.545, x + 0.545, z, z + 0.115, -3.59, -1.037, 0.92, true)
  for (let j = 0; j < 5; j++) {
    const d = -1.358 - j * 0.461,
      z = top + 0.451 + 0.077 * Math.cos(j * 3.14 + x)
    f.turnPost(
      m.dress,
      j % 3 === 0 ? soot : 0x874c32,
      x,
      d,
      [
        [top, 0.177],
        [z - 0.125, 0.142],
        [z - 0.112, 0.174],
        [z, 0.164],
        [z, 0.119],
        [z - 0.11, 0.112],
      ],
      8,
    )
  }
}
function dormer(f: Elevation, m: StreetMaterials, h: House, x: number, z: number, seed: number, d = -0.366) {
  const a = x - 0.754,
    b = x + 0.754
  f.block(m.slate, 0x43403a, a, b, z - 0.433, z + 1.408, -2.161, d, 0.84, true)
  f.face(m.shade, 0x52483e, a + 0.143, b - 0.143, z + 0.043, z + 1.288, d + 0.023, 1, seed)
  f.face(m.glass, 0xbac3cb, a + 0.143, b - 0.143, z + 0.041, z + 1.29, d + 0.032)
  for (const u of [a + 0.115, x, b - 0.115])
    f.face(m.timber, h.frame, u - 0.031, u + 0.031, z + 0.044, z + 1.292, d + 0.044)
  f.face(m.timber, h.frame, a + 0.132, b - 0.132, z + 0.619, z + 0.671, d + 0.046)
  f.block(m.dress, h.trim, a - 0.024, b + 0.024, z - 0.053, z + 0.064, -0.516, d + 0.148)
  for (const sign of [-1, 1]) {
    const l = x + sign * 0.847
    f.quad(
      m.slate,
      0x48443e,
      [l, z + 1.401, d + 0.103],
      [x, z + 1.857, d + 0.103],
      [x, z + 1.857, -2.16],
      [l, z + 1.401, -2.16],
    )
    f.quad(
      m.dress,
      h.trim,
      [l, z + 1.341, d + 0.024],
      [x, z + 1.341, d + 0.024],
      [x, z + 1.853, d + 0.024],
      [l, z + 1.403, d + 0.024],
    )
    f.strip(m.timber, h.frame, l, z + 1.401, x, z + 1.857, 0.097, d + 0.118)
  }
}

export function tenement(
  m: StreetMaterials,
  id: string,
  f: Elevation,
  width: number,
  eaves: number,
  ridge: number,
  extension?: House,
) {
  const hall = id === 'r9376435-0' && f.dx > 0.99 && f.y > 367 && f.y < 368
  const lane = id === '42407066' && f.dy > 0.99 && f.x > -47
  const h = extension ?? (hall ? guild : lane ? { ...rear, bays: Math.round(width / 3.14) } : parcels[id])
  if (!h || width < 5) return false
  const end = id === '290684078' && f.x > -47 && f.dy > 0.98
  if (
    !extension &&
    !hall &&
    !lane &&
    !end &&
    !(Math.abs(f.dx) > 0.924 && (f.dx > 0 ? Math.abs(f.y - 333.49) < 0.79 : Math.abs(f.y - 309) < 2.03))
  )
    return false
  function ground(u: number) {
    if (hall) return 86.08
    if (lane) return 83.184 - 0.045 * (f.y + u * f.dy - 355)
    return highStreet(f.x + u * f.dx) - (end ? 0.123 * u : 0)
  }
  const near = f.x > -101
  const span = width / h.bays
  const top = ground(width / 2) + (h.arches ? 4.615 : 4.18)
  const storey = (eaves - top - 0.293) / h.floors,
    base = Math.min(ground(0), ground(width)) - 3.2
  // The party wall backs real recessed openings. Keep front planes at the
  // survey line and close the returns so the cavities work from either side.
  f.face(m.wall, h.stone, 0, width, base, eaves, -0.639)
  for (const x of [0, width]) f.turn(x, 0).face(m.wall, h.stone, -0.65, 0, base, eaves, 0)
  if (h.arches) bankingHall(f, m, h, width, ground, top, end || hall || lane)
  else {
    const unit = width / h.shops.length
    for (const [i, row] of h.shops.entries()) {
      const l = i * unit,
        r = l + unit,
        z = ground(l + unit * 0.5)
      shop(f, m, l, r, z, top, row)
      // A narrow extension of the flags follows each shop landing.
      f.block(m.flags, 0x81766e, l, r, z - 1.47, z - 0.071, -0.14, 1.862)
      f.block(m.flags, 0x93877c, l, r, z - 0.23, z + 0.027, -0.231, 0.56)
    }
  }
  const front = h.harl ? m.dress : m.wall
  for (let row = 0; row < h.floors; row++) {
    const z = top + row * storey,
      last = row === h.floors - 1
    const sill = z + storey * (row === 0 ? 0.243 : 0.207),
      lintel = z + storey * (last ? 0.717 : 0.826)
    const half = Math.min(span * 0.242, 0.689) * (last ? 0.923 : 1)
    const col = h.stone,
      shade = 0.973 + 0.044 * Math.cos(row * 2.12)
    f.block(front, col, 0, width, z, sill, -0.478, 0, shade)
    f.block(front, col, 0, width, lintel, z + storey, -0.478, 0, shade)
    for (let i = 0; i <= h.bays; i++) {
      const l = Math.max(0, (i - 0.5) * span + half),
        r = Math.min(width, (i + 0.5) * span - half)
      f.block(front, col, l, r, sill, lintel, -0.475, 0, shade)
      if (i === h.bays) continue
      const seed = Math.imul((hall ? 9376435 : Number(id)) + 199 * i + 2137 * row, 0x45d9f3b) >>> 0
      windowBay(f, m, h, span * (i + 0.5), sill, lintel, half, seed, near)
    }
    if (row === 0 || h.arches) {
      f.block(m.dress, h.trim, 0, width, z - 0.073, z + 0.079, -0.051, 0.191, 0.88)
      if (row === 0) f.block(m.dress, h.trim, -0.035, width + 0.035, z + 0.067, z + 0.193, -0.052, 0.296, 1.04)
    }
  }
  f.block(m.wall, h.stone, 0, width, eaves - 0.31, eaves + 0.053, -0.68, 0.028)
  for (const [lo, hi, d, c] of [
    [-0.57, -0.483, 0.122, h.stone],
    [-0.348, -0.204, 0.211, h.trim],
    [-0.207, -0.095, 0.305, h.stone],
    [-0.098, 0.056, 0.411, h.trim],
    [0.053, 0.111, 0.443, soot],
  ] as const)
    f.block(m.dress, c, -0.021, width + 0.021, eaves + lo, eaves + hi, -0.045, d)
  if (near) {
    for (let x = 0.221; x < width - 0.145; x += 0.393)
      f.block(m.dress, h.trim, x - 0.075, x + 0.075, eaves - 0.477, eaves - 0.313, -0.009, 0.183, 0.823)
    for (const dir of [-1, 1]) {
      for (let j = 0; j < (eaves - top - 0.899) / 0.425; j++) {
        const z = top + 0.215 + j * 0.425,
          w = j % 2 ? 0.29 : 0.425
        f.block(
          m.dress,
          h.trim,
          dir < 0 ? 0 : width - w,
          dir < 0 ? w : width,
          z,
          z + 0.411,
          -0.035,
          0.078,
          j % 3 === 0 ? 0.765 : 0.864,
        )
      }
    }
  }
  // Drainpipes, hopper heads, collars and a cast gutter.
  f.block(m.metal, iron, 0, width, eaves - 0.077, eaves + 0.088, 0.298, 0.46)
  const pipes = h.arches ? [0.439, width - 0.415] : h.shops.map((_, i) => (width * (i + 1)) / h.shops.length - 0.217)
  for (const x of pipes) {
    f.turnPost(
      m.metal,
      iron,
      x,
      0.396,
      [
        [ground(x) - 0.52, 0.064],
        [eaves - 0.378, 0.061],
        [eaves - 0.24, 0.129],
        [eaves - 0.069, 0.142],
      ],
      8,
    )
    for (let z = ground(x) + 1.113; z < eaves - 0.622; z += 2.42) {
      f.turnPost(
        m.metal,
        0x3f3834,
        x,
        0.396,
        [
          [z, 0.079],
          [z + 0.079, 0.078],
        ],
        6,
      )
      f.block(m.metal, iron, x - 0.065, x + 0.065, z, z + 0.048, -0.039, 0.392)
    }
  }
  if (!end) {
    for (let x = 1.032; x < width - 1; x += 8.349)
      chimney(f, m, h, x, eaves, ridge + 0.724 + 0.719 * Math.abs(Math.sin(x + f.x)))
    if (h.attic)
      for (let i = 1; i < h.bays; i += 2) dormer(f, m, h, (i + 0.5) * span, eaves + 0.236, i * 723 + Number(id))
  }
  if (hall) {
    // Dormers sit forward of the steep hipped roof. A pediment and
    // raised centre bay face the upper square across the stairwell.
    const u = width * 0.5
    for (const k of [0, 1, 3, 4]) dormer(f, m, h, span * (k + 0.5), eaves + 0.611, 1123 + 127 * k, 0.096)
    for (const sign of [-1, 1]) {
      const v = u + sign * (span * 0.65)
      f.block(m.dress, h.trim, v - 0.139, v + 0.139, top + 0.083, eaves - 0.214, -0.101, 0.169, 0.88)
      for (const z of [top + 0.185, eaves - 0.623])
        f.block(m.dress, h.trim, v - 0.208, v + 0.208, z, z + 0.232, 0.09, 0.248)
      f.strip(m.dress, h.trim, u, eaves + 1.94, u + sign * 2.426, eaves + 0.234, 0.236, 0.531)
      f.strip(m.dress, h.stone, u, eaves + 2.084, u + sign * 2.457, eaves + 0.382, 0.067, 0.535)
      for (const k of [0, 1, 2]) {
        const a = u + sign * (0.263 + k * 0.82)
        f.block(m.metal, iron, a - 0.02, a + 0.02, top + 0.021, top + 0.853, 0.626, 0.667)
      }
    }
    f.block(m.dress, h.trim, u - 2.142, u + 2.142, top - 0.106, top + 0.081, -0.12, 0.739)
    f.block(m.metal, iron, u - 1.967, u + 1.967, top + 0.809, top + 0.86, 0.604, 0.682)
    for (let j = -12; j <= 12; j++) {
      const a = u + j * 0.154
      f.face(m.metal, iron, a - 0.011, a + 0.011, top + 0.047, top + 0.834, 0.648)
    }
    f.block(m.dress, h.trim, u - 2.351, u + 2.351, eaves + 0.043, eaves + 0.227, 0.039, 0.532)
    f.quad(
      m.dress,
      h.stone,
      [u - 2.351, eaves + 0.179, 0.321],
      [u + 2.351, eaves + 0.179, 0.321],
      [u + 0.022, eaves + 1.947, 0.321],
      [u - 0.022, eaves + 1.947, 0.321],
      0.76,
      [0, 0, 2, 0.72],
    )
    f.arch(m.dress, h.trim, u, eaves + 0.816, 0.311, 0.082, 0.309, 0.429, 24, Math.PI * 2)
  }
  return true
}

// East return of the corner block in the original survey. The model
// terminates at the party wall. Fit a separate ashlar face to that plane.
export function courtReturn(m: StreetMaterials) {
  const f = new Elevation(-73.683, 296.17, 0.057, 0.998374)
  const h: House = { stone: 0x96836d, trim: 0xc4ab82, frame: 0x423421, floors: 5, bays: 4, shops: [8, 5] }
  const top = 88.577,
    span = 2.696,
    width = span * h.bays
  f.face(m.dress, h.stone, 0, width, 82.671, 105.652, -0.577)
  for (const x of [0, width]) f.turn(x, 0).face(m.wall, h.stone, -0.83, 0, 82.73, 105.641, 0)
  shop(f, m, 0, 2 * span, 83.487, top, 8)
  shop(f, m, 2 * span, width, 84.664, top, 5)
  for (let i = 0; i < 5; i++) {
    const z = top + 3.31 * i
    f.block(m.wall, h.stone, 0, width, z, z + 0.651, -0.5, 0)
    f.block(m.wall, h.stone, 0, width, z + 2.541, z + 3.31, -0.5, 0)
    for (let j = 0; j <= h.bays; j++) {
      const u = j * span
      f.block(m.wall, h.stone, Math.max(u - 0.735, 0), Math.min(u + 0.735, width), z + 0.651, z + 2.541, -0.51, 0)
      if (j < h.bays)
        windowBay(
          f,
          m,
          h,
          u + span / 2,
          z + 0.651,
          z + 2.541,
          span / 2 - 0.735,
          Math.imul(i * 23 + j + 58, 0x45d9f3b),
          true,
        )
    }
    f.block(m.dress, h.trim, -0.04, width + 0.023, z - 0.024, z + 0.139, -0.055, 0.189, 0.867)
  }
  f.block(m.dress, h.stone, 0, width, 105.07, 105.72, -0.901, 0.055)
  for (let j = 0; j < 3; j++)
    f.block(m.dress, h.trim, -0.094, width + 0.094, 105.247 + 0.127 * j, 105.357 + 0.127 * j, -0.687, 0.196 + j * 0.1)
  f.turnPost(m.metal, iron, width - 0.321, 0.298, [
    [84.292, 0.074],
    [105.125, 0.071],
    [105.321, 0.162],
  ])
  chimney(f, m, h, 2.118, 105.196, 108.29)
  chimney(f, m, h, 8.579, 105.196, 108.914)
  const a = new Elevation(-73.07, 307.534, -0.99966, 0.026)
  const b = new Elevation(-85.952, 308.3, -0.99923, 0.03927)
  tenement(m, '70870585', a, 12.893, 105.539, 108.421, { ...h, bays: 5, shops: [5, 6] })
  tenement(m, '70870585', b, 10.794, 105.477, 108.603, {
    ...h,
    stone: 0x917860,
    frame: putty,
    bays: 4,
    shops: [4, 7],
    attic: true,
  })
  // Match the wider quoin return where the pair of cornices step out.
  a.turn(0, 0).face(m.wall, h.stone, -0.728, 0, 84.19, 105.61, 0)
  b.turn(0, 0).face(m.wall, 0x917860, -0.67, 0, 83.13, 105.42, 0)
}
