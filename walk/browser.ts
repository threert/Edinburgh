import { loadStreet } from './stream.ts'

const status = document.getElementById('stage')!
const progress = document.querySelector('progress')!
const intro = document.getElementById('arrival')!
const tools = document.getElementById('tools')!
const guide = document.getElementById('guide')!
const help = document.getElementById('help')!
const hint = document.getElementById('hint')!
const tour = document.getElementById('tour')!
for (const link of document.querySelectorAll('a[href^="threert:"]')) {
  link.addEventListener('click', () => {
    let left = false
    const away = () => { left = true }
    addEventListener('blur', away, { once: true })
    document.addEventListener('visibilitychange', away, { once: true })
    setTimeout(() => {
      removeEventListener('blur', away)
      document.removeEventListener('visibilitychange', away)
      if (!left && document.hasFocus()) document.body.classList.add('missed')
    }, 1600)
  })
}

function reveal() {
  intro.classList.add('ready')
  setTimeout(() => intro.remove(), 600)
  tools.hidden = hint.hidden = false
  function close() {
    hint.hidden = guide.hidden = true
    help.setAttribute('aria-expanded', 'false')
    if (document.activeElement instanceof HTMLElement && tools.contains(document.activeElement))
      document.activeElement.blur()
    tools.classList.add('quiet')
  }
  function toggle() {
    if (!guide.hidden) return close()
    if (document.pointerLockElement) document.exitPointerLock()
    guide.hidden = false
    hint.hidden = true
    help.setAttribute('aria-expanded', 'true')
    tools.classList.remove('quiet')
  }
  help.addEventListener('click', toggle)
  tour.addEventListener('click', () => {
    close()
    for (const type of ['keydown', 'keyup']) window.dispatchEvent(new KeyboardEvent(type, { code: 'KeyM' }))
  })
  for (const type of ['pointerdown', 'wheel'])
    tools.addEventListener(type, (event) => event.stopPropagation())
  tools.addEventListener('keydown', (event) => {
    // Buttons keep native activation. Let the game see movement and all key
    // releases, even if help gained focus while the player was walking.
    if (event.key === 'Enter' || event.key === ' ' || (!guide.hidden && event.key === 'Tab'))
      event.stopPropagation()
  })
  window.addEventListener('keydown', (e) => {
    if (e.key === '?' || e.code === 'Slash') toggle()
    else close()
  })
  window.addEventListener('pointerdown', close)
  window.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'touch' && !document.pointerLockElement && e.clientY < 90)
      tools.classList.remove('quiet')
  })
  setTimeout(() => { if (guide.hidden) close() }, 6700)
}

function fail(error: unknown) {
  document.body.classList.add('failed')
  progress.hidden = true
  status.textContent = error instanceof Error ? error.message : String(error)
  console.error(error)
}

try {
  if (!navigator.gpu || !(await navigator.gpu.requestAdapter()))
    throw new Error('WebGPU is unavailable. Try a desktop browser with hardware acceleration or open the walk in ThreeRT.')
  const release = loadStreet((ratio) => {
    progress.value = ratio
    status.textContent = ratio >= 1 ? 'Preparing the street on your GPU…' : `Loading the Old Town · ${Math.floor(100 * ratio)}%`
  })
  try {
    const [{ start }, { DynamicLighting }] = await Promise.all([
      import('./start.ts'),
      import('three/addons/lighting/DynamicLighting.js'),
    ])
    await start(async (renderer, view) => {
      // Avoid compiling a copy of the BRDF for every lamp in every material.
      // Size the uniform arrays from the entire street, including dormant lights.
      let maxPointLights = 0, maxSpotLights = 0
      view.scene.traverse((light) => {
        if (light.type === 'PointLight') maxPointLights++
        if (light.type === 'SpotLight') maxSpotLights++
      })
      renderer.lighting = new DynamicLighting({ maxPointLights, maxSpotLights })
      // Match the pass's render targets while using the renderer's progress
      // callback. A synchronous first render can block input during compilation.
      const previous = renderer.getRenderTarget()
      const mrt = renderer.getMRT()
      const { width, height } = renderer.domElement
      view.setSize(width, height)
      renderer.setRenderTarget(view.renderTarget)
      renderer.setMRT(view.getMRT())
      progress.value = 0
      status.textContent = 'Preparing materials…'
      try {
        await renderer.compileAsync(view.scene, view.camera, null, ({ loaded, total }) => {
          if (!total) return
          progress.value = loaded / total
          status.textContent = `Preparing materials · ${Math.floor(100 * progress.value)}%`
        })
      } finally {
        renderer.setRenderTarget(previous)
        renderer.setMRT(mrt)
      }
      status.textContent = 'Drawing the first frame…'
      progress.removeAttribute('value')
    })
  } finally {
    release()
  }
  requestAnimationFrame(reveal)
} catch (error) {
  fail(error)
}
