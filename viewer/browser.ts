// The browser entry: the loading screen, download progress and the preview bar around the shared renderer in
// main.ts. The native build bundles main.ts directly, so nothing here runs in ThreeRT.
import manifest from '../geometry/manifest.json'

function need<T extends Element>(element: T | null): T {
  if (!element) throw new Error('Missing viewer startup elements.')
  return element
}
const intro = need(document.querySelector('main'))
const hint = need(document.getElementById('hint'))
const status = need(document.querySelector('[role="status"]'))
const meter = need(document.getElementById('meter'))
const fill = need(meter.querySelector('i'))
const bar = need(document.getElementById('preview'))

// "Open in ThreeRT" leaves the page when the client is installed. If the page still has focus a moment later,
// nothing handled the link: point at the download instead.
for (const link of document.querySelectorAll<HTMLAnchorElement>('a[href^="threert:"]')) {
  link.addEventListener('click', () => {
    let left = false
    const away = () => (left = true)
    addEventListener('blur', away, { once: true })
    document.addEventListener('visibilitychange', away, { once: true })
    setTimeout(() => {
      removeEventListener('blur', away)
      document.removeEventListener('visibilitychange', away)
      if (!left && document.hasFocus()) document.body.classList.add('missed')
    }, 1600)
  })
}

// Presses on the bar must not reach the walk controls, which lock the pointer on any press in the window.
bar.addEventListener('pointerdown', (event) => event.stopPropagation())

/** Textures requested ahead of three.js, kept until the scene is built. */
const textures: HTMLImageElement[] = []

/**
 * Counts the scene as it arrives. Progress is in bytes on the wire: HEAD requests up front give each fetched file's
 * Content-Length (the compressed size of a Brotli-encoded file), and the decoded bytes received scale it. main.ts
 * fetches the geometry, grids and city.json one by one, in its own order; the textures load as images.
 */
function track() {
  const native = globalThis.fetch.bind(globalThis)
  const files = new Map(
    Object.entries(manifest as Record<string, { bytes: number }>).map(([name, { bytes }]) => [
      name,
      { bytes, wire: bytes, received: 0 },
    ]),
  )
  const fetched = [...files.keys()].filter((name) => !name.endsWith('.jpg'))
  let sized = 0,
    queued = false
  const megabytes = (n: number) => Math.round(n / 1e6).toLocaleString('en')
  function report() {
    let wire = 0,
      done = 0
    for (const file of files.values()) {
      wire += file.wire
      done += (file.wire * Math.min(file.received, file.bytes)) / file.bytes
    }
    const complete = [...files.values()].every((file) => file.received >= file.bytes)
    const share = complete ? 1 : sized < fetched.length ? 0 : done / wire
    fill.style.width = (100 * share).toFixed(2) + '%'
    meter.setAttribute('aria-valuenow', String(Math.floor(100 * share)))
    status.textContent = complete
      ? 'Building the street on your GPU…'
      : sized < fetched.length
        ? 'Connecting…'
        : `Downloading the street · ${megabytes(done)} of ${megabytes(wire)} MB`
  }
  // At most one update a frame: the decoded geometry arrives in thousands of chunks.
  function schedule() {
    if (queued) return
    queued = true
    requestAnimationFrame(() => {
      queued = false
      report()
    })
  }
  for (const name of fetched) {
    const file = files.get(name)!
    native('/scene/' + name, { method: 'HEAD' })
      .then((response) => {
        const length = Number(response.headers.get('content-length'))
        if (response.ok && length > 0) file.wire = length
      })
      .catch(() => {})
      .finally(() => {
        sized++
        schedule()
      })
  }
  // three.js asks for each texture only when a material needs it, one after another. Asking for all of them now
  // (as CORS images, the way three.js loads them) lets it take them from the image cache instead.
  for (const [name, file] of files) {
    if (!name.endsWith('.jpg')) continue
    const image = new Image()
    image.crossOrigin = 'anonymous'
    const loaded = () => {
      file.received = file.bytes
      schedule()
    }
    image.addEventListener('load', loaded, { once: true })
    image.addEventListener('error', loaded, { once: true })
    image.src = '/scene/' + name
    textures.push(image)
  }
  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const file = typeof input === 'string' && files.get(input.replace(/^\/scene\//, ''))
    const response = await native(input, init)
    if (!file || !response.ok || !response.body) return response
    const counter = new TransformStream<Uint8Array, Uint8Array>({
      transform(chunk, stream) {
        file.received += chunk.byteLength
        stream.enqueue(chunk)
        schedule()
      },
    })
    return new Response(response.body.pipeThrough(counter), {
      status: response.status,
      statusText: response.statusText,
      headers: response.headers,
    })
  }) as typeof fetch
  meter.hidden = false
  report()
}

try {
  if (!navigator.gpu || !(await navigator.gpu.requestAdapter())) {
    throw new Error(
      'This browser has no WebGPU. Try a recent Chrome, Edge or Safari with hardware acceleration on, or open EdinburghRT in ThreeRT.',
    )
  }
  track()
  await import('./main.ts')
  requestAnimationFrame(() =>
    requestAnimationFrame(() => {
      intro.classList.add('ready')
      hint.hidden = false
      bar.hidden = false
      const dismiss = () => {
        hint.hidden = true
      }
      // The bar folds to one line once the walk has started; hovering it shows the rest again.
      const fold = () => bar.classList.add('folded')
      addEventListener('keydown', dismiss, { once: true })
      addEventListener('pointerdown', dismiss, { once: true })
      addEventListener('keydown', fold, { once: true })
      document.addEventListener('pointerlockchange', fold, { once: true })
      setTimeout(dismiss, 6500)
      setTimeout(fold, 15000)
      setTimeout(() => intro.remove(), 600)
      textures.length = 0
    }),
  )
} catch (error) {
  document.body.classList.add('failed')
  meter.hidden = true
  status.textContent = error instanceof Error ? error.message : String(error)
  console.error(error)
}
