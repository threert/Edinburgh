// The r187 three.js addon exports the temporal helpers without declarations.
declare module 'three/addons/tsl/utils/TAAUtils.js' {
  import type { Camera, Node, TextureNode } from 'three/webgpu'
  type Color = Node<'vec4'>
  type Float = Node<'float'>
  type UV = Node<'vec2'>
  type Matrix = Node<'mat4'>
  export function clipAABB(mean: Color, previous: Color, low: Color, high: Color): Color
  export function flickerReduction(color: Color, previous: Color, weight: Float): Color
  export function sampleCurrentDepth(
    depth: TextureNode,
    pixel: UV,
    nearFar: UV,
  ): {
    get(name: 'closestDepth' | 'farthestDepth'): Float
    get(name: 'closestPositionTexel'): UV
  }
  export function samplePreviousDepth(
    depth: TextureNode,
    uv: UV,
    projectionInverse: Matrix,
    world: Matrix,
    view: Matrix,
    nearFar: UV,
    camera: Camera,
  ): Float
}
