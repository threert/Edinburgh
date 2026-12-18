import type { MeshStandardMaterial, Node } from 'three/webgpu'
import { vec3, vec4, max, renderOutput, smoothstep } from 'three/tsl'
// A small saturation roll-off for the two dominant raincoat dyes after AgX.
// The signed material tag is carried in the blue channel of the swatch pass.
// No film pixels, screen rectangles or frame indices are used.
export function printColor(source: Node<'vec4'>, swatch: Node<'vec4'>): Node<'vec4'> {
  const image = renderOutput(source)
  const dye = swatch.w.lessThan(0.5).select(swatch.z, 0)
  const chroma = max(image.r.sub(image.g), 0)
  const strength = smoothstep(0.06, 0.32, chroma)
  const red = dye.max(0)
  const amber = dye.negate().max(0)
  const correction = vec3(0.065, -0.285, -0.198)
    .mul(red)
    .add(vec3(0.086, -0.015, -0.113).mul(amber))
  return vec4(image.rgb.add(correction.mul(chroma).mul(strength)).saturate(), 1)
}

const reflectance = {
  'walker-silk': 1.32,
  'walker-hide': 0.68,
  'walker-skin': 0.27,
  'walker-hair': 0.4,
  'walker-cloth': 0.34,
  'walker-knit': 0.4,
  'walker-twill': 0.32,
}

export function isFabric(tag: string): tag is keyof typeof reflectance {
  return Object.hasOwn(reflectance, tag)
}

export function fabric(mat: Pick<MeshStandardMaterial, 'envMapIntensity' | 'roughness'>, tag: keyof typeof reflectance) {
  mat.envMapIntensity = reflectance[tag]
  if (tag === 'walker-silk') mat.roughness = 0.36
  if (tag === 'walker-cloth') mat.roughness = 0.64
}
