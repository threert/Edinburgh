// Nominal ground speeds in metres per second.
export const walkingSpeed = 1.33
export const runningSpeed = 2.63

export interface Movement {
  x: number
  y: number
  yaw: number
  speed: number
  cycle: number
  seconds: number
  facing?: number
  tilt?: number
  turn?: number
  acceleration?: number
  wind?: number
  parasol?: number
  // Continuous play uses world-space footprints. Individual review frames
  // can instead evaluate the same pose independently at any gait phase.
  continuous?: boolean
}
