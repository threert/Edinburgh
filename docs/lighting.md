# Hybrid lighting against the path tracer

Tracing sky visibility for diffuse and glossy light reduced mean absolute RGB error by **58%**, from **9.22 to 3.86** levels per channel. Mean SSIM rose from **0.7426 to 0.8976**. Both metrics improved in all nine views. The noon arcade shows the biggest improvement. Wet paving remains the hardest case. At midnight, reflected lamps spread across a wider, brighter patch of stone than in the reference.

| Additive sky | Traced sky, two segments | Five-bounce path tracer |
|:---:|:---:|:---:|
| ![Doorway at noon with additive sky](lighting/entrance-12h-additive.webp) | ![Doorway at noon with traced sky](lighting/entrance-12h-traced.webp) | ![Doorway at noon, reference](lighting/entrance-12h-path.webp) |
| ![Royal Mile at midnight with additive sky](lighting/royal-mile-0h-additive.webp) | ![Royal Mile at midnight with traced sky](lighting/royal-mile-0h-traced.webp) | ![Royal Mile at midnight, reference](lighting/royal-mile-0h-path.webp) |
| ![Paving at noon with additive sky](lighting/rain-12h-additive.webp) | ![Paving at noon with traced sky](lighting/rain-12h-traced.webp) | ![Paving at noon, reference](lighting/rain-12h-path.webp) |

## Capture conditions

