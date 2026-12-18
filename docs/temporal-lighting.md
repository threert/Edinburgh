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

Mean RGB error fell **12.6%** across the nine fixed views and **12.0%** on frame 13 after switching the city lights. All eight first frames were byte-identical to the earlier resolve.

| Sequence | Resolve | RGB MAE ↓ | RMSE ↓ | SSIM ↑ |
| --- | --- | ---: | ---: | ---: |
| Nine fixed views, frame 13 | Earlier | 3.27 | 6.56 | 0.9044 |
| Nine fixed views, frame 13 | New | 2.86 | 5.65 | 0.9263 |
| Eight light switches, frame 1 | Both | 3.73 | 7.78 | 0.8750 |
| Eight light switches, frame 13 | Earlier | 2.78 | 5.89 | 0.9185 |
| Eight light switches, frame 13 | New | 2.45 | 5.20 | 0.9350 |

All nine views improved on both MAE and SSIM. MAE fell on all eight light switches. With the entrance lights off, a few bright pixels on the door persist longer. SSIM there went from 0.9655 to 0.9648 and RMSE went from 2.00 to 2.29. This is the one switch where those two measures got worse.

| View | Time | Earlier MAE | New MAE | Earlier SSIM | New SSIM |
| --- | --- | ---: | ---: | ---: | ---: |
| royal-mile | 12:00 | 3.25 | 2.80 | 0.9202 | 0.9374 |
| royal-mile | 17:30 | 3.32 | 2.83 | 0.9241 | 0.9427 |
| royal-mile | 00:00 | 3.29 | 2.88 | 0.9229 | 0.9418 |
| arcade | 00:00 | 2.41 | 2.24 | 0.9391 | 0.9461 |
| entrance | 00:00 | 3.18 | 2.78 | 0.9233 | 0.9394 |
| entrance | 12:00 | 2.68 | 2.35 | 0.9131 | 0.9346 |
| arcade | 12:00 | 1.67 | 1.48 | 0.9523 | 0.9654 |
| rain | 12:00 | 4.91 | 4.27 | 0.8110 | 0.8547 |
| rain | 00:00 | 4.69 | 4.06 | 0.8340 | 0.8746 |

Apple M5, Metal, 512×288 output, 256×144 ray grid, two diffuse segments and eleven shadow lights. Both runs use the same offline reference PNGs with matching cameras, light states, exposure, HDR sky and AgX output. Each path image starts fresh at 2,048 samples per pixel and eight bounces without denoising. The [reference setup](lighting.md) omits the display effects. RGB errors use a 0–255 scale.

## Day and night on screen

The 128-frame display test ran on the same SDK for both viewer revisions. Each switch reset the lighting history, with no geometry rebuilds afterwards. Both repeats gave the same scores.

| Mean absolute change between settled frames ↓ | Day | Night |
| --- | ---: | ---: |
| Earlier resolve | 0.325 | 0.290 |
| New resolve | 0.269 | 0.210 |

These values measure visible shimmer at a fixed camera in the graded viewer, including clouds and bloom. They are separate from the offline comparisons. A filter can lower frame changes by blurring the image, so the comparison also checks detail against the path tracer.

## Reproduce

Use the [native build instructions](../README.md#native-hybrid-ray-tracing). To reproduce this exact SDK integration, merge these two additional ThreeRT revisions after the four listed there, before running `npm ci` in ThreeRT.

```sh
git -C ../ThreeRT fetch origin pull/436/head pull/437/head
git -C ../ThreeRT merge --no-edit d3e2a1227d7c92059048ac6707dd62fb50534503
git -C ../ThreeRT merge --no-edit 3fafd074c893b7ba1956e24ebf89f29b27b68d21
```

The preset still uses one reflection segment. The extra reflection path in [#436](https://github.com/meshy-dev/ThreeRT/pull/436) only runs with multiple reflection segments. [#437](https://github.com/meshy-dev/ThreeRT/pull/437) covers Metal acceleration structures when objects move.

Follow the [path renderer setup](lighting.md#reproduce) and run the commands below from EdinburghRT. Save `out/offline` before running the other revision. For the earlier resolve, use [the street lighting revision](https://github.com/threert/EdinburghRT/commit/6510078) and its documented SDK.

```sh
npm run build
npm run test:stability
npm run compare:lighting -- --offline
npm run compare:lighting -- --offline --lights
```

The stability test uses the regular display path with clouds, fog, bloom and grading. It presses **N** three times during a 128-frame hold on the Royal Mile. Each switch must reset history, leave the geometry intact and make the first frame closer to its new settled image than to the previous one. The console also reports the mean absolute change between consecutive displayed frames from 13 to 31 in each hold.
