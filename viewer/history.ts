import { Quaternion, Vector3, type PerspectiveCamera } from 'three/webgpu'

// Subtracting fractional hours can round an exact 23:55 → 00:00 scrub
// below five minutes. Allow for rounding at the scale of a full day.
const cutHours = 5 / 60 - 2 * 24 * Number.EPSILON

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
      Math.min(gap, 24 - gap) >= cutHours ||
      position.distanceToSquared(camera.position) > 1 ||
      Math.abs(orientation.dot(camera.quaternion)) < Math.cos(Math.PI / 36)
    position.copy(camera.position)
    orientation.copy(camera.quaternion)
    previousHour = hour
    fov = camera.fov
    return cut
  }
}
