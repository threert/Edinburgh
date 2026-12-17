const intro = document.querySelector('main')
const hint = document.getElementById('hint')
const status = document.querySelector('[role="status"]')
if (!intro || !hint || !status) throw new Error('Missing viewer startup elements.')

try {
  if (!navigator.gpu || !(await navigator.gpu.requestAdapter())) {
    throw new Error(
      'Open this preview in a WebGPU browser on localhost with hardware acceleration enabled.',
    )
  }
  await import('./main.ts')
  requestAnimationFrame(() =>
    requestAnimationFrame(() => {
      intro.classList.add('ready')
      hint.hidden = false
      const dismiss = () => {
        hint.hidden = true
      }
      addEventListener('keydown', dismiss, { once: true })
      addEventListener('pointerdown', dismiss, { once: true })
      setTimeout(dismiss, 6500)
      setTimeout(() => intro.remove(), 600)
    }),
  )
} catch (error) {
  status.textContent = error instanceof Error ? error.message : String(error)
  console.error(error)
}