Each renderer draws the same 3,950,000 triangles with the same [materials](../viewer/scene.ts), [clock](../viewer/lighting.ts), [camera](../tools/views.ts), exposure and AgX output. Both use the same HDR environment as the background. The comparison disables fog, the procedural cloud tint, bloom, fabric color correction and vignette so they do not affect the score. The [gallery](../README.md#from-dawn-to-midnight) shows the complete viewer.

- Apple M5, Metal, 512×288 output. Hybrid uses the balanced preset, a 256×144 ray grid, Sobol sampling, temporal denoising and Three.js temporal anti-aliasing (TRAA). Both hybrid modes start a fresh process and accumulate 13 frames per camera.
- The additive preset uses a prefiltered environment, one-hit indirect lighting and eight ambient occlusion samples. Enabling `--diffuse-bounces 2` traces two diffuse segments plus sky visibility for glossy reflections, including the green channel of roughness maps. Both paths already account for occlusion, so the preset skips the extra ambient occlusion rays. The table measures the combined change.
- The reference runs ThreeRT's path renderer at full resolution, five bounces, 16 frames, eight samples per frame and its built-in denoiser. This finite reference retains sampling and filtering error. Both hybrid images are scored against the same path image.
- The [measurement](../tools/image-error.ts) compares all display-encoded RGB channels on a 0–255 scale, including the background and silhouette edges. SSIM uses non-overlapping 8×8 blocks of Rec. 709 luma. Each row has equal weight in the mean. Lower MAE and RMSE are better. Higher SSIM is better.

| Camera | Time | Additive MAE | Traced MAE | Traced RMSE | Traced SSIM |
| --- | ---: | ---: | ---: | ---: | ---: |
| royal-mile | 12:00 | 9.00 | 3.77 | 6.58 | 0.9131 |
| royal-mile | 17:30 | 7.88 | 4.09 | 7.64 | 0.9162 |
| royal-mile | 00:00 | 5.66 | 4.07 | 8.63 | 0.9053 |
| arcade | 00:00 | 5.73 | 3.17 | 6.58 | 0.9249 |
| entrance | 00:00 | 4.82 | 3.00 | 6.93 | 0.9422 |
| entrance | 12:00 | 12.68 | 2.89 | 4.80 | 0.9115 |
| arcade | 12:00 | 12.37 | 1.97 | 4.26 | 0.9466 |
| rain | 12:00 | 15.76 | 5.52 | 8.92 | 0.8220 |
| rain | 00:00 | 9.11 | 6.28 | 12.29 | 0.7967 |
| **Mean** | | **9.22** | **3.86** | **7.40** | **0.8976** |

At 960×540, five additional comparisons used 21 hybrid frames and 32 reference frames at eight samples each. Mean error fell from 5.20 on the previous traced build to 4.05 with glossy sky sampling. SSIM rose from 0.8431 to 0.8891. The five shots cover the crown at 06:30, the Royal Mile at midnight and the paving at noon, 17:30 and midnight. These checks use a single hybrid process with camera cuts and are separate from the table above.

The path renderer uses [#429](https://github.com/meshy-dev/ThreeRT/pull/429) to read linear window emission maps without applying a second sRGB conversion. This changed the earlier mean errors of 9.17 and 3.75. All 18 hybrid images stayed identical. Regular transparent surfaces can still differ between renderers, especially around lit glass.

## Tested SDK

The [README build commands](../README.md#native-hybrid-ray-tracing) combine these three changes in a fresh, detached SDK checkout.

- [#424](https://github.com/meshy-dev/ThreeRT/pull/424) at [30ac75e](https://github.com/meshy-dev/ThreeRT/commit/30ac75e9e8d602c3a8961c93bc573e350f48ac59) implements traced sky visibility, diffuse transport, glossy reflections and lighting cut detection.
- [#427](https://github.com/meshy-dev/ThreeRT/pull/427) at [2dc8fa8](https://github.com/meshy-dev/ThreeRT/commit/2dc8fa8edcc932a4cb1ed83a41fa4ff57715b74a) loads the clock styles and updates the controls in the packaged viewer.
- [#428](https://github.com/meshy-dev/ThreeRT/pull/428) at [9d89e20](https://github.com/meshy-dev/ThreeRT/commit/9d89e20afc1ffe50980a11de59c084c785667665) speeds up mesh preparation.

The static city uses precomputed bounding spheres. With those bounds already cached, three runs of the same executable at 512×288 gave a median first-frame CPU time of 16.08 s with JS triangle packing and 0.87 s with native packing. All 27 comparison PNGs matched byte for byte. This measures the first frame after loading assets. It excludes steady-state frame rate.

## Reproduce

First follow the [native build steps](../README.md#native-hybrid-ray-tracing). Use the hybrid revision linked there. For the path renderer, combine [ThreeRT #429](https://github.com/meshy-dev/ThreeRT/pull/429) with the [macOS MetalFX build fix](https://github.com/meshy-dev/ThreeRT/pull/422) in a second checkout. From the EdinburghRT directory, run the following in a POSIX shell.

```sh
git -C ../ThreeRT fetch origin pull/422/head pull/429/head
git -C ../ThreeRT worktree add --detach ../ThreeRT-path 4600ccf435973071e0a114660d217169413a92d8
git -C ../ThreeRT-path merge --no-edit 1bf68deda8b5e795ef30be6256f46ee6d0a192c2
npm --prefix ../ThreeRT-path ci
npm --prefix ../ThreeRT-path run build -- --renderer path
export THREERT_PATH_DIR=../ThreeRT-path
npm run compare:lighting
```

Use `THREERT_DIR` for a hybrid SDK outside `../ThreeRT`. If both renderers are built in one checkout, leave `THREERT_PATH_DIR` unset. On PowerShell, set `$env:THREERT_PATH_DIR = "../ThreeRT-path"` in place of the export.

Open `out/lighting.html` to drag the divider between Hybrid and the path tracer. The report embeds the original PNGs and works offline. The run also writes the images, logs and `out/lighting.json`. To render just one pair, use `npm run compare:lighting -- royal-mile 17.5` or `npm run compare:lighting -- crown 6.5`. Save any results you want to keep before repeating a run. To reproduce all three columns and switch between the two hybrid methods in the report, run the commands below. Paired mode launches the same additive build twice per view and enables the traced sky on the second launch. Both captures use the same path reference. The last command restores the default viewer.

```sh
npm run build -- --additive
npm run compare:lighting -- --paired
npm run build
```

TRAA uses the two spare channels of the fabric mask for motion vectors. An abrupt time or camera change discards the previous color for one frame. In a separate nine-cut replay, every transition frame matched a control with color history disabled. A 3,622-frame fixed-step run, including warm-up and pause, completed a full day without clearing the lighting history after startup. The static scores do not measure motion trails or frame time. `npm run test:native` exercises walking, day/night cuts and playback separately.

## Continuous daylight comparison

Run `npm run compare:lighting -- --cycle` with the default traced build. One hybrid process plays the full day on the Royal Mile. At each observation the camera stays fixed and the clock keeps running. The path renderer then traces the same 12 instants individually. Open `out/playback/lighting.html` to compare them, or append a camera name such as `rain` to the command to repeat the experiment there.

The Royal Mile averaged **3.53 MAE** and **0.9126 SSIM**. This test includes the response to changing light. It samples individual frames and cannot measure all flicker or motion trails.

| Time | MAE | SSIM | Time | MAE | SSIM |
| --- | ---: | ---: | --- | ---: | ---: |
| 05:30 | 3.45 | 0.9046 | 17:30 | 4.35 | 0.9179 |
| 06:00 | 3.10 | 0.9165 | 18:00 | 3.33 | 0.9170 |
| 06:30 | 2.85 | 0.9236 | 18:30 | 3.42 | 0.9101 |
| 08:00 | 3.10 | 0.9173 | 20:00 | 3.73 | 0.9014 |
| 12:00 | 3.58 | 0.9179 | 00:00 | 4.01 | 0.9060 |
| 16:00 | 3.89 | 0.9159 | 05:00 | 3.62 | 0.9031 |

## Playback and frame time

Run `npm run test:cycle` with the default traced build. The replay presses P at 05:00, advances the two-minute day in 3,600 equal steps and presses P again. It checks the clock, hardware ray tracing, lighting and TRAA history and the static geometry after every frame. The default 256×144 run keeps the test small.

Use `npm run test:cycle -- --capture` for a 1280×720 sequence. It saves one frame every five steps in a new directory under `out/`. Run the following command inside that directory to create a 24-second time-lapse with FFmpeg.

```sh
ffmpeg -framerate 30 -i frame-%04d.png -c:v libx264 -crf 16 -pix_fmt yuv420p -movflags +faststart day.mp4
```

The table below measures the intervals between presentations in ThreeRT's hidden Metal window at 1280×720 on Apple M5. The clock advanced at 1/30 s per frame. The sunset camera stayed on the Royal Mile starting at 17:15. The midnight camera moved forward 5 cm per frame. Each run discarded 24 startup frames and the final frame. The two runs used opposite preset orders, with 72 samples each at sunset and 60 each at midnight. Visible windows, other GPUs and different camera poses can give different timings.

| Launch from EdinburghRT | Sunset mean | Midnight mean | Still MAE | Still SSIM |
| --- | ---: | ---: | ---: | ---: |
| `npm start` | 64.7 ms | 66.5 ms | 3.92 | 0.8953 |
| `npm start -- --ray-sampling adaptive` | 55.9 ms | 56.2 ms | 3.98 | 0.8916 |
| `npm start -- --quality performance` | 36.3 ms | 37.0 ms | 4.11 | 0.8812 |
| `npm start -- --quality performance --reflection-samples 1` | 31.9 ms | 32.2 ms | 4.28 | 0.8716 |
| `npm start -- --quality performance --render-scale 0.75` | 27.1 ms | 27.6 ms | 4.63 | 0.8488 |
| `npm start -- --quality performance --render-scale 0.75 --reflection-samples 1` | 24.6 ms | 25.0 ms | 4.77 | 0.8396 |

Still scores here use the same nine 512×288 views in a single process with camera and lighting cuts every 14 frames. The capture is on frame 13 of each view. The sampling phase carries across cuts, so these scores differ slightly from the fresh processes above. Every configuration retains both diffuse segments. The ray grid has half the internal width and height. Performance uses one diffuse and two glossy samples per cell. Balanced uses three and four. Adaptive adjusts the number of rays up to the balanced limits.

The last two rows use a 960×540 scene pass, a 480×270 ray grid and Three.js temporal upsampling to 1280×720 for the timing runs. For the 512×288 scores, the internal pass is 384×216. A smaller pass loses fine detail. The default keeps full resolution. Choosing a desktop reconstruction provider leaves scaling to the host, which can fall back to full size for pipelines with multiple render targets.

`npm run test:native -- --scaled` checks a 720×405 scene pass and a 960×540 output, including the same camera cuts, clock changes and navigation as the full-resolution test. All nine camera and time transitions in a separate TAAU replay matched the control with the previous colour rejected.
