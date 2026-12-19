import { RenderPipeline, WebGPURenderer, type PerspectiveCamera, type Scene, type TextureNode } from 'three/webgpu'
import { mrt, output, pass, velocity } from 'three/tsl'
import { renderPhoto } from '../tools/walk-reference.ts'

const renderer = new WebGPURenderer({ antialias: false })
document.body.appendChild(renderer.domElement)
await renderer.init()
const job = globalThis as { walkReference?: string; resolveReference?: boolean }
function reconstruct(scene: Scene, camera: PerspectiveCamera) {
  const view = pass(scene, camera)
  view.setMRT(mrt({ output, velocity }))
  const active = renderer as WebGPURenderer & {
    createMotionResolve(
      image: TextureNode,
      depth: TextureNode,
      vectors: TextureNode,
      camera: PerspectiveCamera,
    ): { getTextureNode(): TextureNode }
  }
  const result = active.createMotionResolve(
    view.getTextureNode(),
    view.getTextureNode('depth'),
    view.getTextureNode('velocity'),
    camera,
  )
  const pipeline = new RenderPipeline(renderer, result.getTextureNode())
  return () => pipeline.render()
}
await renderPhoto(renderer, job.walkReference ?? 'arch-on', job.resolveReference ? reconstruct : undefined)
