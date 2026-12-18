<h1 align="center">EdinburghRT</h1>

<p align="center">
  <strong>Three.js + Hybrid RT Renderer (Live)</strong><br>
  Walk the Royal Mile with <a href="https://github.com/meshy-dev/ThreeRT"><strong>ThreeRT</strong></a>.
</p>

<p align="center">
  <a href="https://edinburgh.threert.app/"><strong>Play</strong></a> &nbsp;·&nbsp;
  <a href="#quick-start">Start</a> &nbsp;·&nbsp;
  <a href="#native-hybrid-ray-tracing">Native</a> &nbsp;·&nbsp;
  <a href="#controls">Controls</a> &nbsp;·&nbsp;
  <a href="https://github.com/w1379/Edinburgh-Through-the-Lens">Original</a> &nbsp;·&nbsp;
  <a href="README.zh-CN.md">中文</a>
</p>

<a href="docs/royal-mile.webp"><img src="docs/royal-mile.webp" width="100%" alt="St Giles’ Cathedral and the Mercat Cross seen from the wet cobbles of the Royal Mile"></a>

Start beside the Mercat Cross and follow the wet paving past St Giles’ Cathedral. Press **5** to see the carved doorway, then **7** to move to the arcade across the street. In the native viewer, **F6** switches ray tracing on and off without moving the camera.

