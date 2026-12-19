// The survey stores triangles without indices. Recover the incident faces
// at coincident vertices, keeping hard corners, opposite faces, and authored
// smooth normals distinct. Weight by corner angle so splitting a quad along
// one diagonal does not bias its shading. UVs and colours are never welded.
export function smoothStone(pos: Float32Array, normal: Float32Array, degrees = 23) {
  const count = pos.length / 3
  const heads = new Int32Array(2 ** Math.ceil(Math.log2(Math.max(1, count)))).fill(-1)
  const next = new Int32Array(count)
  const cutoff = Math.cos((degrees * Math.PI) / 180)
  const bits = new Int32Array(pos.buffer, pos.byteOffset, pos.length)
  const source = normal.slice()
  const weights = new Float32Array(count)
  function address(i: number) {
    const h = Math.imul(bits[i]!, 73856093) ^ Math.imul(bits[i + 1]!, 19349663) ^ Math.imul(bits[i + 2]!, 83492791)
    return (h ^ (h >>> 16)) & (heads.length - 1)
  }
  for (let k = 0; k < count; k++) {
    const i = k * 3,
      cell = address(i)
    next[k] = heads[cell]!
    heads[cell] = k
    const j = k % 3 === 2 ? i - 6 : i + 3
    const l = k % 3 === 0 ? i + 6 : i - 3
    const ax = pos[j]! - pos[i]!,
      ay = pos[j + 1]! - pos[i + 1]!,
      az = pos[j + 2]! - pos[i + 2]!
    const bx = pos[l]! - pos[i]!,
      by = pos[l + 1]! - pos[i + 1]!,
      bz = pos[l + 2]! - pos[i + 2]!
    weights[k] = Math.atan2(
      Math.sqrt((ay * bz - az * by) ** 2 + (az * bx - ax * bz) ** 2 + (ax * by - ay * bx) ** 2),
      ax * bx + ay * by + az * bz,
    )
  }
  for (let i = 0; i < pos.length; i += 3) {
    const x = source[i]!,
      y = source[i + 1]!,
      z = source[i + 2]!
    let a = 0,
      b = 0,
      c = 0
    for (let k = heads[address(i)]!; k >= 0; k = next[k]!) {
      const j = k * 3
      if (pos[i] !== pos[j] || pos[i + 1] !== pos[j + 1] || pos[i + 2] !== pos[j + 2]) continue
      const nx = source[j]!,
        ny = source[j + 1]!,
        nz = source[j + 2]!
      if (nx * x + ny * y + nz * z < cutoff) continue
      const w = weights[k]!
      a += nx * w
      b += ny * w
      c += nz * w
    }
    const len = Math.sqrt(a * a + b * b + c * c)
    if (len > 1e-5) {
      normal[i] = a / len
      normal[i + 1] = b / len
      normal[i + 2] = c / len
    }
  }
}
