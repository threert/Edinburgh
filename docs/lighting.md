# Hybrid lighting against the path tracer

Tracing sky visibility for diffuse and glossy light reduced mean absolute RGB error by **59%**, from **9.17 to 3.75** levels per channel. Mean SSIM rose from **0.7413 to 0.9021**. Both metrics improved in all nine views. The noon arcade shows the biggest improvement. Wet paving remains the hardest case. At midnight, reflected lamps spread across a wider, brighter patch of stone than in the reference.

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
| royal-mile | 12:00 | 9.00 | 3.77 | 6.58 | 0.9132 |
| royal-mile | 17:30 | 7.89 | 4.06 | 7.58 | 0.9178 |
| royal-mile | 00:00 | 5.53 | 3.78 | 7.52 | 0.9161 |
| arcade | 00:00 | 5.81 | 3.06 | 6.35 | 0.9309 |
| entrance | 00:00 | 4.95 | 2.94 | 6.90 | 0.9430 |
| entrance | 12:00 | 12.68 | 2.89 | 4.80 | 0.9116 |
| arcade | 12:00 | 12.37 | 1.97 | 4.26 | 0.9466 |
| rain | 12:00 | 15.76 | 5.52 | 8.92 | 0.8220 |
| rain | 00:00 | 8.55 | 5.74 | 11.23 | 0.8182 |
| **Mean** | | **9.17** | **3.75** | **7.13** | **0.9021** |

At 960×540, five additional comparisons used 21 hybrid frames and 32 reference frames at 8 samples each. Mean error fell from 4.88 on the previous traced build to 3.93 with glossy sky sampling. SSIM rose from 0.8524 to 0.8944. The midnight road was the exception for absolute error, rising from 5.15 to 5.19. Its SSIM improved from 0.8109 to 0.8450. These checks use a single hybrid process with camera cuts and are separate from the table above.

## Tested SDK

The [README build commands](../README.md#native-hybrid-ray-tracing) combine these three changes in a fresh, detached SDK checkout.

- [#424](https://github.com/meshy-dev/ThreeRT/pull/424) at [30ac75e](https://github.com/meshy-dev/ThreeRT/commit/30ac75e9e8d602c3a8961c93bc573e350f48ac59) implements traced sky visibility, diffuse transport, glossy reflections and lighting cut detection.
- [#427](https://github.com/meshy-dev/ThreeRT/pull/427) at [2dc8fa8](https://github.com/meshy-dev/ThreeRT/commit/2dc8fa8edcc932a4cb1ed83a41fa4ff57715b74a) loads the clock styles and updates the controls in the packaged viewer.
- [#428](https://github.com/meshy-dev/ThreeRT/pull/428) at [9d89e20](https://github.com/meshy-dev/ThreeRT/commit/9d89e20afc1ffe50980a11de59c084c785667665) speeds up mesh preparation.

The static city uses precomputed bounding spheres. With those bounds already cached, three runs of the same executable at 512×288 gave a median first-frame CPU time of 16.08 s with JS triangle packing and 0.87 s with native packing. All 27 comparison PNGs matched byte for byte. This measures the first frame after loading assets. It excludes steady-state frame rate.

## Reproduce

First follow the [native build steps](../README.md#native-hybrid-ray-tracing). Use the hybrid revision linked there. For the path renderer, use a separate checkout of [ThreeRT #422](https://github.com/meshy-dev/ThreeRT/pull/422), which fixes a MetalFX build issue on macOS. From the EdinburghRT directory, run the following in a POSIX shell.

```sh
git -C ../ThreeRT fetch origin pull/422/head
git -C ../ThreeRT worktree add --detach ../ThreeRT-path 1bf68deda8b5e795ef30be6256f46ee6d0a192c2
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
