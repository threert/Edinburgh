# Hybrid lighting against the path tracer

These tables use the three-light build. See [Street lights](street-lights.md) for the eleven-light build and its matching path references. The native viewer follows the available shadow budget, including when recording a comparison.

Across nine matched 512×288 views, the traced lighting preset reduced mean absolute RGB error by **64.6%**, from **9.16 to 3.24** levels per channel. Mean block SSIM rose from **0.7411 to 0.9078**. Both measures improved in all nine views. The reference uses offline path tracing at 2,048 samples per pixel. The wet street at noon has the largest remaining error. Fine edges are softer in Hybrid and the reflected sky spreads differently across the stones.

| Additive sky | Traced sky, two segments | Offline path tracing, 8 bounces |
|:---:|:---:|:---:|
| ![Doorway at noon with additive sky](lighting/entrance-12h-additive.webp) | ![Doorway at noon with traced sky](lighting/entrance-12h-traced.webp) | ![Doorway at noon, reference](lighting/entrance-12h-path.webp) |
| ![Royal Mile at midnight with additive sky](lighting/royal-mile-0h-additive.webp) | ![Royal Mile at midnight with traced sky](lighting/royal-mile-0h-traced.webp) | ![Royal Mile at midnight, reference](lighting/royal-mile-0h-path.webp) |
| ![Paving at noon with additive sky](lighting/rain-12h-additive.webp) | ![Paving at noon with traced sky](lighting/rain-12h-traced.webp) | ![Paving at noon, reference](lighting/rain-12h-path.webp) |

## Capture conditions

