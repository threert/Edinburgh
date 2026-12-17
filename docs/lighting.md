# Hybrid lighting against the path tracer

Two diffuse segments cut the mean absolute error from **9.17 to 4.30** levels per RGB channel on the same street, with the same materials and camera settings. Mean SSIM rose from 0.7413 to 0.8770. The doorway and arcade benefit most. The wet paving still shows brighter seams and weaker lamp reflections than the path-traced reference.

| Additive sky | Traced sky, two segments | Five-bounce path tracer |
|:---:|:---:|:---:|
| ![Doorway at noon with additive sky](lighting/entrance-12h-additive.webp) | ![Doorway at noon with traced sky](lighting/entrance-12h-traced.webp) | ![Doorway at noon, reference](lighting/entrance-12h-path.webp) |
| ![Royal Mile at midnight with additive sky](lighting/royal-mile-0h-additive.webp) | ![Royal Mile at midnight with traced sky](lighting/royal-mile-0h-traced.webp) | ![Royal Mile at midnight, reference](lighting/royal-mile-0h-path.webp) |
| ![Paving at noon with additive sky](lighting/rain-12h-additive.webp) | ![Paving at noon with traced sky](lighting/rain-12h-traced.webp) | ![Paving at noon, reference](lighting/rain-12h-path.webp) |

## Capture conditions

Each renderer draws the same 3,950,000 triangles with the same [materials](../viewer/scene.ts), [clock](../viewer/lighting.ts), [camera](../tools/views.ts), exposure and AgX output. Both use the same HDR environment as the background. The comparison disables fog, the procedural cloud tint, bloom, fabric color correction and vignette so they do not affect the score. The [gallery](../README.md#from-dawn-to-midnight) shows the complete viewer.

- Apple M5, Metal, 512×288 output. Hybrid uses the balanced preset, a 256×144 ray grid, Sobol sampling, temporal denoising and Three.js temporal anti-aliasing (TRAA). Both hybrid modes start a fresh process and accumulate 13 frames per camera.
- The reference runs ThreeRT's path renderer at full resolution, five bounces, 16 frames, eight samples per frame and its built-in denoiser. This finite reference retains sampling and filtering error. Both hybrid images are scored against the same path image. Repeating the reference run produced a mean RGB difference of 0.0044 levels.
- The [measurement](../tools/image-error.ts) compares all display-encoded RGB channels on a 0–255 scale, including the background and silhouette edges. SSIM uses non-overlapping 8×8 blocks of Rec. 709 luma. Each row has equal weight in the mean. Lower MAE and RMSE are better. Higher SSIM is better.

| Camera | Time | Additive MAE | Traced MAE | Traced RMSE | Traced SSIM |
| --- | ---: | ---: | ---: | ---: | ---: |
| royal-mile | 12:00 | 9.00 | 4.77 | 8.05 | 0.8876 |
| royal-mile | 17:30 | 7.89 | 4.71 | 8.45 | 0.8943 |
| royal-mile | 00:00 | 5.53 | 3.89 | 7.60 | 0.9043 |
| arcade | 00:00 | 5.81 | 3.24 | 6.62 | 0.9269 |
| entrance | 00:00 | 4.95 | 3.01 | 6.97 | 0.9386 |
| entrance | 12:00 | 12.69 | 3.12 | 5.10 | 0.8993 |
| arcade | 12:00 | 12.37 | 2.67 | 5.45 | 0.9112 |
| rain | 12:00 | 15.76 | 7.68 | 12.09 | 0.7461 |
| rain | 00:00 | 8.55 | 5.64 | 10.79 | 0.7847 |
| **Mean** | | **9.17** | **4.30** | **7.90** | **0.8770** |

## Tested SDK

The table uses ThreeRT [#424](https://github.com/meshy-dev/ThreeRT/pull/424) with two independent patches, [#427](https://github.com/meshy-dev/ThreeRT/pull/427) for packaged controls and [#428](https://github.com/meshy-dev/ThreeRT/pull/428) for native mesh preparation. For this combination, run the following in a fresh SDK checkout at the revision in the README before building.

```sh
git -C ../ThreeRT fetch origin pull/427/head pull/428/head
git -C ../ThreeRT merge --no-edit 2dc8fa8edcc932a4cb1ed83a41fa4ff57715b74a
git -C ../ThreeRT merge --no-edit 9d89e20afc1ffe50980a11de59c084c785667665
```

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

TRAA uses the two spare channels of the fabric mask for motion vectors. An abrupt time or camera change discards the previous color for one frame. In a separate nine-cut replay, every transition frame matched a control with color history disabled. A static comparison does not measure motion trails or frame time. `npm run test:native` exercises walking, day/night cuts and playback separately.
