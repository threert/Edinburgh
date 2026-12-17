import { Quaternion, Vector3, type PerspectiveCamera } from 'three/webgpu'

// A five-minute jump can noticeably change the sky at twilight. Allow the
// two-minute playback loop to wrap midnight, even on a slow frame. In normal
// walking the velocity buffer handles reprojection. Reject large pose cuts.
export function trackCuts() {
  const position = new Vector3()
  const orientation = new Quaternion()
  let previousHour = 0
  let fov: number | undefined
  return (camera: PerspectiveCamera, hour: number) => {
    const gap = Math.abs(hour - previousHour)
    const cut =
      fov !== camera.fov ||
      Math.min(gap, 24 - gap) >= 5 / 60 ||
      position.distanceToSquared(camera.position) > 1 ||
      Math.abs(orientation.dot(camera.quaternion)) < Math.cos(Math.PI / 36)
    position.copy(camera.position)
    orientation.copy(camera.quaternion)
    previousHour = hour
    fov = camera.fov
    return cut
  }
}