Each renderer draws the same 3,950,000 triangles with the same [materials](../viewer/scene.ts), [clock](../viewer/lighting.ts), [camera](../tools/views.ts), exposure and AgX output. Both use the same HDR environment as the background. The comparison disables fog, the procedural cloud tint, bloom, fabric color correction and vignette so they do not affect the score. The [gallery](../README.md#from-dawn-to-midnight) shows the complete viewer.

- Apple M5, Metal, 512×288 output unless specified. Hybrid uses the balanced preset, a 256×144 ray grid, Sobol sampling, temporal denoising and Three.js temporal anti-aliasing (TRAA). Both hybrid modes start a fresh process and accumulate 13 frames per camera.
- The additive preset uses a prefiltered environment, one-hit indirect lighting and eight ambient occlusion samples. Enabling `--diffuse-bounces 2` traces two diffuse segments plus sky visibility for glossy reflections, using the green channel of roughness maps and material-dependent Fresnel weights. Both paths already account for occlusion, so the preset skips the extra ambient occlusion rays. Both presets use a 0.5357° solar disk and local lights with a 2 cm radius, matching the reference. The table measures the combined change.
- ThreeRT’s offline path renderer starts from scratch at full resolution with up to eight bounces and 2,048 samples per pixel. There is no temporal history, denoising or upscaling. [#429](https://github.com/meshy-dev/ThreeRT/pull/429) keeps linear textures linear and [#430](https://github.com/meshy-dev/ThreeRT/pull/430) samples fractional opacity on camera, reflection and shadow rays. Both hybrid modes use the same reference PNG.
- The [measurement](../tools/image-error.ts) compares all display-encoded RGB channels on a 0–255 scale, including the background and silhouette edges. SSIM uses non-overlapping 8×8 blocks of Rec. 709 luma. Each row has equal weight in the mean. Lower MAE and RMSE are better. Higher SSIM is better.

| Camera | Time | Additive MAE | Traced MAE | Traced RMSE | Traced SSIM |
| --- | ---: | ---: | ---: | ---: | ---: |
| royal-mile | 12:00 | 9.33 | 3.25 | 5.87 | 0.9202 |
| royal-mile | 17:30 | 8.18 | 3.32 | 7.01 | 0.9244 |
| royal-mile | 00:00 | 5.60 | 3.28 | 6.79 | 0.9238 |
| arcade | 00:00 | 5.73 | 2.43 | 5.20 | 0.9491 |
| entrance | 00:00 | 5.11 | 2.86 | 6.23 | 0.9407 |
| entrance | 12:00 | 13.40 | 2.67 | 4.60 | 0.9132 |
| arcade | 12:00 | 12.22 | 1.67 | 3.68 | 0.9523 |
| rain | 12:00 | 14.44 | 4.91 | 8.27 | 0.8110 |
| rain | 00:00 | 8.40 | 4.74 | 9.37 | 0.8358 |
| **Mean** | | **9.16** | **3.24** | **6.34** | **0.9078** |

With the [previous reflection weights](https://github.com/meshy-dev/ThreeRT/commit/b05abd4fb8f8d6670f5b05eca5d8f713599800ce), the traced preset averaged 3.89 MAE. [Material-dependent Fresnel weights](https://github.com/meshy-dev/ThreeRT/commit/4a9278b3ba847656b67302da6bc32cbdb23b79ed) brought that to 3.35. [More precise depth](https://github.com/meshy-dev/ThreeRT/pull/432) further reduced MAE and improved SSIM in every view. The wet paving improved most, from 5.27 to 5.07 at noon and 4.98 to 4.80 at midnight.

[Interleaving ray samples](https://github.com/meshy-dev/ThreeRT/commit/4ca3b94b4853cd2f66672ee9b1ec83432eb2597b) puts a sample in every row and column of each complete 4×4 tile on every frame. Each pixel is still sampled once per four frames. With all other settings fixed, this brought the mean at frame 13 from 3.28 to 3.24. In a separate 32-frame hold at each of the nine views, mean frame-to-frame RGB change after frame 13 fell from 0.398 to 0.380. The ray count stayed fixed.

Rescoring the same 18 Hybrid images against the live path renderer (five bounces, 16 frames × eight samples, denoised) gives 9.05 and 3.79 MAE with 0.7511 and 0.9040 SSIM. The earlier weights scored 3.48 MAE against this live reference. The two path modes disagree most on reflections. The offline reference has more samples, more bounces and no reconstruction filter.

## Native 720p

At 1280×720, across the same nine views, mean RGB error fell **68.8%** from **8.70 to 2.72** and mean SSIM rose from **0.7516 to 0.9213**. Both measures improved in all nine. Hybrid used a 640×360 ray grid and 13 frames. The path tracer rendered each view at native 720p with 2,048 samples per pixel and up to eight bounces.

| Camera | Time | Additive MAE | Traced MAE | Traced RMSE | Traced SSIM |
| --- | --- | ---: | ---: | ---: | ---: |
| royal-mile | 12:00 | 8.92 | 2.77 | 5.61 | 0.9197 |
| royal-mile | 17:30 | 7.66 | 2.65 | 5.95 | 0.9306 |
| royal-mile | 00:00 | 5.23 | 2.77 | 5.73 | 0.9333 |
| arcade | 00:00 | 5.42 | 1.99 | 4.25 | 0.9605 |
| entrance | 00:00 | 4.57 | 2.23 | 5.13 | 0.9596 |
| entrance | 12:00 | 12.65 | 2.17 | 3.84 | 0.9370 |
| arcade | 12:00 | 11.88 | 1.35 | 2.95 | 0.9648 |
| rain | 12:00 | 14.08 | 4.48 | 8.03 | 0.8307 |
| rain | 00:00 | 7.88 | 4.04 | 7.81 | 0.8557 |
| **Mean** | | **8.70** | **2.72** | **5.48** | **0.9213** |

Add `--hd` to the [paired comparison](#reproduce) to write `out/offline/hd/lighting.html`. The report embeds all 27 PNGs. The two resolutions have different pixel footprints, so compare presets within a resolution.

### Continuous replays at 720p

Hybrid runs at 1280×720 with a 640×360 ray grid. The tour moves the camera and advances the clock. The day replay keeps the camera on the Royal Mile for a full cycle. The path tracer renders each observed pose and time independently at 2,048 samples per pixel with eight bounces. For a matched replay, run `npm run compare:lighting -- --offline --hd --tour` or replace `--tour` with `--cycle`.

| Sequence | Frames | Observations | MAE | RMSE | SSIM |
| --- | ---: | ---: | ---: | ---: | ---: |
| Moving camera | 985 | 15 | 2.67 | 5.70 | 0.9271 |

## Tested SDK

For this baseline, use the [README build commands](../README.md#native-hybrid-ray-tracing) with `pull/424/head` in place of `pull/434/head` and the four revisions below.

- [#424](https://github.com/meshy-dev/ThreeRT/pull/424) at [4ca3b94](https://github.com/meshy-dev/ThreeRT/commit/4ca3b94b4853cd2f66672ee9b1ec83432eb2597b) implements traced sky visibility, diffuse transport, glossy reflections and lighting cut detection.
- [#427](https://github.com/meshy-dev/ThreeRT/pull/427) at [2dc8fa8](https://github.com/meshy-dev/ThreeRT/commit/2dc8fa8edcc932a4cb1ed83a41fa4ff57715b74a) loads the clock styles and updates the controls in the packaged viewer.
- [#428](https://github.com/meshy-dev/ThreeRT/pull/428) at [9d89e20](https://github.com/meshy-dev/ThreeRT/commit/9d89e20afc1ffe50980a11de59c084c785667665) speeds up mesh preparation.
- [#432](https://github.com/meshy-dev/ThreeRT/pull/432) at [0b97e24](https://github.com/meshy-dev/ThreeRT/commit/0b97e24966e1526314c6ffd20c740d30ad0e20cc) reconstructs ray origins from reversed depth for large perspective scenes.

The static city uses precomputed bounding spheres. With those bounds already cached, three runs of the same executable at 512×288 gave a median first-frame CPU time of 16.08 s with JS triangle packing and 0.87 s with native packing. All 27 comparison PNGs matched byte for byte. This measures the first frame after loading assets. It excludes steady-state frame rate.

## Reproduce

First follow the [native build steps](../README.md#native-hybrid-ray-tracing). Use the hybrid revision linked there. For the path renderer, use a separate checkout with the [macOS MetalFX build fix](https://github.com/meshy-dev/ThreeRT/pull/422), the [linear texture fix](https://github.com/meshy-dev/ThreeRT/pull/429), [opacity on primary and secondary rays](https://github.com/meshy-dev/ThreeRT/pull/430) and the [offline capture option](https://github.com/meshy-dev/ThreeRT/pull/431). From the EdinburghRT directory, run the following in a POSIX shell.

```sh
git -C ../ThreeRT fetch origin pull/422/head pull/429/head pull/430/head pull/431/head
git -C ../ThreeRT worktree add --detach ../ThreeRT-path 4600ccf435973071e0a114660d217169413a92d8
git -C ../ThreeRT-path merge --no-edit 1bf68deda8b5e795ef30be6256f46ee6d0a192c2
git -C ../ThreeRT-path merge --no-edit 31354d146ee86e50ac4b6f248e4a6a6d9c23ddac
git -C ../ThreeRT-path merge --no-edit 4ca62c0a65a283142f7e20fbf1bc269ad9a2d333
npm --prefix ../ThreeRT-path ci
npm --prefix ../ThreeRT-path run build -- --renderer path
export THREERT_PATH_DIR=../ThreeRT-path
npm run compare:lighting
```

Use `THREERT_DIR` for a hybrid SDK outside `../ThreeRT`. If both renderers are built in one checkout, leave `THREERT_PATH_DIR` unset. On PowerShell, set `$env:THREERT_PATH_DIR = "../ThreeRT-path"` in place of the export.

Open `out/lighting.html` to drag the divider between Hybrid and the path tracer. The report embeds the original PNGs and works offline. Select **RGB error ×4** for the absolute channel differences. Black pixels match. Point at a pixel, tap it or use the arrow keys to magnify the same patch on both images and read both colors and the unscaled error. Hold Shift with an arrow key to move eight pixels at a time. The selected position stays fixed when you switch modes. The run also writes the images, logs and `out/lighting.json`. To render just one pair, use `npm run compare:lighting -- royal-mile 17.5` or `npm run compare:lighting -- crown 6.5`. Save any results you want to keep before repeating a run. To reproduce all three columns and switch between the two hybrid methods in the report, run the commands below. Paired mode launches the same additive build twice per view and enables the traced sky on the second launch. Both captures use the same path reference. The offline comparison opens from `out/offline/lighting.html`. The last command restores the default viewer.

```sh
npm run build -- --additive
npm run compare:lighting -- --offline --paired
npm run build
```

### Choosing a reference

Use the live reference for a quick check. For a more accurate measurement, append `--offline`. The path host submits the scene once, then traces a fresh image with no preview history, upscaling or denoising. A sample count is a finite estimate and bright reflections may retain noise. `--hd` changes the size of both renderers. It preserves the hybrid sampling preset.

| Options | Image size | Path reference | Report directory |
| --- | --- | --- | --- |
| Default | 512×288 | 16 frames × 8 samples, 5 bounces, denoised | `out/` |
| `--hd` | 1280×720 | 32 frames × 8 samples, 5 bounces, denoised | `out/hd/` |
| `--offline` | 512×288 | 2,048 samples per pixel, 8 bounces | `out/offline/` |
| `--offline --hd` | 1280×720 | 2,048 samples per pixel, 8 bounces | `out/offline/hd/` |

Choose one replay per run. For example, `npm run compare:lighting -- --offline --lights` writes `out/offline/lights/lighting.html`. The same options work with `--cycle` (subdirectory `playback`), `--tour` (subdirectory `tour`) and the `--paired` setup above. For a single wet-road frame, try `npm run compare:lighting -- --offline --hd rain 0`. High sample counts take substantially longer.

### Temporal history

TRAA uses the two spare channels of the fabric mask for motion vectors. A camera cut, a city light switch or a clock jump of five scene minutes or more discards the previous color for one frame and calls `resetHybridHistory()` before drawing. Continuous playback keeps both histories through midnight. In a separate nine-cut replay at full resolution, only four of 3,981,312 RGB values differed from a control with previous color disabled. Each differed by one level. A 3,622-frame fixed-step run, including warm-up and pause, completed a full day without clearing the lighting history after startup. The static scores do not measure motion trails or frame time. `npm run test:native` exercises walking, day/night cuts and playback separately.

## Continuous daylight comparison

The daylight, lamp and walk replays use the same offline path settings as the static comparison.

Run `npm run compare:lighting -- --offline --cycle` with the default traced build. One hybrid process plays the full day on the Royal Mile. At each observation the camera stays fixed and the clock keeps running. The path renderer then traces the same 12 instants individually. Open `out/offline/playback/lighting.html` to compare them, or append a camera name such as `rain` to the command to repeat the experiment there.

The Royal Mile averaged **3.04 MAE** and **0.9200 SSIM** over 12 instants in 3,622 uninterrupted frames. The earlier reflection and depth settings averaged 3.89 MAE against these same path images. These isolated instants do not measure flicker. See [frame-to-frame changes](#frame-to-frame-changes) for consecutive samples.

| Time | MAE | SSIM | Time | MAE | SSIM |
| --- | ---: | ---: | --- | ---: | ---: |
| 05:30 | 2.86 | 0.9172 | 17:30 | 3.63 | 0.9197 |
| 06:00 | 2.73 | 0.9229 | 18:00 | 2.80 | 0.9247 |
| 06:30 | 2.73 | 0.9239 | 18:30 | 2.71 | 0.9259 |
| 08:00 | 3.07 | 0.9120 | 20:00 | 2.87 | 0.9241 |
| 12:00 | 3.25 | 0.9179 | 00:00 | 3.23 | 0.9227 |
| 16:00 | 3.67 | 0.9104 | 05:00 | 2.93 | 0.9190 |

## Switching city lights

Press **L** to toggle the street lamps, cathedral floodlights and window emission together. Press **Shift+L** to return to the automatic dusk and dawn fades. The **City lights** buttons also work while the clock is playing. The two native captures below use the same camera, moon, sky and exposure at midnight, with the viewer's fog, bloom and color grading.

| Midnight, city lights off | Midnight, city lights on |
|:---:|:---:|
| ![Royal Mile with the city lights off](lighting/lamps-off.webp) | ![Royal Mile with the city lights on](lighting/lamps-on.webp) |

Run `npm run compare:lighting -- --offline --lights` and open `out/offline/lights/lighting.html`. Each of four cameras stays fixed for 39 frames. After 13 frames on automatic, the [replay](../tools/city-lights.ts) presses **L** twice, 13 frames apart, while checking the clock, lighting history and geometry. The Royal Mile uses 17:30. The entrance, arcade and wet paving use midnight.

At 512×288, the first frame across eight switches averages **3.73 MAE** and **0.8788 SSIM**. Frame 13 averages **2.75 MAE** and **0.9223 SSIM**. Each state uses a fresh 2,048-sample reference. Choose **RGB error ×4** to see where reflections on the wet paving still differ after accumulation.

At 1280×720, the same eight switches averaged **2.98 MAE** and **0.9057 SSIM** on frame 1, then **2.26 MAE** and **0.9351 SSIM** on frame 13. All eight improved on both measures. Add `--hd` to the command above to write `out/offline/hd/lights/lighting.html`.

## First frame after a cut

A new view has no samples from the previous lighting. At full resolution the [resolve](../viewer/motion.ts) centers the first frame on the pixel grid. It combines four bilinear samples in square-root space to preserve the contrast around bright lamps. This estimate seeds the history. The next 12 frames gradually return to the usual 5% minimum current weight and neighborhood clipping. The filter uses the existing color attachment and schedules no extra rays or render passes.

In a single process with the nine camera and time pairs above, each held for 14 frames, the first output improved from 6.47 to 4.68 MAE. The mean error over frames 1–13 fell from 4.34 to 3.84. The mean absolute RGB change from frame 1 to frame 2 fell from 2.17 to 1.12 with the camera still. In the separate five-view 960×540 sequence, the first output improved from 5.98 to 4.68 MAE. These short tests measure the response to a cut. Gradual animation keeps Three.js jitter active.

## Moving camera

Run `npm run compare:lighting -- --offline --tour` with the traced build and open `out/offline/tour/lighting.html`. The [camera path](../tools/tour.ts) changes position and orientation as the clock advances. During each six-second take the comparison samples the moving view at one, three and five seconds. The path tracer renders those precise poses and times separately. Each row of `out/offline/tour/lighting.json` includes the pose.

At full resolution the [temporal resolve](../viewer/motion.ts) reprojects moving pixels with five Catmull–Rom samples. Stationary pixels use a single sample. After warm-up the resolve uses Three.js r187’s jitter, depth rejection and neighborhood clipping. The scaled viewer continues to use TAAU.

Across the 15 observations at 512×288, Hybrid averaged **3.30 MAE** and **0.9088 SSIM** against the 2,048-sample offline path tracer. Before updating reflection weights and depth precision, the same moving shots averaged **3.64 MAE** and **0.9011 SSIM**.

| Camera | Observation times | Earlier MAE | Current MAE | Current SSIM |
| --- | --- | ---: | ---: | ---: |
| entrance | 05:42, 06:06, 06:30 | 2.74 | 2.70 | 0.9258 |
| crown | 12:12, 12:36, 13:00 | 2.81 | 2.80 | 0.9395 |
| royal-mile | 17:42, 18:06, 18:30 | 4.27 | 3.32 | 0.9101 |
| arcade | 00:12, 00:36, 01:00 | 2.76 | 2.62 | 0.9392 |
| rain | 01:24, 01:48, 02:12 | 5.62 | 5.05 | 0.8297 |

An earlier test isolated the change from [bilinear history](https://github.com/threert/EdinburghRT/commit/024781171bcb6e4750e74197f8b67ca02b82cc3c) to the five-tap resolve using the live, denoised reference. The five shots improved from 3.59 to 3.46 MAE at 512×288 and from 3.19 to 3.08 at 960×540.

The replay checks that lighting history resets at the five take boundaries and accumulates during motion. It also checks that the static geometry stays resident across all 985 frames.

For a video with the viewer's fog, sky and post effects, run `npm run test:tour`. The command saves all 900 frames to a new `out/tour-*` directory. Inside that directory, use the FFmpeg command below with `tour.mp4` as the output filename. The resulting 30-second recording uses fixed time steps and excludes the warm-up before each take.

## Frame-to-frame changes

Run either comparison with the traced build.

| Command | Frames | Report |
| --- | --- | --- |
| `npm run compare:lighting -- --offline --tour --adjacent` | Seven consecutive frames around the midpoint of each of five moving shots | `out/offline/tour/adjacent/lighting.html` |
| `npm run compare:lighting -- --offline --cycle --adjacent` | Seven consecutive frames centered on 06:00, 06:30, 17:30, 18:00 and 00:00 at a fixed camera | `out/offline/playback/adjacent/lighting.html` |

Both replays advance the clock by 24 scene seconds per frame at 30 steps per second. The comparison keeps the original history between observations. The path tracer renders a fresh reference at all 35 poses and times. Omit `--offline` for the quicker denoised reference or add `--hd` for 720p.

**Change MAE** measures how closely Hybrid follows the path tracer from one frame to the next. For each RGB channel, compute `abs((hybridNow - hybridBefore) - (pathNow - pathBefore))`. Average over the image, then over the 30 adjacent pairs. The first frame of each group has no predecessor. The report also shows the regular image scores for all 35 frames.

Select **Change error ×4** for a magnified error map. The pixel probe shows both signed RGB changes and their absolute difference. A constant color offset cancels. A moving edge, lagging shadow or sudden change in a reflection can all raise this score. Reference noise also affects it. Check the image error alongside the change error when judging flicker.

### Measured motion

Each row covers seven consecutive 512×288 frames on Apple M5. The first two scores compare the images. The other columns measure the six transitions within the row. Hybrid Δ and Path Δ are the average magnitudes of the RGB changes in each renderer. Change MAE compares their signed changes at the same pixels. Independent path samples contribute noise even on a static wall.

| Moving view | MAE | SSIM | Hybrid Δ | Path Δ | Change MAE |
| --- | ---: | ---: | ---: | ---: | ---: |
| Doorway | 2.65 | 0.9292 | 1.62 | 2.06 | 1.68 |
| Crown | 2.70 | 0.9461 | 2.67 | 3.45 | 2.63 |
| Royal Mile | 2.96 | 0.9162 | 1.89 | 2.31 | 2.08 |
| Arcade | 2.70 | 0.9369 | 2.22 | 2.72 | 1.97 |
| Wet paving | 4.97 | 0.8370 | 3.13 | 3.83 | 3.48 |
| Mean | 3.19 | 0.9131 | 2.31 | 2.87 | 2.37 |

The wet paving has the largest mismatch during movement. Thin reflections look softer in Hybrid. The five center frames also occur in the 15-view replay. Their Hybrid images agree to within 0.01 RGB MAE per frame.

| Time at fixed view | MAE | SSIM | Hybrid Δ | Path Δ | Change MAE |
| --- | ---: | ---: | ---: | ---: | ---: |
| 06:00 | 2.72 | 0.9230 | 0.34 | 0.10 | 0.41 |
| 06:30 | 2.74 | 0.9230 | 0.36 | 0.09 | 0.42 |
| 17:30 | 3.63 | 0.9206 | 0.47 | 0.20 | 0.57 |
| 18:00 | 2.80 | 0.9244 | 0.36 | 0.11 | 0.42 |
| 00:00 | 3.22 | 0.9229 | 0.38 | 0.02 | 0.39 |
| Mean | 3.02 | 0.9228 | 0.38 | 0.11 | 0.44 |

At 17:30 the lamps and sky change together. That sequence had the largest discrepancy in frame changes. At midnight the reference changed by only 0.02 levels on average, so much of the remaining Hybrid change is shimmer. All five center frames matched the Hybrid images from the 12-observation replay pixel for pixel.

## Playback and frame time

Run `npm run test:cycle` with the default traced build. The replay presses P at 05:00, advances the two-minute day in 3,600 equal steps and presses P again. It checks the clock, hardware ray tracing, lighting and TRAA history and the static geometry after every frame. The default 256×144 run keeps the test small.

Use `npm run test:cycle -- --capture` for a 1280×720 sequence. It saves one frame every five steps in a new directory under `out/`. Run the following command inside that directory to create a 24-second time-lapse with FFmpeg.

```sh
ffmpeg -framerate 30 -i frame-%04d.png -c:v libx264 -crf 16 -pix_fmt yuv420p -movflags +faststart day.mp4
```

The table below uses the earlier reflection weights and the live path reference. It measures the intervals between presentations in ThreeRT's hidden Metal window at 1280×720 on Apple M5. The clock advanced at 1/30 s per frame. The sunset camera stayed on the Royal Mile starting at 17:15. The midnight camera moved forward 5 cm per frame. Each run discarded 48 startup frames and the final frame. Each preset ran twice in opposite orders, with 48 samples per run at sunset and 36 per run at midnight. Visible windows, other GPUs and different camera poses can give different timings.

| Launch from EdinburghRT | Sunset mean | Midnight mean | Still MAE | Still SSIM |
| --- | ---: | ---: | ---: | ---: |
| `npm start` | 65.1 ms | 67.7 ms | 3.59 | 0.9053 |
| `npm start -- --ray-sampling adaptive` | 58.0 ms | 58.8 ms | 3.63 | 0.9019 |
| `npm start -- --quality performance` | 36.4 ms | 37.5 ms | 3.79 | 0.8911 |
| `npm start -- --quality performance --reflection-samples 1` | 31.8 ms | 32.6 ms | 3.88 | 0.8848 |
| `npm start -- --quality performance --render-scale 0.75` | 27.2 ms | 28.0 ms | 4.54 | 0.8507 |
| `npm start -- --quality performance --render-scale 0.75 --reflection-samples 1` | 24.5 ms | 25.2 ms | 4.64 | 0.8440 |
| `npm start -- --quality quality --diffuse-bounces 3` | 457.8 ms | 462.9 ms | 3.43 | 0.9151 |
| `npm start -- --quality ultra --diffuse-bounces 3` | 830.0 ms | 834.8 ms | 3.42 | 0.9161 |

Still scores here use the same nine 512×288 views in a single process with camera and lighting cuts every 14 frames. The capture is on frame 13 of each view. The sampling phase carries across cuts, so these scores differ slightly from the fresh processes above. The first six configurations use two diffuse segments and a ray grid at half the internal width and height. Performance uses one diffuse and two glossy samples per cell. Balanced uses three and four. Adaptive adjusts the number of rays up to the balanced limits.

For stills, the last two commands trace three diffuse segments on a full-resolution ray grid. Quality uses six diffuse and eight glossy samples per cell. Ultra uses twelve of each. In this test, Ultra improved SSIM by only 0.0011 over Quality and took about 1.8 times as long.

The two `--render-scale 0.75` commands use a 960×540 scene pass, a 480×270 ray grid and Three.js temporal upsampling to 1280×720 for the timing runs. For the 512×288 scores, the internal pass is 384×216. A smaller pass loses fine detail. The default keeps full resolution. Choosing a desktop reconstruction provider leaves scaling to the host, which can fall back to full size for pipelines with multiple render targets.

`npm run test:native -- --scaled` checks a 720×405 scene pass and a 960×540 output, including the same camera cuts, clock changes and navigation as the full-resolution test. Across nine transitions in a separate TAAU replay, one of 3,981,312 RGB values differed by one level from the control with previous color disabled.
