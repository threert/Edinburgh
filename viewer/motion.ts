// Temporal resolve adapted from the three.js r187 TRAANode (MIT, see
// notices/three-MIT.txt). Keep the upstream depth and render target lifetime.
import TRAANode from 'three/addons/tsl/display/TRAANode.js'
import {
  clipAABB,
  flickerReduction,
  sampleCurrentDepth,
  samplePreviousDepth,
} from 'three/addons/tsl/utils/TAAUtils.js'
import {
  Fn, If, OnBeforeRenderPipeline, float, int, ivec2, max, mix, smoothstep, texture, uniform, uv, vec2, vec4,
} from 'three/tsl'
import { PerspectiveCamera } from 'three/webgpu'
import type { Node, NodeBuilder, NodeMaterial, RenderTarget, TextureNode } from 'three/webgpu'

type UV = Node<'vec2'>

// Keys cubic reconstruction with a = -0.65. Slightly stronger negative
// lobes preserve fine stonework over successive fractional reprojections.
// Hardware linear interpolation combines the two middle taps on each axis.
// Skip the four corners and normalize the remaining cross for constant HDR.
function cubicHistory(tex: TextureNode, coord: UV, extent: UV) {
  const position = coord.mul(extent)
  const center = position.sub(0.5).floor().add(0.5)
  const f = position.sub(center)
  const g = f.oneMinus()
  const a = -0.65
  const left = f.mul(g).mul(g).mul(a)
  const right = f.mul(f).mul(g).mul(a)
  const middle = left.add(right).oneMinus()
  const w2 = g.mul(g).mul(g.mul(2 + a).sub(3 + a)).add(1)
  const mid = center.add(w2.div(middle)).div(extent)
  const lo = center.sub(1).div(extent)
  const hi = center.add(2).div(extent)
  const weight = middle.x.mul(middle.y)
  const top = middle.x.mul(left.y)
  const bottom = middle.x.mul(right.y)
  const west = middle.y.mul(left.x)
  const east = middle.y.mul(right.x)
  return tex
    .sample(mid)
    .mul(weight)
    .add(tex.sample(vec2(mid.x, lo.y)).mul(top))
    .add(tex.sample(vec2(mid.x, hi.y)).mul(bottom))
    .add(tex.sample(vec2(lo.x, mid.y)).mul(west))
    .add(tex.sample(vec2(hi.x, mid.y)).mul(east))
    .div(weight.add(top).add(bottom).add(west).add(east))
    .max(0)
}

// With no valid history, integrate a small footprint around the unjittered
// pixel center. Four bilinear taps cover a 3×3 tent. Average in square-root
// space so a hot subpixel lamp does not wash out the adjoining dark stone.
function firstFrame(tex: TextureNode, at: UV, size: UV) {
  const radius = vec2(3 / 8).div(size)
  const tap = (x: number, y: number) =>
    tex.sample(at.add(radius.mul(vec2(x, y)))).level(float(0)).max(0).sqrt()
  return tap(-1, -1).add(tap(1, -1)).add(tap(1, 1)).add(tap(-1, 1)).mul(0.25).pow2()
}

// The first frame is a filtered estimate from a single draw. Give it the
// weight of two samples and accumulate up to a twenty-sample window.
const initialSamples = 2
const samples = 20
const warmup = samples - initialSamples

export class MotionTRAA extends TRAANode {
  private readonly age = uniform(0)
  private readonly skyChanging = uniform(false)

  beginFrame(cut: boolean, skyChanging: boolean) {
    this.skyChanging.value = skyChanging
    this.age.value = cut ? 0 : Math.min(warmup, this.age.value + 1)
  }

  // r187 creates these in TRAANode and keeps them in sync with the camera.
  declare getTextureNode: () => TextureNode
  declare _resolveMaterial: NodeMaterial
  declare _historyRenderTarget: RenderTarget
  declare _previousDepthNode: TextureNode
  declare _previousCameraProjectionMatrixInverse: Node<'mat4'>
  declare _previousCameraWorldMatrix: Node<'mat4'>
  declare _cameraWorldMatrixInverse: Node<'mat4'>
  declare _cameraNearFar: UV

