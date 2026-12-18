// Linger while the sun crosses the horizon and again as the moon appears
// between the buildings. Move faster through the intervening dark hours.
export const lastLight = 17.25
export const moonrise = 23 + 20 / 60
export const eveningSeconds = 15

type Direction = -1 | 1

export function eveningHour(t: number) {
  if (t <= 0) return lastLight
  if (t >= 1) return moonrise
  const x = Math.max(0, Math.min(1, (t - 0.53) / 0.43))
  return lastLight + 2.75 * t + (moonrise - lastLight - 2.75) * x * x * (3 - 2 * x)
}

export function towardNight(hour: number) {
  return hour >= 6 && hour < 19.25
}

export function createEvening() {
  let progress = 0
  let direction: Direction | 0 = 0
  function turn(hour: number, start?: Direction) {
    if (direction && !start) {
      direction = direction > 0 ? -1 : 1
      return hour
    }
    direction = start ?? (towardNight(hour) ? 1 : -1)
    if (hour <= lastLight || hour >= moonrise) {
      progress = direction === 1 ? 0 : 1
      return eveningHour(progress)
    }
    // A drag can stop anywhere on the clock. Invert the monotone curve
    // once when resuming, keeping the very first frame at the chosen time.
    let low = 0
    let high = 1
    for (let i = 0; i < 28; i++) {
      progress = (low + high) / 2
      if (eveningHour(progress) < hour) low = progress
      else high = progress
    }
    return hour
  }
  function advance(dt: number) {
    // Keep real time near the horizon. Only shorten a slow frame when
    // the accelerated part would cross the five-minute history cut.
    const now = eveningHour(progress)
    const step = direction * Math.max(0, Math.min(dt, 0.25)) / eveningSeconds
    const target = progress + step
    if (Math.abs(eveningHour(target) - now) < 5 / 60) progress = target
    else {
      let low = 0
      let high = 1
      for (let i = 0; i < 8; i++) {
        const weight = (low + high) / 2
        if (Math.abs(eveningHour(progress + step * weight) - now) <= 4.9 / 60) low = weight
        else high = weight
      }
      progress += step * low
    }
    if (progress <= 1e-10 || progress >= 1 - 1e-10) {
      progress = Math.round(progress)
      direction = 0
    }
    return eveningHour(progress)
  }
  return {
    turn,
    advance,
    stop() { direction = 0 },
    get direction() { return direction },
  }
}
