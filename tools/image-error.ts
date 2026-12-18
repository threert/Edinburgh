interface Image {
  width: number
  height: number
  data: Uint8Array
}

function checkPair(a: Image, b: Image) {
  const { width, height } = a
  const length = 4 * width * height
  if (
    !length ||
    b.width !== width ||
    b.height !== height ||
    a.data.length !== length ||
    b.data.length !== length
  )
    throw new Error('Expected two equal-sized RGBA images')
}

// Compare signed frame-to-frame changes. A static color offset cancels,
// while a missed transition and a change in the wrong direction both count.
export function changeError(before: Image, after: Image, pathBefore: Image, pathAfter: Image) {
  checkPair(before, after)
  checkPair(pathBefore, pathAfter)
  checkPair(after, pathAfter)
  let total = 0
  for (let i = 0; i < after.data.length; i += 4) {
    for (let j = i; j < i + 3; j++) {
      const hybrid = after.data[j]! - before.data[j]!
      const reference = pathAfter.data[j]! - pathBefore.data[j]!
      total += Math.abs(hybrid - reference)
    }
  }
  return total / (3 * after.width * after.height)
}

// Display-referred RGB error and non-overlapping 8×8 luminance SSIM.
// Compare every pixel, including silhouettes and the visible sky.
export function imageError(a: Image, b: Image) {
  checkPair(a, b)
  const { width, height } = a
  const luma = (p: Uint8Array, i: number) =>
    0.2126 * p[i]! + 0.7152 * p[i + 1]! + 0.0722 * p[i + 2]!
  let absolute = 0,
    square = 0,
    similarity = 0,
    blocks = 0
  for (let y = 0; y < height; y += 8) {
    for (let x = 0; x < width; x += 8) {
      let count = 0,
        sumA = 0,
        sumB = 0,
        product = 0,
        squares = 0
      for (let row = y; row < Math.min(y + 8, height); row++) {
        for (let col = x; col < Math.min(x + 8, width); col++) {
          const i = (row * width + col) * 4
          for (let c = i; c < i + 3; c++) {
            const d = a.data[c]! - b.data[c]!
            absolute += Math.abs(d)
            square += d * d
          }
          const l = luma(a.data, i),
            r = luma(b.data, i)
          count++
          sumA += l
          sumB += r
          product += l * r
          squares += l * l + r * r
        }
      }
      const u = sumA / count,
        v = sumB / count
      const covariance = product / count - u * v
      const variance = squares / count - u * u - v * v
      similarity +=
        ((2 * u * v + 6.5025) * (2 * covariance + 58.5225)) /
        ((u * u + v * v + 6.5025) * (variance + 58.5225))
      blocks++
    }
  }
  const n = 3 * width * height
  return { mae: absolute / n, rmse: Math.sqrt(square / n), ssim: similarity / blocks }
}