  override setup(builder: NodeBuilder) {
    const result = super.setup(builder)
    // The pinned addon exposes no history sampler hook. If an SDK uses
    // another layout, leave the resolve installed by super.setup intact.
    if (
      !this._historyRenderTarget?.texture ||
      !this._resolveMaterial ||
      !this._previousDepthNode ||
      !this._previousCameraProjectionMatrixInverse ||
      !this._previousCameraWorldMatrix ||
      !this._cameraWorldMatrixInverse ||
      !this._cameraNearFar
    )
      return result
    // The addon registers its jitter callback in super.setup. Center just
    // the cut frame afterwards and leave its Halton sequence advancing.
    OnBeforeRenderPipeline(() => {
      if (this.age.value === 0 && this.camera instanceof PerspectiveCamera)
        this.camera.clearViewOffset()
    })
    const history = texture(this._historyRenderTarget.texture).level(float(0))
    this._resolveMaterial.colorNode = Fn(() => {
      const at = uv()
      const size = vec2(this.beautyNode.size(int(0)) as Node<'uvec2'>)
      const pixel = at.mul(size)
      const depths = sampleCurrentDepth(this.depthNode, pixel, this._cameraNearFar)
      const closest = depths.get('closestDepth')
      const motion = this.velocityNode
        .load(depths.get('closestPositionTexel'))
        .xy.mul(vec2(0.5, -0.5))
      const prev = at.sub(motion)
      const depth = samplePreviousDepth(
        this._previousDepthNode,
        prev,
        this._previousCameraProjectionMatrixInverse,
        this._previousCameraWorldMatrix,
        this._cameraWorldMatrixInverse,
        this._cameraNearFar,
        this.camera,
      )
      const edge = depths.get('farthestDepth').sub(closest).greaterThan(this.edgeDepthDiff)
      const valid = prev
        .greaterThanEqual(0)
        .all()
        .and(prev.lessThanEqual(1).all())
        .and(edge.or(closest.sub(depth).lessThanEqual(this.depthThreshold)))
      const speed = motion.mul(size)
      const pixels = speed.length()
      const rate = pixels.div(this.maxVelocityLength).saturate()
      // Once the camera moves by a pixel per frame, give the new
      // sample more weight to avoid dragging old edges along.
      const movement = pixels.saturate()
      const minimum = this.age
        .add(initialSamples)
        .reciprocal()
        .max(mix(1 / samples, 0.08, movement))
        .toVar()
      if (this.useSubpixelCorrection) {
        const phase = speed.fract().abs()
        const axis = max(phase, phase.oneMinus())
        minimum.addAssign(axis.x.mul(axis.y).oneMinus().div(0.75).mul(0.25))
      }
      const weight = valid.select(minimum.add(rate).saturate(), 1)
      const current = this.beautyNode.sample(at)
      // Bound the negative lobes by the current neighborhood. This keeps
      // bright lamp edges from leaving a halo when a pillar comes into view.
      const total = current.toVar()
      const squared = current.pow2().toVar()
      // Match the addon's summation order for stationary pixels.
      const neighbors = [
        [-1, -1],
        [-1, 1],
        [1, -1],
        [1, 1],
        [1, 0],
        [0, -1],
        [0, 1],
        [-1, 0],
      ] as const
      for (const [x, y] of neighbors) {
        const tap = this.beautyNode.offset(ivec2(x, y)).load(pixel).max(0)
        total.addAssign(tap)
        squared.addAssign(tap.pow2())
      }
      const mean = total.div(9)
      // A wider initial clip box keeps the filtered edges from snapping
      // back to a single jittered sample as soon as the camera is still.
      // Gentle motion still has subpixel detail from earlier draws.
      // The rate term below tightens the box again at high velocity.
      const stationaryWidth = mix(1.5, 1, this.age.div(warmup))
      const width = mix(stationaryWidth, 1.35, movement)
      const spread = squared
        .div(9)
        .sub(mean.pow2())
        .max(0)
        .sqrt()
        .mul(mix(0.5, width, rate.oneMinus().pow2()))
      // One tap is exact at a stationary pixel. Sample mip zero explicitly
      // inside this per-pixel branch, where screen derivatives are undefined.
      const previous = vec4(0).toVar()
      If(valid, () => {
        If(pixels.greaterThan(0.001), () => {
          previous.assign(cubicHistory(history, prev, size))
        }).Else(() => {
          previous.assign(history.sample(prev))
        })
      })
      const low = mean.sub(spread)
      const high = mean.add(spread)
      // A single jittered sample can miss a narrow highlight on the paving
      // or the edge of a window. Keep some history outside the current box
      // near rest. Restore the full clip by 0.4 pixels of motion per frame.
      const still = pixels.div(0.4).oneMinus().saturate()
      const clipped = clipAABB(mean.clamp(low, high), previous, low, high)
      const filtered = mix(clipped, previous, still.mul(0.85))
      // The sky dome has no per-pixel motion for the sun or moon. During
      // time playback a bright disk can move several pixels per draw.
      // Trust the new radiance where it changes in open sky, keeping the
      // usual antialiasing on masonry, branches and steady cloud detail.
      const sky = this.skyChanging.and(closest.greaterThanEqual(0.999998))
      const difference = current.g.sub(previous.g).abs()
      const level = max(current.g, previous.g).add(0.25)
      const reaction = smoothstep(level.mul(0.06), level.mul(0.3), difference)
      const fresh = sky.select(max(weight, reaction), weight)
      const resolved = flickerReduction(current, filtered, fresh).toVar()
      If(this.age.equal(0), () => {
        resolved.assign(firstFrame(this.beautyNode, at, size))
      })
      return resolved
    })()
    return result
  }
}
