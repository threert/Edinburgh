# Temporal lighting

When the camera stops, a single jittered draw can miss a highlight between paving stones or the outline of a window. Clipping the accumulated color to that draw's neighborhood can erase real detail every few frames.

The full-resolution [temporal resolve](../viewer/motion.ts) now gives the initial spatial estimate the weight of two samples. It reaches a minimum current weight of 1/20 as new samples arrive. At rest it keeps 85% of the difference between the reprojected color and its clipped value. This falls to zero at 0.4 pixels of movement per frame. A camera or lighting cut still uses only the new frame. The explicit reduced-resolution TAAU path is unchanged.

## Details at rest

In the rain view, look at the flag and the reflections on the paving. At dusk, look at the stonework around the windows. The images below are lossless WebP encodings of the native RGB captures. Open one to see it at 512×288.

| Earlier resolve | New resolve | Offline path tracing |
| --- | --- | --- |
| ![Wet street before](temporal/rain-before.webp) | ![Wet street after](temporal/rain-after.webp) | ![Wet street reference](temporal/rain-path.webp) |
| ![Royal Mile at dusk before](temporal/dusk-before.webp) | ![Royal Mile at dusk after](temporal/dusk-after.webp) | ![Royal Mile at dusk reference](temporal/dusk-path.webp) |

## Comparison with path tracing

The temporal change alone reduced RGB MAE by 12.6% across nine fixed views and 12.0% on frame 13 after eight light switches. The first frame of each switch stayed byte-identical. With [ThreeRT #440](https://github.com/meshy-dev/ThreeRT/pull/440) as well, both reductions reached **13.7%**. The combined changes improved both MAE and SSIM in all 17 settled comparisons.

| Sequence | Revision | RGB MAE ↓ | RMSE ↓ | SSIM ↑ |
| --- | --- | ---: | ---: | ---: |
| Nine fixed views, frame 13 | Street lights (#7) | 3.266 | 6.559 | 0.9044 |
| Nine fixed views, frame 13 | Temporal resolve | 2.856 | 5.651 | 0.9263 |
| Nine fixed views, frame 13 | Temporal resolve + #440 | 2.820 | 5.577 | 0.9289 |
| Eight light switches, frame 1 | Both resolves without #440 | 3.727 | 7.777 | 0.8750 |
| Eight light switches, frame 1 | Temporal resolve + #440 | 3.672 | 7.561 | 0.8805 |
| Eight light switches, frame 13 | Street lights (#7) | 2.780 | 5.894 | 0.9185 |
| Eight light switches, frame 13 | Temporal resolve | 2.446 | 5.203 | 0.9350 |
| Eight light switches, frame 13 | Temporal resolve + #440 | 2.400 | 5.037 | 0.9388 |

## Cathedral entrance at midnight

Switch the lamps off and look closely at the door. Keeping history longer also kept the blue pinpoints from missing shadows. This raised RMSE at the entrance from 2.00 to 2.29. With #440 the half-resolution filter uses the nearest valid shadow sample within the world-space distance spanned by four pixels when its usual weights all vanish. This brought RMSE down to 1.55. The number of pixels with any channel more than 30 levels from the path trace fell from **161 to 1** across the full image.

| Temporal resolve | With #440 | Offline path tracing |
| --- | --- | --- |
| ![Unlit entrance with bright specks](temporal/door-before.webp) | ![Unlit entrance after recovering the shadows](temporal/door-after.webp) | ![Unlit entrance reference](temporal/door-path.webp) |

The extra fallback can share a shadow between two nearby surfaces. By itself it slightly increased the noon Royal Mile MAE from 2.795 to 2.799. SSIM on the unlit wet street at midnight went from 0.90340 to 0.90326.

## Fixed views

| View | Time | #7 MAE | Combined MAE | #7 SSIM | Combined SSIM |
| --- | --- | ---: | ---: | ---: | ---: |
| royal-mile | 12:00 | 3.248 | 2.799 | 0.9202 | 0.9371 |
| royal-mile | 17:30 | 3.322 | 2.768 | 0.9241 | 0.9450 |
| royal-mile | 00:00 | 3.289 | 2.847 | 0.9229 | 0.9429 |
| arcade | 00:00 | 2.406 | 2.220 | 0.9391 | 0.9480 |
| entrance | 00:00 | 3.176 | 2.691 | 0.9233 | 0.9494 |
| entrance | 12:00 | 2.676 | 2.266 | 0.9131 | 0.9419 |
| arcade | 12:00 | 1.672 | 1.477 | 0.9523 | 0.9657 |
| rain | 12:00 | 4.913 | 4.267 | 0.8110 | 0.8549 |
| rain | 00:00 | 4.694 | 4.045 | 0.8340 | 0.8749 |

Apple M5, Metal, 512×288 output, 256×144 ray grid, two diffuse segments and eleven shadow lights. All runs use the same offline reference PNGs with matching cameras, light states, exposure, HDR sky and AgX output. Each path image starts fresh at 2,048 samples per pixel and eight bounces without denoising. The [reference setup](lighting.md) omits the display effects. RGB errors use a 0–255 scale.

## Day and night on screen

The 128-frame display test ran on the same SDK for both viewer revisions. Each switch reset the lighting history, with no geometry rebuilds afterwards. Both repeats gave the same scores.

| Mean absolute change between settled frames ↓ | Day | Night |
| --- | ---: | ---: |
| Earlier resolve | 0.325 | 0.290 |
| New resolve | 0.269 | 0.210 |

These values measure visible shimmer at a fixed camera in the graded viewer, including clouds and bloom. They are separate from the offline comparisons. A filter can lower frame changes by blurring the image, so the comparison also checks detail against the path tracer.

## Reproduce

Use the [native build instructions](../README.md#native-hybrid-ray-tracing) for the combined result. To isolate the temporal change, replace `pull/440/head` with `pull/434/head` and check out `46dd206c0bc35e3172a467c6ede076399f4a9251` before the same five merges. The first two rows in the image gallery above use this configuration for the middle column.

The preset still uses one reflection segment. The extra reflection path in [#436](https://github.com/meshy-dev/ThreeRT/pull/436) only runs with multiple reflection segments. [#437](https://github.com/meshy-dev/ThreeRT/pull/437) covers Metal acceleration structures when objects move.

Follow the [path renderer setup](lighting.md#reproduce) and run the commands below from EdinburghRT. Save `out/offline` before running the other revision. For the earlier resolve, use [the street lighting revision and its SDK](https://github.com/threert/EdinburghRT/blob/0f8a6ed/README.md#native-hybrid-ray-tracing). Run the stability test on the temporal branch.

```sh
npm run build
npm run test:stability
npm run compare:lighting -- --offline
npm run compare:lighting -- --offline --lights
```

The stability test uses the regular display path with clouds, fog, bloom and grading. It presses **N** three times during a 128-frame hold on the Royal Mile. Each switch must reset history, leave the geometry intact and make the first frame closer to its new settled image than to the previous one. The console also reports the mean absolute change between consecutive displayed frames from 13 to 31 in each hold.
