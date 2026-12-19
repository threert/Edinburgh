type Finger = { id: number; x: number; y: number; start: number; movement: number }

/** No on-screen sticks. One thumb steers relative to the camera while the other orbits.
 * A deliberate tap uses the quadrant where it started. A hold toggles the lights. */
export function touchWalk(look: (x: number, y: number) => void, tap: (code: string) => void) {
  const stick = { forward: 0, right: 0, run: false }
  let move: Finger | undefined
  let orbit: Finger | undefined
  function clear() {
    move = orbit = undefined
    stick.forward = stick.right = 0
    stick.run = false
  }
  function press(id: number, x: number, y: number, now: number, width: number) {
    const point = { id, x, y, start: now, movement: 0 }
    if (x < width / 2) move ??= point
    else orbit ??= point
  }
  function drag(id: number, x: number, y: number, extent: number) {
    if (move?.id === id) {
      const dx = x - move.x, dy = y - move.y
      const radius = Math.hypot(dx, dy)
      move.movement = Math.max(move.movement, radius)
      const unit = Math.max(36, Math.min(70, extent * 0.115))
      const active = radius > 8
      stick.forward = active ? -dy / radius : 0
      stick.right = active ? dx / radius : 0
      stick.run = radius > unit * 1.31
      return active
    }
    if (orbit?.id === id) {
      const dx = x - orbit.x, dy = y - orbit.y
      orbit.movement += Math.hypot(dx, dy)
      orbit.x = x
      orbit.y = y
      const scale = 890 / Math.max(320, extent)
      if (orbit.movement > 6) look(dx * scale, dy * scale)
    }
    return false
  }
  function lift(id: number, now: number, height: number, cancelled: boolean) {
    const left = move?.id === id
    const point = left ? move : orbit?.id === id ? orbit : undefined
    if (!point) return
    if (left) {
      move = undefined
      stick.right = stick.forward = 0
      stick.run = false
    } else orbit = undefined
    if (cancelled || point.movement > 8) return
    const upper = point.y < height / 2
    tap(now - point.start > 530 ? 'KeyL' : left ? (upper ? 'KeyN' : 'KeyM') : upper ? 'KeyX' : 'Tab')
  }
  return { press, drag, lift, clear, stick }
}
