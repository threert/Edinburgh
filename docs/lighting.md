# Hybrid lighting against the path tracer

Two diffuse segments cut the mean absolute error from **9.40 to 4.63** levels per RGB channel on the same street, with the same materials and camera settings. The doorway and arcade benefit most. The wet paving still shows brighter seams and weaker lamp reflections than the path-traced reference.

| Additive sky | Traced sky, two segments | Five-bounce path tracer |
|:---:|:---:|:---:|
| ![Doorway at noon with additive sky](lighting/entrance-12h-additive.webp) | ![Doorway at noon with traced sky](lighting/entrance-12h-traced.webp) | ![Doorway at noon, reference](lighting/entrance-12h-path.webp) |
| ![Royal Mile at midnight with additive sky](lighting/royal-mile-0h-additive.webp) | ![Royal Mile at midnight with traced sky](lighting/royal-mile-0h-traced.webp) | ![Royal Mile at midnight, reference](lighting/royal-mile-0h-path.webp) |
| ![Paving at noon with additive sky](lighting/rain-12h-additive.webp) | ![Paving at noon with traced sky](lighting/rain-12h-traced.webp) | ![Paving at noon, reference](lighting/rain-12h-path.webp) |

## Capture conditions

Each renderer draws the same 3,950,000 triangles with the same [materials](../viewer/scene.ts), [clock](../viewer/lighting.ts), [camera](../tools/views.ts), exposure and AgX output. Both use the same HDR environment as the background. The comparison disables fog, the procedural cloud tint, bloom, fabric color correction and vignette so they do not affect the score. The [gallery](../README.md#from-dawn-to-midnight) shows the complete viewer.

- Apple M5, Metal, 512×288 output. Hybrid uses the balanced preset, a 256×144 ray grid, MSAA, Sobol sampling, temporal filtering and 13 frames per camera.
- The reference runs ThreeRT's path renderer at full resolution, five bounces, 16 frames, eight samples per frame and its built-in denoiser. This finite reference retains sampling and filtering error.
- The [measurement](../tools/image-error.ts) compares all display-encoded RGB channels on a 0–255 scale, including the background and silhouette edges. SSIM uses non-overlapping 8×8 blocks of Rec. 709 luma. Each row has equal weight in the mean. Lower MAE and RMSE are better. Higher SSIM is better.

| Camera | Time | Additive MAE | Traced MAE | Traced RMSE | Traced SSIM |
| --- | ---: | ---: | ---: | ---: | ---: |
| royal-mile | 12:00 | 9.20 | 5.20 | 8.85 | 0.8437 |
| royal-mile | 17:30 | 8.10 | 5.13 | 9.47 | 0.8533 |
| royal-mile | 00:00 | 5.76 | 4.16 | 8.00 | 0.8831 |
| arcade | 00:00 | 6.02 | 3.41 | 7.11 | 0.9134 |
| entrance | 00:00 | 5.39 | 3.45 | 8.25 | 0.9240 |
| entrance | 12:00 | 13.13 | 3.72 | 6.60 | 0.8588 |
| arcade | 12:00 | 12.61 | 2.91 | 5.88 | 0.8920 |
| rain | 12:00 | 15.74 | 7.95 | 12.37 | 0.7020 |
| rain | 00:00 | 8.64 | 5.74 | 10.50 | 0.7651 |
| **Mean** | | **9.40** | **4.63** | **8.56** | **0.8484** |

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

The run writes PNG pairs, logs and `out/lighting.json`. To render just one pair, use `npm run compare:lighting -- royal-mile 17.5` or `npm run compare:lighting -- crown 6.5`. Save any results you want to keep before repeating a run. To reproduce the additive column, run `npm run build -- --additive`, repeat the comparison and use `npm run build` to restore the default viewer.

A static comparison does not measure motion trails or frame time. `npm run test:native` exercises walking, day/night cuts and playback separately.
