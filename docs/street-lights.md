# Street lights

For the current full-resolution temporal filter, see [Temporal lighting](temporal-lighting.md). The measurements below use the [previous viewer and its SDK](https://github.com/threert/EdinburghRT/blob/0f8a6ed/README.md#native-hybrid-ray-tracing), before the temporal changes and the fix for missing shadows on narrow surfaces.

Press **7** to visit the arcade or **5** for the doorway, then press **N** for midnight. **L** switches the city lights with the clock and camera held still. **Shift+L** returns to the automatic schedule. Try **P** to watch the lights fade during sunrise and sunset.

## Shadow budget

The key light and two floodlights are the first three shadow casters in scene order. They keep their temporal visibility channels. Each of the eight point lights casts a spatially filtered shadow on a supported native device. Its source sits at the centre of the corresponding luminous triangles. A lamp's luminous shell does not block its own rays. Metal frames, railings, arcades and walls still occlude the light.

The [native build](../README.md#native-hybrid-ray-tracing) includes [ThreeRT #434](https://github.com/meshy-dev/ThreeRT/pull/434) at [46dd206](https://github.com/meshy-dev/ThreeRT/commit/46dd206c0bc35e3172a467c6ede076399f4a9251) and the depth change in [#432](https://github.com/meshy-dev/ThreeRT/pull/432) at [0b97e24](https://github.com/meshy-dev/ThreeRT/commit/0b97e24966e1526314c6ffd20c740d30ad0e20cc). It requests eleven shadow lights. At each frame the viewer checks the renderer's active limit. Below eleven, the eight lanterns return to their original positions as fill lights. This avoids allocating eight cube maps when switching to raster or shadow maps. The browser, older SDKs and devices without hardware ray queries use the same fallback. Scene objects persist through a switch.

Run `npm start -- --shadow-lights 3` to try the previous budget. This option affects the native launch only. For reproducible comparisons, build the preset you want to measure.

## Matched reference

Follow the [offline reference setup](lighting.md#reproduce). The capture reads the active shadow count from the native pass and submits matching positions and caster flags to the path tracer. Paired captures check that both hybrid modes use the same shadow allocation. The report includes that count so a three-light run is easy to spot.

```sh
npm run build -- --additive
npm run compare:lighting -- --offline --paired
npm run build
npm run compare:lighting -- --offline --lights
npm run compare:lighting -- --offline --tour
npm run compare:lighting -- --offline --cycle
```

Use `--hd` for native 1280×720 output. Add `--adjacent` to a moving or clock replay to measure changes between consecutive frames. The [three-light tables](lighting.md) used a different light layout and their own references.

## What the extra shadows change

In the arcade, the barrier beneath the lantern now casts a shadow on the stone. At the doorway, the pillars and railings block the light. The distant Royal Mile view changes little. Reflected lights on the wet paving still look softer than the path reference.

| Lamps without shadows | Lamps with shadows | Offline path tracing |
| --- | --- | --- |
| ![Arcade at midnight, lamps without shadows](street-lights/arcade-unshadowed.webp) | ![Arcade at midnight, lamps with shadows](street-lights/arcade-hybrid.webp) | ![Arcade at midnight, path reference](street-lights/arcade-path.webp) |
| ![Doorway at midnight, lamps without shadows](street-lights/entrance-unshadowed.webp) | ![Doorway at midnight, lamps with shadows](street-lights/entrance-hybrid.webp) | ![Doorway at midnight, path reference](street-lights/entrance-path.webp) |
| ![Wet paving at midnight, lamps without shadows](street-lights/rain-unshadowed.webp) | ![Wet paving at midnight, lamps with shadows](street-lights/rain-hybrid.webp) | ![Wet paving at midnight, path reference](street-lights/rain-path.webp) |

These are lossless captures at 512×288 on Apple M5. Both Hybrid columns use the same lamp positions, light intensities, glass caster flags, camera, 256×144 ray grid and two diffuse segments. The left column sets only the eight lanterns' `light.castShadow` to `false` inside `setShadowLimit` in [lighting.ts](../viewer/lighting.ts) for a separate Hybrid build. Capture the reference with the unmodified viewer. Switching the runtime budget to three also moves the lamps and cannot isolate this effect.

Across four midnight views, MAE fell from **5.84 to 3.39** (41.9%) and SSIM rose from **0.8301 to 0.9048**. The reference uses 2,048 samples per pixel and up to eight bounces with no denoising. Compare frame 13 in both Hybrid runs. [Image metrics](lighting.md) cover the entire frame on a 0–255 RGB scale.

| View | MAE without | MAE with | SSIM without | SSIM with |
| --- | ---: | ---: | ---: | ---: |
| Doorway | 8.67 | 3.18 | 0.8334 | 0.9233 |
| Arcade | 6.35 | 2.41 | 0.7350 | 0.9391 |
| Wet paving | 5.01 | 4.69 | 0.8291 | 0.8340 |
| Royal Mile | 3.32 | 3.29 | 0.9228 | 0.9229 |
| Mean | 5.84 | 3.39 | 0.8301 | 0.9048 |

## Indirect light with eleven shadow lights

Across nine views at noon, dusk and midnight, MAE fell from **9.17 to 3.27** (64.4%) and SSIM rose from **0.7286 to 0.9044** when switching from additive sky to traced sky with two diffuse segments. All nine views improved on both measures. Both modes keep the same eleven shadow lights. The [comparison command](#matched-reference) saves original PNGs, metrics and an interactive split view.

## After a light switch

The eight light switches at 512×288 averaged **3.73 MAE and 0.8750 SSIM** on frame 1 and **2.78 MAE and 0.9185 SSIM** on frame 13. All eight had lower RGB error on frame 13.

Hold the camera and clock still. At each viewpoint switch the lights off, then on. Each switch starts a new lighting history. Use its matching offline image for both frames. The Royal Mile is at 17:30. The other three views are at midnight.

| View | Off, frame 1 | Off, frame 13 | On, frame 1 | On, frame 13 |
| --- | ---: | ---: | ---: | ---: |
| Royal Mile | 4.46 | 3.28 | 5.14 | 3.83 |
| Doorway | 1.36 | 0.95 | 4.63 | 3.19 |
| Arcade | 1.23 | 0.90 | 3.31 | 2.38 |
| Wet paving | 3.46 | 3.02 | 6.22 | 4.69 |

The table gives mean absolute RGB error on a 0–255 scale. The wet paving is still the hardest case with the lights on. The single-frame estimate and the accumulated reflection both spread bright highlights across the road.

## Matched runs

The table uses traced sky with two diffuse segments. The ray grid is half the image width and height. Fixed views and switches use frame 13. The moving camera and clock advance continuously, including between observations.

| Image | Sequence | Observations | MAE | RMSE | SSIM |
| --- | --- | ---: | ---: | ---: | ---: |
| 512×288 | Fixed views | 9 | 3.27 | 6.56 | 0.9044 |
| 512×288 | Light switches | 8 | 2.78 | 5.89 | 0.9185 |
| 512×288 | Walking tour | 15 | 3.26 | 7.02 | 0.9066 |
| 512×288 | Continuous day | 12 | 3.04 | 6.16 | 0.9191 |
| 1280×720 | Fixed views | 9 | 2.74 | 5.59 | 0.9184 |
| 1280×720 | Light switches | 8 | 2.29 | 4.91 | 0.9320 |

## Street lights at 720p

With eleven lights and a 640×360 ray grid, tracing the sky lowered RGB MAE by **68.4%** across nine views. Every view had lower error and higher SSIM. Both modes used the same scene, lighting and camera. The reference at each time used 2,048 samples per pixel, eight bounces and no denoising.

| View | Clock | Additive MAE | Traced MAE | Additive SSIM | Traced SSIM |
| --- | --- | ---: | ---: | ---: | ---: |
| Royal Mile | 12:00 | 8.92 | 2.77 | 0.7995 | 0.9197 |
| Royal Mile | 17:30 | 7.65 | 2.65 | 0.8050 | 0.9304 |
| Royal Mile | 00:00 | 5.19 | 2.77 | 0.8465 | 0.9328 |
| Arcade | 00:00 | 5.03 | 1.77 | 0.8022 | 0.9547 |
| Doorway | 00:00 | 5.11 | 2.71 | 0.8922 | 0.9415 |
| Doorway | 12:00 | 12.65 | 2.17 | 0.7101 | 0.9370 |
| Arcade | 12:00 | 11.87 | 1.35 | 0.5405 | 0.9647 |
| Wet paving | 12:00 | 14.08 | 4.49 | 0.5898 | 0.8307 |
| Wet paving | 00:00 | 7.70 | 4.00 | 0.6767 | 0.8542 |
| **Mean** | | **8.69** | **2.74** | **0.7403** | **0.9184** |

Use `npm run build -- --additive`, then `npm run compare:lighting -- --offline --paired --hd`. Open `out/offline/hd/lighting.html` and switch between the two Hybrid estimates. Run `npm run build` to restore the traced preset.

### Light switches at 720p

At 1280×720, all eight light switches were closer to their path reference after 13 frames. The first frame averaged **2.98 MAE and 0.9020 SSIM**. Frame 13 averaged **2.29 MAE and 0.9320 SSIM**. Automatic lights run for 13 frames before the first switch. Each off and on state then gets the same 13 frames. The camera and clock stay fixed during each test.

| View | Off, frame 1 | Off, frame 13 | On, frame 1 | On, frame 13 |
| --- | ---: | ---: | ---: | ---: |
| Royal Mile | 3.44 | 2.61 | 4.07 | 3.16 |
| Doorway | 1.02 | 0.79 | 3.81 | 2.70 |
| Arcade | 0.90 | 0.69 | 2.46 | 1.77 |
| Wet paving | 2.94 | 2.63 | 5.24 | 3.99 |

Run `npm run compare:lighting -- --offline --lights --hd` and open `out/offline/hd/lights/lighting.html` to inspect the first and settled frames.

## Consecutive frames

Each replay includes five short windows with seven consecutive frames. The change error compares signed RGB differences between successive frames in Hybrid and path tracing on a 0–255 scale. It averages 30 pairs, excluding transitions between windows. Each midpoint also occurs in the sparse captures above. In both renderers those five PNGs matched byte for byte across the two runs.

| Sequence | Frames | MAE | RMSE | SSIM | Change error |
| --- | ---: | ---: | ---: | ---: | ---: |
| Walking tour | 985 | 3.149 | 6.709 | 0.9111 | 2.2769 |

Add `--adjacent` to the 512×288 offline tour or cycle command to reproduce these windows. Open `out/offline/tour/adjacent/lighting.html` or `out/offline/playback/adjacent/lighting.html`.

## Live path reference

Omit `--offline` to compare against the denoised path renderer at 512×288. It accumulates 16 frames of eight samples each with up to five bounces. This gives a faster estimate with a different noise and filtering profile. All 49 Hybrid PNGs in the completed comparisons below, including first frames and the additive baseline where applicable, matched the offline runs byte for byte.

| Sequence | Observations | MAE | RMSE | SSIM |
| --- | ---: | ---: | ---: | ---: |
| Fixed views | 9 | 3.76 | 6.68 | 0.9029 |
| Light switches | 8 | 3.09 | 5.71 | 0.9171 |
| Walking tour | 15 | 3.33 | 6.36 | 0.9104 |
