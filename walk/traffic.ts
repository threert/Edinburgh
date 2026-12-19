import * as T from 'three/webgpu'
import type { District } from './district.ts'
import type { VehiclePose } from './cab.ts'
import type { Moment } from './relight.ts'
import type { Movement } from './locomotion.ts'
import { deliveryVan, driver } from './van.ts'

// Centre of the two lanes, interpolated between pairs of surveyed kerbs.
const centre: [[number, number], ...[number, number][]] = [
  [-150, 319.19],
  [-100, 317.68],
  [-58, 316.43],
  [-43, 315.94],
  [-25, 314.81],
  [-15, 314.06],
  [0, 313.13],
  [13, 312.88],
  [30, 313.94],
  [55, 315.81],
  [105, 318.51],
  [150, 320.41],
]
export function roadCentre(x: number) {
  const i = T.MathUtils.clamp(
    centre.findLastIndex(([at]) => at <= x),
    0,
    centre.length - 2,
  )
  const [l, a] = centre[i]!,
    [r, b] = centre[i + 1]!
  return T.MathUtils.lerp(a, b, (x - l) / (r - l))
}

type Driver = { direction: number; cruise: number; halfLength: number; wheelbase: number; radius: number }
export const taxi = { direction: -1, cruise: 9.25, halfLength: 2.33, wheelbase: 2.86, radius: 0.348 }
export const courier = { direction: 1, cruise: 7.12, halfLength: 2.41, wheelbase: 3.01, radius: 0.35 }
type Point = Pick<Movement, 'x' | 'y'>
export function motor(street: Pick<District, 'elevation'>, vehicle: Driver, start: number) {
  const { direction: sign, cruise, halfLength, wheelbase, radius } = vehicle
  const lane = (x: number) => roadCentre(x) + sign * 1.94
  let x = start,
    speed = cruise,
    spin = 0
  function wheels(x: number) {
    const y = lane(x)
    return [street.elevation(x, y - sign * 0.804), street.elevation(x, y + sign * 0.804)] as const
  }
  function advance(dt: number, player: Point) {
    // Give way before the player reaches the centre line. Integrate in
    // small steps so that pausing or changing frame rate cannot tunnel.
    const n = Math.max(1, Math.ceil(dt / 0.022))
    const step = dt / n
    let braking = false
    for (let j = 0; j < n; j++) {
      const d = sign * (player.x - x)
      const inLane = Math.abs(player.y - lane(player.x)) < 1.58 && d > 0
      const gap = Math.max(0, d - halfLength - 0.98)
      const limit = inLane ? Math.min(cruise, Math.sqrt(2 * 4.63 * gap)) : cruise
      braking = limit < speed - 0.018 || speed < 0.03
      speed = Math.min(speed + 2.96 * step, Math.max(speed - 6.93 * step, limit))
      const delta = Math.min(speed * step, inLane ? gap : Infinity)
      if (delta < speed * step) speed = 0
      spin += delta / radius
      x += sign * delta
      if (sign * x > 139) x -= sign * 278
    }
    const front = x + sign * wheelbase * 0.5,
      rear = x - sign * wheelbase * 0.5
    const [fr, fl] = wheels(front),
      [rr, rl] = wheels(rear)
    return {
      x,
      y: lane(x),
      z: (fr + fl + rr + rl) / 4,
      spin,
      braking,
      yaw: Math.atan2(lane(front) - lane(rear), sign * wheelbase),
      pitch: Math.atan((rr + rl - fr - fl) / (wheelbase * 2)),
      roll: Math.atan((fl + rl - fr - rr) / 3.216),
    } satisfies VehiclePose
  }
  function obstructed(px: number, py: number, r: number) {
    const u = px - x,
      v = py - lane(x)
    const theta = Math.atan2(lane(x + 1.5) - lane(x - 1.5), 3)
    const c = Math.cos(theta),
      s = Math.sin(theta)
    return Math.abs(c * u + s * v) < halfLength + r && Math.abs(c * v - s * u) < 0.991 + r
  }
  // Estimate when the front bumper will reach a sample on the camera arm.
  // Follow the lane through bends. Physical collisions still use the current
  // oriented box, including while a vehicle waits for a pedestrian.
  function approach(px: number, py: number, r: number) {
    const ahead = sign * (px - x)
    if (speed < 0.01 || ahead < -halfLength - r || ahead > halfLength + r + speed * 1.2) return Infinity
    if (Math.abs(py - lane(px)) > 0.991 + r + 0.04) return Infinity
    return Math.max(0, ahead - halfLength - r) / speed
  }
  function reset(at: number) {
    x = at
    speed = cruise
    spin = 0
  }
  return { advance, obstructed, approach, reset }
}

export async function traffic(street: District, city: T.Group, cab: T.Group) {
  const car = motor(street, taxi, -22.12)
  const van = motor(street, courier, -124)
  const coach = await deliveryVan()
  cab.add(await driver('man-in-t-shirt'))
  city.add(coach.root)
  let previous = -1,
    signal = -1
  function update(s: Moment, player: Point) {
    const dt = s.seconds - previous
    if (dt < 0 || dt > 0.25 || previous < 0) {
      car.reset(80 - s.traffic * taxi.cruise)
      van.reset(-124)
    } else if (Math.abs(s.traffic - ((signal + dt) % 18)) > 0.0001) {
      car.reset(80 - s.traffic * taxi.cruise)
    }
    signal = s.traffic
    previous = s.seconds
    const elapsed = dt > 0.25 ? 0 : Math.max(dt, 0)
    coach.update(van.advance(elapsed, player), s.headlights)
    return car.advance(elapsed, player)
  }
  function approach(x: number, y: number, r: number) {
    return Math.min(car.approach(x, y, r), van.approach(x, y, r))
  }
  function obstructed(x: number, y: number, r: number) {
    return car.obstructed(x, y, r) || van.obstructed(x, y, r)
  }
  return { update, approach, obstructed }
}
