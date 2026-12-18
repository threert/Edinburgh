import { MathUtils, type PerspectiveCamera } from 'three/webgpu'
import { origin } from './scene.ts'
import { parseGrid, read } from './assets.ts'

export interface Pose {
  x: number
  y: number
  eye: number
  yaw: number
  pitch: number
  flying: boolean
  collision: boolean
  locked: boolean
}

type LookSurface = EventTarget & Partial<Pick<HTMLCanvasElement, 'requestPointerLock'>>

export async function installNavigation(camera: PerspectiveCamera, canvas: LookSurface, initialView = 0, initialLow = false) {
  const grid = parseGrid(await read('ground.json'))
  const heightmap = new Float32Array(await read('ground.bin'))

  function surfaceHeight(x: number, y: number): number {
    const i = Math.round((x - grid.ox) * grid.scale),
      j = Math.round((y - grid.oy) * grid.scale)
    return i < 0 || j < 0 || i >= grid.width || j >= grid.height
      ? 0
      : (heightmap[i + j * grid.width] ?? 0)
  }
  // Paving elevation is independent of obstacle masks. Missing geometry is never a barrier.
  const paving = parseGrid(await read('paving-height.json'))
  const levels = new Uint16Array(await read('paving-height.bin'))
  function pavingHeight(x: number, y: number): number {
    const i = Math.round((x - paving.ox) * paving.scale),
      j = Math.round((y - paving.oy) * paving.scale)
    if (i < 0 || j < 0 || i >= paving.width || j >= paving.height) return 0
    const code = levels[i + j * paving.width]
    return code ? 70 + code * 0.001 : 0
  }
  let collision = false
  let groundZ: number
  const spawns = [
    [-46.58, 317.61, 0.338, 0.228],
    [-28, 318, 0.82, 0.39],
    [0, 315, 1.43, 0.26],
    [30, 312, 2.68, 0.18],
    [49, 331, 2.98, 0.27],
    [-28, 331, 0.16, 0.36],
    [-44, 315, -0.99, 0.12],
    [-33.4, 301.5, 1.365, 0.19],
    [-38.19, 307.31, 0.546, 0.125],
  ] as const
  let x: number, y: number, eye: number, yaw: number, pitch: number
  let flying = false
  let viewpoint = 0
  let atView = true
  let low = initialLow
  let descent = Number(low)
  const lowered = () => MathUtils.smoothstep(descent, 0, 1)
  const eyeHeight = () => MathUtils.lerp(1.68, 0.64, lowered())
  function toggleLow() {
    if (!flying) low = !low
  }
  const keys = new Set<string>()
  const clamp = MathUtils.clamp
  // Keep the sun, moon and pool of light in the arcade in portrait too.
  // These are yaw and pitch per camera, indexed like the spawn list.
  const portrait: Partial<Record<number, readonly [number, number]>> = {
    3: [2.99, 0.11],
    6: [-1.33, 0.05],
    8: [0.135, 0.095],
  }
  function frameView() {
    if (!atView) return
    const spawn = spawns[viewpoint]!
    const framing = portrait[viewpoint]
    const narrow = 1 - MathUtils.smoothstep(camera.aspect, 0.55, 1.08)
    yaw = MathUtils.lerp(spawn[2], framing?.[0] ?? spawn[2], narrow)
    pitch = MathUtils.lerp(spawn[3], framing?.[1] ?? spawn[3], narrow)
    // Tilt towards the near reflections only while at a preset. Preserve
    // the player's aim once they have turned or taken a step.
    if (viewpoint === 8) yaw = MathUtils.lerp(yaw, MathUtils.lerp(0.3, 0.08, narrow), lowered())
    pitch = MathUtils.lerp(pitch, -0.17, lowered())
    locate()
  }
  window.addEventListener('resize', frameView)
  function reset(index = 0) {
    viewpoint = spawns[index] ? index : 0
    ;[x, y] = spawns[viewpoint]!
    atView = true
    flying = false
    keys.clear()
    const h = surfaceHeight(x, y)
    if (!h) throw Error('Bad starting position')
    groundZ = h
    descent = Number(low)
    eye = h + eyeHeight()
    frameView()
    console.log('WALK spawn', index + 1, x, y, eye)
  }
  function locate() {
    camera.position.set(x - origin[0], eye - origin[2], origin[1] - y)
    camera.rotation.set(pitch, yaw - Math.PI / 2, 0, 'YXZ')
  }
  function look(dx: number, dy: number) {
    if (dx || dy) atView = false
    yaw -= dx * 0.0023
    pitch = clamp(pitch - dy * 0.0023, -1.54, 1.54)
  }

  // Touch (a phone, a tablet, ThreeRT for iPhone): a finger put down on the left third of the screen is a stick that
  // walks where it is pushed (to its rim: runs); a finger anywhere else looks. A double tap there goes to the next
  // viewpoint. The mouse and the keys below are untouched by this.
  const STICK = 56
  let stick: { id: number; x: number; y: number; dx: number; dy: number } | null = null
  const looks = new Map<number, { x: number; y: number; t: number; moved: number }>()
  let lastTap = -Infinity
  window.addEventListener('pointerdown', (ev) => {
    if (ev.pointerType !== 'touch') return
    if (!stick && ev.clientX < innerWidth / 3) stick = { id: ev.pointerId, x: ev.clientX, y: ev.clientY, dx: 0, dy: 0 }
    else looks.set(ev.pointerId, { x: ev.clientX, y: ev.clientY, t: performance.now(), moved: 0 })
  })
  window.addEventListener('pointermove', (ev) => {
    if (ev.pointerType !== 'touch') return
    if (stick?.id === ev.pointerId) {
      stick.dx = ev.clientX - stick.x
      stick.dy = ev.clientY - stick.y
      return
    }
    const finger = looks.get(ev.pointerId)
    if (!finger) return
    const dx = ev.clientX - finger.x,
      dy = ev.clientY - finger.y
    look(dx * 1.4, dy * 1.4)
    finger.moved += Math.hypot(dx, dy)
    finger.x = ev.clientX
    finger.y = ev.clientY
  })
  function lift(ev: PointerEvent) {
    if (ev.pointerType !== 'touch') return
    if (stick?.id === ev.pointerId) stick = null
    const finger = looks.get(ev.pointerId)
    looks.delete(ev.pointerId)
    if (!finger || ev.type !== 'pointerup' || finger.moved > 12 || performance.now() - finger.t > 250) return
    const now = performance.now()
    if (now - lastTap < 350) {
      lastTap = -Infinity
      reset((viewpoint + 1) % spawns.length)
    } else lastTap = now
  }
  window.addEventListener('pointerup', lift)
  window.addEventListener('pointercancel', lift)

  let drag: [number, number] | null = null
  canvas.addEventListener('contextmenu', (e) => e.preventDefault())
  window.addEventListener('pointerdown', (ev) => {
    if (ev.pointerType === 'touch') return
    if (ev.button !== 0 && ev.button !== 2) return
    drag = [ev.clientX, ev.clientY]
    if (ev.button === 0 && !document.pointerLockElement) {
      try {
        canvas.requestPointerLock?.()?.catch(() => {})
      } catch {}
    }
  })
  window.addEventListener('pointermove', (ev) => {
    if (ev.pointerType === 'touch' || document.pointerLockElement || !drag) return
    look(ev.clientX - drag[0], ev.clientY - drag[1])
    drag = [ev.clientX, ev.clientY]
  })
  window.addEventListener('mousemove', (ev) => {
    if (document.pointerLockElement) look(ev.movementX || 0, ev.movementY || 0)
  })
  window.addEventListener('pointerup', () => (drag = null))
  document.addEventListener('pointerlockchange', () => {
    drag = null
    keys.clear()
  })
  window.addEventListener('blur', () => {
    keys.clear()
    drag = null
    stick = null
    looks.clear()
  })
  window.addEventListener('keydown', (ev) => {
    keys.add(ev.code)
    if (ev.repeat) return
    if (ev.code === 'KeyR' || ev.code === 'Home') {
      low = false
      reset()
    }
    if (ev.code === 'KeyZ' && !ev.ctrlKey && !ev.metaKey && !ev.altKey) toggleLow()
    if (/^Digit[1-9]$/.test(ev.code)) reset(Number(ev.code.slice(-1)) - 1)
    if (ev.code === 'KeyC') {
      collision = !collision
      if (collision && !surfaceHeight(x, y)) reset()
      console.log('WALK collision', collision)
    }
    if (ev.code === 'KeyF') {
      if (!flying && !ev.ctrlKey) {
        low = false
        descent = 0
        flying = true
      } else if (!collision || surfaceHeight(x, y)) flying = false
      else reset()
    }
  })
  window.addEventListener('keyup', (ev) => keys.delete(ev.code))
  function down(k: string) {
    return keys.has(k) ? 1 : 0
  }
  function advanceWalker(dt: number) {
    if (descent !== Number(low)) {
      descent = clamp(descent + dt * (low ? 1.6 : -1.6), 0, 1)
      frameView()
    }
    const turn = down('ArrowLeft') - down('ArrowRight')
    const tilt = down('ArrowUp') - down('ArrowDown')
    yaw += turn * dt * 1.65
    pitch = clamp(pitch + tilt * dt * 1.18, -1.54, 1.54)
    const sx = stick ? clamp(stick.dx / STICK, -1, 1) : 0,
      sy = stick ? clamp(stick.dy / STICK, -1, 1) : 0
    const f = down('KeyW') - down('KeyS') - sy,
      r = down('KeyD') - down('KeyA') + sx
    if (f || r || turn || tilt || flying) atView = false
    const run = down('ShiftLeft') || down('ShiftRight') || Math.hypot(sx, sy) > 0.95
    const speed =
      ((flying ? (run ? 15 : 6) : run ? 6.2 : 2.65) * dt) / Math.max(1, Math.hypot(f, r))
    const dx = (Math.cos(yaw) * f + Math.sin(yaw) * r) * speed
    const dy = (Math.sin(yaw) * f - Math.cos(yaw) * r) * speed
    if (!collision) {
      x += dx
      y += dy
      const h = pavingHeight(x, y)
      if (h) groundZ = h
      if (flying) {
        eye = Math.max(
          groundZ + 0.4,
          eye + speed * ((down('KeyE') || down('Space')) - (down('KeyQ') || down('ControlLeft'))),
        )
      } else {
        eye += (groundZ + eyeHeight() - eye) * (1 - Math.exp(-dt * 19))
      }
    } else if (flying) {
      x += dx
      y += dy
      eye = Math.max(
        84,
        surfaceHeight(x, y) + 0.4,
        eye + speed * ((down('KeyE') || down('Space')) - (down('KeyQ') || down('ControlLeft'))),
      )
    } else {
      const n = Math.max(1, Math.ceil(Math.hypot(dx, dy) / 0.045))
      for (let k = 0; k < n; k++) {
        let h = surfaceHeight(x, y),
          next = surfaceHeight(x + dx / n, y)
        if (next && Math.abs(h - next) < 0.36) {
          x += dx / n
          h = next
        }
        next = surfaceHeight(x, y + dy / n)
        if (next && Math.abs(h - next) < 0.36) y += dy / n
      }
      eye += (surfaceHeight(x, y) + eyeHeight() - eye) * (1 - Math.exp(-dt * 19))
    }
    locate()
  }

  reset(initialView)
  return {
    advanceWalker,
    views: {
      select: reset,
      toggleLow,
      get low() {
        return low
      },
      get flying() {
        return flying
      },
      get index() {
        return viewpoint
      },
    },
    pose(): Pose {
      return { x, y, eye, yaw, pitch, flying, collision, locked: !!document.pointerLockElement }
    },
  }
}
