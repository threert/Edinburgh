// Placement shared by the street furniture and the player collision field.
// Keep it separate from rendering so collision tests work without a GPU.
export const phone = { x: -49.53, y: 330.574, half: 0.498 }
export const pavementSigns = [
  { x: -56.243, y: 330.496, angle: -0.772, row: 0 },
  { x: -69.45, y: 330.664, angle: -0.491, row: 1 },
  { x: -78.43, y: 330.726, angle: -0.811, row: 4 },
  { x: -82.27, y: 308.97, angle: 2.16, row: 6 },
]
export const lamps = [
  { x: -52.49, y: 324.836, warm: true },
  { x: -69.826, y: 324.396, warm: true },
  { x: -85.384, y: 324.686, warm: true },
  { x: -74.383, y: 311.432, warm: false },
  { x: -92.637, y: 311.974, warm: false },
  { x: -111.321, y: 325.37, warm: true },
]
export const bin = { x: -61.437, y: 324.594 }
export function furnished(x: number, y: number) {
  if (x > -45.7) return false
  // The extra surveyed buildings overlap a strip of the original paving.
  const end = -46.93 + 0.024 * (y - 333.51)
  if (y >= 332.86 + 0.00577 * (x + 67.7) && x < end + 0.493 && y < 354.79) return true
  if (Math.abs(x - phone.x) < phone.half + 0.074 && Math.abs(y - phone.y) < phone.half + 0.074) return true
  if (Math.abs(x - bin.x) < 0.399 && Math.abs(y - bin.y) < 0.362) return true
  for (const q of lamps) if ((q.x - x) ** 2 + (q.y - y) ** 2 < 0.254 ** 2) return true
  for (const q of pavementSigns) if ((q.x - x) ** 2 + (q.y - y) ** 2 < 0.493 ** 2) return true
  return false
}
