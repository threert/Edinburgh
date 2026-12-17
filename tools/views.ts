import type { Resolution } from './offscreen.ts'
import type { WalkHooks } from '../viewer/main.ts'

export type View = readonly [
  x: number,
  y: number,
  z: number,
  yaw: number,
  pitch: number,
  fov: number,
  size: Resolution,
]

// Authoring coordinates in metres. Then yaw and pitch in radians, vertical FOV in degrees and output size.
export const views: Record<string, View> = {
  'royal-mile': [-46.58, 317.61, 87.8, 0.302, 0.259, 53, '2880x1280'],
  crown: [-18, 313, 92.2, 0.81, 0.619, 32, '1920x1080'],
  rain: [-28, 313.8, 86.75, -0.13, 0.09, 27, '1920x1080'],
  entrance: [52.8, 333.5, 88.85, 3.135, 0.33, 44, '1920x1080'],
  arcade: [-42, 309.3, 87.54, -0.74, 0.235, 49, '1920x1080'],
}
export type CameraPath = { frames: View[] }

export function frame(view: View | CameraPath, hour: number, reference = false): WalkHooks {
  let tick = 0
  return {
    hour,
    reference,
    frameCamera(camera, origin) {
      const pose = 'frames' in view ? view.frames[tick++] : view
      if (!pose) throw Error('Missing camera pose')
      const [x, y, z, yaw, pitch, fov] = pose
      camera.position.set(x - origin[0], z - origin[2], origin[1] - y)
      camera.rotation.set(pitch, yaw - Math.PI / 2, 0, 'YXZ')
      camera.fov = fov
      camera.updateProjectionMatrix()
    },
  }
}