The city is adapted from [Edinburgh Through the Lens](https://github.com/w1379/Edinburgh-Through-the-Lens) by **w1379**. [ThreeRT](https://github.com/meshy-dev/ThreeRT) renders the Three.js WebGPU scene on the desktop with hardware ray queries for shadows, reflections and indirect light.

## From dawn to midnight

### Try six lighting scenes

Start in late afternoon outside St Giles’. Tap a scene along the bottom or press **G** to see rain at blue hour, morning mist, midnight snow, midday cloud and a clear moonlit sky from the same spot. Try **7** near the street lamps, then choose **Blue hour** to catch the reflections in the stone. **H** hides and restores the controls.

- Choose **Blue hour**, press **9**, then **Z** to get close to the paving. Watch raindrops break up the lantern reflection on the right. Press **B** and watch it settle. On touch screens, expand the light controls and tap **Low**. Open this view directly with `?view=9&scene=rain&low=1`.
- Press **Shift+X** to look along the snowy street at midnight. Walk forward for two seconds, then press **9** to see your tracks. Press **X** to melt the snow or reverse the melt.
- Press **Shift+K** for a held lightning strike at **19:15** by St Giles’. Press **K** to let it fade. At any other point tap **K** once for a storm in the current light, or hold the key or **Bolt** button to keep the strike visible. Rain never triggers lightning automatically.
- Press **Shift+B** for the morning shower on the pavement at **06:32**. Watch the sun catch the rain over the umbrellas and spread across the wet slabs. Press **B** to reverse at any point. In clear or rainy weather, drag the Rain–Clear slider to hold the light between the two. The slabs stay wet until you change the weather or recall another scene.
- To open the shower directly in the local preview, append `?view=9&scene=rain&time=06:32&clearing=play`. Try `?view=4&scene=rain&time=17:14&clearing=45` to hold a break in the clouds at sunset. Set `clearing` from 0 to 100, or use `play` for the seven-second transition.
- Press **V** or use the weather buttons below the clock to keep the current hour, playback and city lights.
- **G** recalls the hour and weather together, pauses playback and resets the lights to Auto. Press **P** to watch a full day in one weather condition.
- Append `?scene=gold&view=4` to the local preview URL for the sun through the branches or `?scene=rain&view=7` for the arcade. Try `?scene=moon&view=4` for the full moon above the wet paving. Choose from `gold`, `rain`, `mist`, `snow`, `cloud` and `moon` at views 1–9. Add `&time=23:45` to set the local time or `&lang=zh` for Chinese controls.

These captures use the Mac hardware renderer. The raster preview estimates reflections from objects visible on screen. Turn the camera past a lamp and its reflection can disappear. The native renderer traces offscreen sources too.

<details>
<summary>Watch the morning shower clear at a fixed time and camera (native Hybrid)</summary>

![A break in the clouds reveals a golden reflection under the pedestrians on the Royal Mile](docs/clearing.webp)

</details>

<details>
<summary>Raindrops in the lantern reflection (native Hybrid, three-second loop)</summary>

![Ripples pass through a golden reflection on the wet paving beside St Giles’](docs/ripples.webp)

</details>

<table>
  <tr>
    <td width="50%"><a href="docs/forecast-gold.webp"><img src="docs/forecast-gold.webp" alt="Last light · 17:15"></a><br><strong>Last light · 17:15</strong></td>
    <td width="50%"><a href="docs/forecast-rain.webp"><img src="docs/forecast-rain.webp" alt="Blue hour · 18:30"></a><br><strong>Blue hour · 18:30</strong></td>
  </tr>
  <tr>
    <td width="50%"><a href="docs/forecast-mist.webp"><img src="docs/forecast-mist.webp" alt="Sea haar · 06:30"></a><br><strong>Sea haar · 06:30</strong></td>
    <td width="50%"><a href="docs/forecast-snow.webp"><img src="docs/forecast-snow.webp" alt="First snow · 00:00"></a><br><strong>First snow · 00:00</strong></td>
  </tr>
  <tr>
    <td width="50%"><a href="docs/forecast-4-gold.webp"><img src="docs/forecast-4-gold.webp" alt="Sun through the branches · View 4"></a><br><strong>Sun through the branches · View 4</strong></td>
    <td width="50%"><a href="docs/forecast-7-rain.webp"><img src="docs/forecast-7-rain.webp" alt="Rain by the arcade · View 7"></a><br><strong>Rain by the arcade · View 7</strong></td>
  </tr>
  <tr>
    <td width="50%"><a href="docs/forecast-cloud.webp"><img src="docs/forecast-cloud.webp" alt="High noon · 12:00"></a><br><strong>High noon · 12:00</strong></td>
    <td width="50%"><a href="docs/forecast-4-moon.webp"><img src="docs/forecast-4-moon.webp" alt="Moonlight · View 4"></a><br><strong>Moonlight · View 4</strong></td>
  </tr>
</table>

### A storm on the Royal Mile

| [Rain · 19:15](docs/forecast-9-1915.webp) | [Lightning · 19:15](docs/forecast-9-lightning.webp) |
| --- | --- |
| ![Rain in the evening by St Giles’](docs/forecast-9-1915.webp) | ![Cool light on the stonework, with warm streetlights still reflected on the paving](docs/forecast-9-lightning.webp) |

Press **4** to face the other end of the street, then hold **K**. Turn around and watch the same light fall across the stone and rain. The procedural branches fade before the clouds. The sky shows the individual channels. A temporary change to the key and environment lights drives the shadows and indirect light.

Open `?light=storm#light` on the local landing page to drag between the two native captures. Start a walk in the held light with `?view=9&scene=rain&time=19:15&lightning=hold`.

### First footprints

Start [under the arch](docs/snow-arch.webp) at view **8** and choose **First snow**. Drag **Stone → Snow** to see the exposed street turn white while the paving under the arch stays dark. **X** runs the transition over eight seconds. The time of day and street lights stay under your control.

| [From the arcade · 8](docs/snow-arch.webp) | [After a short walk · 9](docs/snow-tracks.webp) |
| --- | --- |
| ![Warm stone under the arch frames the snowy square](docs/snow-arch.webp) | ![A trail of alternating boot prints leads up the Royal Mile](docs/snow-tracks.webp) |

Open the browser walk with `?view=8&scene=snow&cover=play` or `?view=9&scene=snow&low=1&cover=92`. On a phone, walk with your left thumb, open the clock panel and tap **Return** to look back from the starting camera. Set **cover** from 0 to 100 to hold a particular amount of snow.

The snow is a [material layer](viewer/snow.ts) driven by the street’s roof heights, surface slopes and a patchy drift pattern. It leaves the walking surface and building geometry in place. The [tracks](viewer/tracks.ts) follow your steps on snowy paving. The viewer keeps the last 112 prints and draws the ones within about six metres. Melting the snow completely or leaving the snow forecast clears them.

### Walk out of the arcade

Choose **Blue hour** and press **8** to shelter under the arch. Hold **W** to step out into the rain. The warm light on passing drops and flakes fades as they move away from the lanterns. Press **L** to switch the lights off. Choose **9** for the view along the wet pavement and try [morning mist](docs/forecast-9-mist.webp) from the same spot.

| [Under cover · 8](docs/forecast-8-rain.webp) | [At the kerb · 9](docs/forecast-9-rain.webp) |
| --- | --- |
| ![Looking out at the rain from the arcade](docs/forecast-8-rain.webp) | ![Lanterns reflected on the Royal Mile](docs/forecast-9-rain.webp) |

### Time and city lights

Select **Last light**, press **4**, then **Shift+N** or tap **Sunset**. Watch the reflection withdraw along the cobbles, then press **7** as the arcade lights come on. Return to **4** for moonlight. The walk from **17:15** to **23:20** takes about 15 seconds and slows down on slower devices. **P** pauses or resumes. **Shift+N** reverses the journey in place, and **V** changes the weather without stopping the clock.

For a direct start, append `?view=4&scene=gold&dusk=play` or `?view=7&scene=gold&dusk=reverse` to the local web viewer URL. Add `&time=18:30` to start partway through. On **Auto**, windows light up in groups as the sky cools. [ThreeRT #450](https://github.com/meshy-dev/ThreeRT/pull/450) carries the changing sky colour into indirect light and reflections in the native build.

![The last light fades over the Royal Mile in native ThreeRT Hybrid](docs/evening.webp)

Press **N** to jump between noon and midnight or drag the time slider. **T** advances to dusk, night, dawn and day. **P** plays or pauses a two-minute day. Choosing a time pauses playback and leaves the camera in place.

Use **L** to switch the floodlights, street lamps and window lights together. The setting stays in effect when the clock advances or you choose another time. Press **Shift+L** to return to **Auto**. The three buttons under **City lights** also work with a pointer.

<table>
  <tr>
    <td width="50%"><a href="docs/dawn.webp"><img src="docs/dawn.webp" alt="Dawn · 06:30"></a><br><strong>06:30 · Dawn</strong></td>
    <td width="50%"><a href="docs/noon.webp"><img src="docs/noon.webp" alt="Noon · 12:00"></a><br><strong>12:00 · Noon</strong></td>
  </tr>
  <tr>
    <td width="50%"><a href="docs/dusk.webp"><img src="docs/dusk.webp" alt="Dusk · 17:30"></a><br><strong>17:30 · Dusk</strong></td>
    <td width="50%"><a href="docs/midnight.webp"><img src="docs/midnight.webp" alt="Midnight · 00:00"></a><br><strong>00:00 · Midnight</strong></td>
  </tr>
</table>

<details>
<summary>Watch a full day in 12 seconds (native Hybrid, 1 MB)</summary>

![Sunrise, sunset and streetlights on the Royal Mile](docs/lighting/day-night.webp)

</details>

The viewer starts at 17:15. Choose **Moonlight** at view **4**, then slide the clock to 01:00. As the moon passes behind the roof, the light on the paving moves with it. The sun and moon, clouds, fog, exposure, floodlights, lanterns and windows follow the same clock. ThreeRT traces shadows, bounced light and reflections against the existing geometry as the lighting changes. The WebGPU preview uses shadow maps and the environment map. The cycle is designed for the scene and runs independently of the date and time zone.

## Play in the browser

**[edinburgh.threert.app](https://edinburgh.threert.app/)** has a preview that runs in the browser: [play it](https://edinburgh.threert.app/play/). Three.js draws the scene with WebGPU, without ray tracing. Use a desktop browser with WebGPU, such as Chrome or Edge. The scene is about 190 MB to download.

## Open in ThreeRT

[ThreeRT](https://threert.dev/download/) for macOS, Windows and iPhone opens this repository and traces shadows, reflections and indirect light on the GPU’s ray-tracing hardware. Install it, then select **Open in ThreeRT** on [edinburgh.threert.app](https://edinburgh.threert.app/), or open `threert://github.com/threert/EdinburghRT`. ThreeRT reads [threert.json](threert.json) to find the entry, the scene and the hosted package.

## Street views

<table>
  <tr>
    <td width="50%"><a href="docs/rain.webp"><img src="docs/rain.webp" alt="A pink umbrella beside the rain-darkened paving"></a><br><strong>After the rain</strong><br><sub>Royal Mile</sub></td>
    <td width="50%"><a href="docs/crown.webp"><img src="docs/crown.webp" alt="Stone buttresses and the crown steeple against a cloudy sky"></a><br><strong>The crown steeple</strong><br><sub>St Giles’ Cathedral</sub></td>
  </tr>
  <tr>
    <td width="50%"><a href="docs/entrance.webp"><img src="docs/entrance.webp" alt="Carved stonework and two lanterns framing the cathedral doorway"></a><br><strong>Carved stone</strong><br><sub>Cathedral doorway</sub></td>
    <td width="50%"><a href="docs/arcade.webp"><img src="docs/arcade.webp" alt="Warm lamps beneath the sandstone arcade"></a><br><strong>Under the arches</strong><br><sub>Sandstone arcade</sub></td>
  </tr>
</table>

All five images were captured in the native viewer. Select an image to view it at full size.

## Quick start

### Explore a recorded evening

After `npm ci`, run `npm run preview` and open the **Evening preview** link. This page works in a browser with H.264 playback. It loads one 2–4 MB clip to start, captured with native ThreeRT Hybrid. Pick **Street** or **Arcade**, drag the clock and change the weather without losing the time. **Split** puts two forecasts side by side. Drag anywhere on the picture to move the divider or tap the right label to change the second forecast.

![Clear sunset and evening rain at the same time on the Royal Mile](docs/evening-split.webp)

**Space** plays or pauses. **V** changes weather, **C** toggles the split and **H** hides the controls. For a paused comparison, open `/evening/?scene=snow&compare=rain&view=7&time=19:30&paused=1`. **Walk here** opens the free WebGPU walk at the selected time, camera and left-hand weather. It downloads the full scene and uses rasterisation.

### Walk in the browser

For the **browser preview**, use Node.js 24 or newer and a WebGPU-capable browser. You can also [download the source ZIP](https://github.com/threert/EdinburghRT/archive/refs/heads/main.zip), extract it, then run the two npm commands in the project folder.

```sh
git clone https://github.com/threert/EdinburghRT.git
cd EdinburghRT
npm ci
npm run dev
```

Open the local URL printed by Vite. This preview uses the browser’s WebGPU renderer. For hardware ray tracing, use the native build below.

All scene assets are in this repository. The first run restores eight Brotli-compressed files and verifies all 33 assets against their SHA-256 checksums. Allow about 585 MiB for the restored scene and another copy for the desktop build. Blender and Git LFS are unnecessary.

## Native hybrid ray tracing

The day/night controls have been tested on Apple M5 with Metal. On macOS, install Rust and Xcode Command Line Tools. On Windows, install Rust with the MSVC toolchain and Visual Studio Build Tools with **Desktop development with C++**. See [ThreeRT’s desktop guide](https://github.com/meshy-dev/ThreeRT/blob/ec02014fbab747b3a969fb857cdef7468797b9c9/webgpu/HYBRID.md) for the platform requirements.

After `npm ci`, run the commands below in EdinburghRT. The first command uses Git to assemble the [tested ThreeRT revisions](tools/sdk.ts) in `.local/`, verifies the resulting Git tree and installs dependencies. Run it once per SDK revision. Existing ThreeRT checkouts stay untouched.

```sh
npm run sdk:hybrid
npm run build
npm start
```

To use your own SDK, pass `npm run build -- <path-to-ThreeRT>` or set `THREERT_DIR`. These take priority over the pinned checkout, followed by the original `../ThreeRT` fallback. The first native build fetches the toolchain dependencies and JavaScriptCore on Windows. Keep the executable in `dist/` beside its runtime and assets.

Look for `hardware ray queries: true` on startup. The balanced preset uses Sobol sampling, temporal denoising and a ray grid at half the output width and height. The scene renders at the window resolution by default. The first frame can take longer while the GPU compiles the scene.

For smoother camera motion, start with `npm start -- --quality performance`. Two additional options keep both diffuse segments and the animated lighting.

- Use `--reflection-samples 1` for fewer glossy rays at full resolution.
- Use `npm start -- --quality performance --render-scale 0.75` to render at 960×540 in the default 1280×720 window. Three.js reconstructs the output with temporal upsampling (TAAU). Small signs and stonework look softer. The clock stays at window resolution.

For variable sampling with the balanced limits, try `npm start -- --ray-sampling adaptive`. For stills, `npm start -- --quality quality --diffuse-bounces 3` traces three diffuse segments on a full-resolution ray grid. It costs about seven times as much per frame as the default on Apple M5. See [timings and image differences](docs/lighting.md#playback-and-frame-time) for all eight configurations.

The native viewer uses [ThreeRT #424](https://github.com/meshy-dev/ThreeRT/pull/424) to trace sky visibility along two diffuse segments. Reflections sample both the city and the sky using the roughness of the wet paving. Try `npm start -- --diffuse-bounces 3` to change the path length from its default of two. Values from 1 to 4 are supported. With an older SDK the build prints a warning and keeps its original indirect lighting.

[ThreeRT #434](https://github.com/meshy-dev/ThreeRT/pull/434) adds shadows for the eight street lanterns. Press **7**, then **N** for midnight and **L** to compare the lit and unlit arcade. The native build requests 11 shadow lights. Use `npm start -- --shadow-lights 3` to return to the original light budget. The web viewer and older SDKs keep the three primary shadow lights. See the [street lighting comparison](docs/street-lights.md).

With [ThreeRT #447](https://github.com/meshy-dev/ThreeRT/pull/447), reflections follow the changing surface normals on puddles and paving. The ripples stay anchored to the street, share the precipitation shelter map and fade with distance. They are procedural and leave the mesh intact. The browser uses the same normals for screen-space reflections. Use native Hybrid for lights outside the frame.

At full resolution, the temporal filter preserves more paving highlights and window detail as the camera settles. Day and night switches start with a fresh image. [ThreeRT #440](https://github.com/meshy-dev/ThreeRT/pull/440) keeps small details such as the studs on the cathedral door in shadow. See the [per-view path tracing comparison](docs/temporal-lighting.md).

The remaining patches include [native time controls](https://github.com/meshy-dev/ThreeRT/pull/427), [faster first-frame mesh preparation](https://github.com/meshy-dev/ThreeRT/pull/428) and [more precise ray origins](https://github.com/meshy-dev/ThreeRT/pull/432). [ThreeRT #436](https://github.com/meshy-dev/ThreeRT/pull/436) lets the second segment pick up sky light reflected by metal. Use `npm start -- --bounces 2` to also trace indirect light inside reflections. The [Metal fix](https://github.com/meshy-dev/ThreeRT/pull/437) keeps ray tracing data resident during animation. The [comparison guide](docs/lighting.md#tested-sdk) lists the three-light baseline.

[Compare nine views with full path tracing and reproduce the results](docs/lighting.md). The comparisons use a common HDR sky and AgX with fog and post grading disabled. Streetlights, emissive windows and scene materials stay in place.

## Controls

| Input | Action |
| --- | --- |
| **W A S D** · **Shift** | Walk · hold to move faster |
| **Mouse drag** · **Arrow keys** | Look around. Click to lock the pointer where supported. |
| **1 – 9** | Jump to nine street-level viewpoints |
| **Z** | Lower the camera to the paving or stand up while on foot |
| **F** · **E / Q** | Toggle flight · climb / descend |
| **C** | Toggle obstacle collisions |
| **R** · **Home** | Return to the start |
| **G** · **V** · **H** | Recall a scene · change weather only · hide or show the controls |
| **B** · **Shift+B** | Start or reverse the shower · jump to the morning shower at view 9 |
| **Shift+N** | Play the sunset or reverse it from the current time |
| **N** · **T** | Switch between noon and midnight · next lighting preset |
| **X** · **Shift+X** | Accumulate or melt snow · jump to the low midnight view for footprints |
| **K** · **Shift+K** | Trigger lightning, hold to freeze · jump to a held strike outside St Giles’ |
| **L** · **Shift+L** | Toggle city lights · restore automatic lighting |
| **P** · **[ / ]** | Play or pause the cycle · step back or forward one hour |
| **F6** | Toggle ray tracing in the native viewer |
| **Esc** | Release a locked pointer or close the native window |
| **Touch** | Push on the left third to walk, push farther to run, drag elsewhere to look and double-tap to advance to the next view |
| **Touch controls** | Tap the camera number to pick a view, **+** to adjust the weather and lamps, or the eye to hide and restore the controls |
| **−** / **+** on the clock | Fold or reopen the lighting controls. The time and Play button stay visible. |

Free movement is on by default. Your feet follow the paving, but railings and walls do not block your path. The scene covers the cathedral exterior and a stretch of the Royal Mile. People are static. You may see gaps inside buildings or beyond the modeled streets. Press **R** to return.

## Inside the viewer

The viewer, build tools and tests use **TypeScript** in strict mode. Vite loads [the browser entry](viewer/browser.ts). ThreeRT bundles [the shared renderer](viewer/main.ts) for the desktop. Node.js runs the tools and tests directly from their `.ts` files.

A static [height map](tools/shelter.ts) shelters walkers from precipitation under roofs. It records the highest surface above each point of the street. It approximates vertical cover, so wind cannot carry rain sideways under the edge of a roof. After changing the city geometry, regenerate it with `node tools/shelter.ts` and run `npm run scene`.

[Geometry and materials](viewer/scene.ts) · [Navigation](viewer/navigation.ts) · [Scene format](viewer/assets.ts) · [Asset checksums](geometry/manifest.json)

The static meshes carry [precomputed culling spheres](geometry/spheres.json). After changing the city geometry, run `node tools/bounds.ts`. The tests compare all 133 spheres with Three.js.

The scene has **3.95 million triangles** in **133 mesh groups**. The camera uses a local origin to keep fine masonry detail stable. Separate height maps let you cross a railing without losing the height of the street below it.

| Command | What it checks or produces |
| --- | --- |
| `npm run typecheck` | Check the viewer, tools and tests without emitting JavaScript |
| `npm test` | Run type checking and validate assets, mesh layout, height grids and navigation without a GPU |
| `npm run test:native` | A 72-frame hardware RT walk checking navigation, light changes, playback and pause. Add `-- --scaled` to check TAAU |
| `npm run test:weather` | Cycle through six lighting scenes and write six 720p hardware captures to `out/weather-*/` |
| `npm run test:stability` | Check repeated day and night switches and measure changes between still frames |
| `npm run test:cycle` | Replay a full day and check the clock, lighting history and geometry. Add `-- --capture` to save 720 frames at 1280×720 |
| `npm run compare:lighting` | Save matched native frames, error metrics and an offline comparison slider in `out/lighting.html`. Build the [path renderer](docs/lighting.md) first |
| `npm run compare:lighting -- --offline` | Retrace each scene from scratch at 2,048 samples per pixel and eight bounces, with no denoising. Open `out/offline/lighting.html` |
| `npm run compare:lighting -- --hd` | Compare at 1280×720. Combine with `--offline`, `--cycle`, `--day-night`, `--lights` or `--tour`, e.g. `--offline --hd rain 0` writes `out/offline/hd/lighting.html` |
| `npm run compare:lighting -- --cycle` | Compare 12 instants without pausing the clock. Open `out/playback/lighting.html` |
| `npm run compare:lighting -- --day-night` | Switch from noon to midnight and back with **N** at four viewpoints. Compare frames 1 and 13 to path tracing in `out/day-night/lighting.html`. |
| `npm run compare:lighting -- --lights` | Switch city lights at four fixed cameras. Compare the first and thirteenth frames with the path tracer in `out/lights/lighting.html` |
| `npm run compare:lighting -- --tour` | Compare 15 frames while the camera and clock move together. Open `out/tour/lighting.html` |
| `npm run compare:lighting -- --tour --adjacent` | Compare the RGB changes between consecutive frames in five camera moves. Replace `--tour` with `--cycle` to hold the camera still. See [frame-to-frame changes](docs/lighting.md#frame-to-frame-changes) |
| `npm run test:tour` | Record five moving shots at 30 fixed steps per second, producing 900 native 1280×720 images |
| `npm run gallery` | Five native captures in `out/`. Try `npm run gallery -- --hour 17.5 royal-mile` for dusk |
| `npm run gallery:evening` | After a native build, record both views and all three forecasts in `out/evening/`. Requires FFmpeg with libx264. Append `-- gold4` to record one clip. |
| `npm run web` | Build the homepage, `/evening/` and `/play/` in `web/dist` |
| `npm run preview` | Build and serve the complete site locally with the verified scene files |
| `npm run deploy` | Upload changed scene files to R2 and deploy the [Worker](web/worker.ts) (maintainers) |

`test:native`, `test:stability`, `test:cycle`, `test:tour`, `compare:lighting` and `gallery` require a native build and a GPU with hardware ray queries.

## Credits

[ThreeRT](https://github.com/meshy-dev/ThreeRT) by Meshy · [Three.js](https://github.com/mrdoob/three.js) · [Edinburgh Through the Lens](https://github.com/w1379/Edinburgh-Through-the-Lens) by w1379

The original scene is licensed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). This adaptation changes scene extent, materials, lighting, navigation and camera placement. Map data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright). Contains Scottish Government data © Crown copyright and OS data © Crown copyright and database right. [Full credits and notices](notices/README.md).
