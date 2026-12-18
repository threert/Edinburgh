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

The temporal change alone reduced RGB MAE by 12.6% across nine fixed views and 12.0% on frame 13 after eight light switches. The first frame of each switch stayed byte-identical. The combined viewer and engine changes reduced MAE by **15.3%** on fixed views and **14.7%** on settled light switches, with higher SSIM in all 17 comparisons. The rows below separate the temporal change from the two engine patches.

| Sequence | Revision | RGB MAE ↓ | RMSE ↓ | SSIM ↑ |
| --- | --- | ---: | ---: | ---: |
| Nine fixed views, frame 13 | Street lights (#7) | 3.266 | 6.559 | 0.9044 |
| Nine fixed views, frame 13 | Temporal resolve | 2.856 | 5.651 | 0.9263 |
| Nine fixed views, frame 13 | Temporal resolve + #440 | 2.820 | 5.577 | 0.9289 |
| Nine fixed views, frame 13 | **Combined** | 2.766 | 5.541 | 0.9310 |
| Eight light switches, frame 1 | Both resolves without #440 | 3.727 | 7.777 | 0.8750 |
| Eight light switches, frame 1 | Temporal resolve + #440 | 3.672 | 7.561 | 0.8805 |
| Eight light switches, frame 1 | **Combined** | 3.656 | 7.551 | 0.8819 |
| Eight light switches, frame 13 | Street lights (#7) | 2.780 | 5.894 | 0.9185 |
| Eight light switches, frame 13 | Temporal resolve | 2.446 | 5.203 | 0.9350 |
| Eight light switches, frame 13 | Temporal resolve + #440 | 2.400 | 5.037 | 0.9388 |
| Eight light switches, frame 13 | **Combined** | 2.372 | 5.010 | 0.9402 |

## Cathedral entrance at midnight

Switch the lamps off and look closely at the door. This comparison isolates [ThreeRT #440](https://github.com/meshy-dev/ThreeRT/pull/440). Keeping history longer also kept the blue pinpoints from missing shadows. This raised RMSE at the entrance from 2.00 to 2.29. With #440 the half-resolution filter uses the nearest valid shadow sample within the world-space distance spanned by four pixels when its usual weights all vanish. This brought RMSE down to 1.55. The number of pixels with any channel more than 30 levels from the path trace fell from **161 to 1** across the full image.

| Temporal resolve | With #440 | Offline path tracing |
| --- | --- | --- |
| ![Unlit entrance with bright specks](temporal/door-before.webp) | ![Unlit entrance after recovering the shadows](temporal/door-after.webp) | ![Unlit entrance reference](temporal/door-path.webp) |

The extra fallback can share a shadow between two nearby surfaces. By itself it slightly increased the noon Royal Mile MAE from 2.795 to 2.799. SSIM on the unlit wet street at midnight went from 0.90340 to 0.90326.

## Light reflected from metal

A diffuse ray reaching metal used to stop with only the direct light and emission at the hit. [ThreeRT #436](https://github.com/meshy-dev/ThreeRT/pull/436) uses the second segment to sample diffuse or GGX reflection. Compare the shadows in the arcade at noon. Both images use the temporal resolve and #440.

| Diffuse continuation only | Mixed sampling | Offline path tracing |
| --- | --- | --- |
| ![Arcade before mixed sampling](temporal/arcade-before.webp) | ![Arcade with mixed sampling](temporal/arcade-after.webp) | ![Arcade reference](temporal/arcade-path.webp) |

This step improved SSIM in all nine fixed views and all eight settled switches. It reduced MAE in seven of the nine views and seven of the eight switches. On the Royal Mile, MAE rose by 0.009 at dusk, 0.024 at midnight and 0.023 at dusk with the lamps forced on. The extra shading can cost time where paths used to stop early.

## Fixed views

| View | Time | #7 MAE | Combined MAE | #7 SSIM | Combined SSIM |
| --- | --- | ---: | ---: | ---: | ---: |
| royal-mile | 12:00 | 3.248 | 2.792 | 0.9202 | 0.9377 |
| royal-mile | 17:30 | 3.322 | 2.777 | 0.9241 | 0.9454 |
| royal-mile | 00:00 | 3.289 | 2.871 | 0.9229 | 0.9431 |
| arcade | 00:00 | 2.406 | 2.197 | 0.9391 | 0.9492 |
| entrance | 00:00 | 3.176 | 2.638 | 0.9233 | 0.9503 |
| entrance | 12:00 | 2.676 | 2.038 | 0.9131 | 0.9487 |
| arcade | 12:00 | 1.672 | 1.330 | 0.9523 | 0.9701 |
| rain | 12:00 | 4.913 | 4.217 | 0.8110 | 0.8580 |
| rain | 00:00 | 4.694 | 4.035 | 0.8340 | 0.8762 |

Apple M5, Metal, 512×288 output, 256×144 ray grid, two diffuse segments and eleven shadow lights. All runs use the same offline reference PNGs with matching cameras, light states, exposure, HDR sky and AgX output. Each path image starts fresh at 2,048 samples per pixel and eight bounces without denoising. The [reference setup](lighting.md) omits the display effects. RGB errors use a 0–255 scale.

## Switching between noon and midnight

At each of four viewpoints, start at noon, press **N** for midnight and press it again to return to noon. Allow 13 frames per state, with the clock stopped and the city lights on automatic. The first draw after each switch starts a new history. No geometry was rebuilt or refitted.

Across eight switches, frame 1 averaged **4.336 MAE and 0.8546 SSIM**. Frame 13 averaged **2.764 MAE and 0.9292 SSIM**. In every case the first frame was already closer to its new reference than to the previous time of day. Each view improved again by frame 13. The [street lighting revision](https://github.com/threert/EdinburghRT/pull/7) averaged 4.418 and 3.260 MAE at the same two frames with the same path images.

| First frame after pressing N | Frame 13 | Offline path tracing |
| --- | --- | --- |
| ![Midnight on the Royal Mile, first frame](temporal/switch-midnight-first.webp) | ![Midnight after 13 frames](temporal/switch-midnight-hybrid.webp) | ![Midnight path reference](temporal/switch-midnight-path.webp) |
| ![Noon on the Royal Mile, first frame](temporal/switch-noon-first.webp) | ![Noon after 13 frames](temporal/switch-noon-hybrid.webp) | ![Noon path reference](temporal/switch-noon-path.webp) |

The table gives RGB MAE against the path image **before** and **after** the clock jump. Frame 13 uses the new time. At 512×288 the largest residual is on the wet paving. Bright reflections near the curb spread over several stones in the first frame.

| View | New time | Frame 1 vs old time | Frame 1 vs new time | Frame 13 vs new time | Frame 13 SSIM |
| --- | --- | ---: | ---: | ---: | ---: |
| Royal Mile | Midnight | 26.98 | 4.38 | 2.89 | 0.9428 |
| Royal Mile | Noon | 27.80 | 4.43 | 2.80 | 0.9378 |
| Doorway | Midnight | 15.76 | 4.46 | 2.62 | 0.9502 |
| Doorway | Noon | 15.82 | 3.56 | 2.02 | 0.9485 |
| Arcade | Midnight | 19.85 | 3.25 | 2.18 | 0.9499 |
| Arcade | Noon | 18.98 | 2.41 | 1.33 | 0.9704 |
| Wet paving | Midnight | 20.32 | 6.20 | 4.03 | 0.8760 |
| Wet paving | Noon | 20.87 | 6.00 | 4.23 | 0.8583 |

Run `npm run compare:lighting -- --offline --day-night` and open `out/offline/day-night/lighting.html`. Choose either frame in the comparison menu. Add `--hd` to render at 1280×720.

## Detail in motion

The five camera moves each have a short stationary lead-in. At slow walking speeds, repeated resampling can soften the crown steeple and stone trim. A cubic kernel with coefficient −0.65 preserves more detail during reprojection. The number of texture reads stays the same. At one pixel of motion per frame the minimum current weight rises from 5% to 8% and the clipping width approaches 1.35 standard deviations. The existing speed term still tightens the bounds on faster motion.

Each replay advances both the camera and the clock over 985 frames. The first set takes three observations per shot. The second takes seven consecutive frames around each midpoint, so five images appear in both sets. The change column measures errors in signed RGB differences over the 30 within-shot pairs. It excludes camera cuts.

| Observations | Revision | MAE ↓ | RMSE ↓ | SSIM ↑ | Change ↓ |
| --- | --- | ---: | ---: | ---: | ---: |
| 5 × 3 poses | Street lights (#7) | 3.264 | 7.022 | 0.9066 | – |
| 5 × 3 poses | Earlier temporal resolve | 3.234 | 6.968 | 0.9096 | – |
| 5 × 3 poses | Revised reprojection | 3.189 | 6.852 | 0.9123 | – |
| 5 × 7 frames | Street lights (#7) | 3.149 | 6.709 | 0.9111 | 2.2769 |
| 5 × 7 frames | Earlier temporal resolve | 3.121 | 6.666 | 0.9137 | 2.2565 |
| 5 × 7 frames | Revised reprojection | 3.071 | 6.536 | 0.9164 | 2.2353 |

The new filter reduced MAE and RMSE and increased SSIM in **all 35 consecutive frames** and at all 15 tour poses compared with the earlier temporal resolve. Against #7, 7 of the 35 frames still had higher MAE. These comparisons use the same 512×288 path captures at 2,048 samples per pixel with eight bounces and no denoising.

### Where the image changed

| Seven-frame segment | Earlier MAE | Revised MAE | Earlier SSIM | Revised SSIM | Earlier change | Revised change |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Entrance at dawn | 2.5237 | 2.4504 | 0.9303 | 0.9346 | 1.5407 | 1.5162 |
| Crown steeple at noon | 2.7164 | 2.6728 | 0.9456 | 0.9486 | 2.6321 | 2.6317 |
| Royal Mile at dusk | 2.9888 | 2.9719 | 0.9162 | 0.9167 | 2.0557 | 2.0514 |
| Arcade at night | 2.4447 | 2.3976 | 0.9373 | 0.9397 | 1.6781 | 1.6416 |
| Wet paving at night | 4.9295 | 4.8611 | 0.8393 | 0.8421 | 3.3758 | 3.3356 |

To compare, build this branch and the [earlier resolve](https://github.com/threert/EdinburghRT/commit/099e992) with the same pinned SDK. Save the outputs from each build separately. The slider and magnifier in each report compare the rendered frame with its corresponding path reference.

```sh
npm run compare:lighting -- --offline --tour
npm run compare:lighting -- --offline --tour --adjacent
```

## Day and night on screen

The 128-frame display test ran on the same SDK for both viewer revisions. Each switch reset the lighting history, with no geometry rebuilds afterwards. Both repeats gave the same scores.

| Mean absolute change between settled frames ↓ | Day | Night |
| --- | ---: | ---: |
| Earlier resolve | 0.325 | 0.290 |
| New resolve | 0.269 | 0.210 |

These values measure visible shimmer at a fixed camera in the graded viewer, including clouds and bloom. They are separate from the offline comparisons. A filter can lower frame changes by blurring the image, so the comparison also checks detail against the path tracer.

## Reproduce

Use the [native build instructions](../README.md#native-hybrid-ray-tracing) for the combined result. The preset uses two diffuse segments and one reflection segment. Eight street lights and the three primary lights cast shadows. [The SDK setup](../tools/sdk.ts) pins the resulting Git tree as well as the individual revisions.

For the original measurements before ThreeRT [split visibility into two passes](https://github.com/meshy-dev/ThreeRT/pull/442), use the [earlier manual instructions](https://github.com/threert/EdinburghRT/blob/661a53c/README.md#native-hybrid-ray-tracing). Build each variant in a fresh checkout and pass the path to `npm run build -- <path>`.

- **Temporal resolve + #440** uses `d3e2a1227d7c92059048ac6707dd62fb50534503` for #436 in place of `7fffc885`. At one reflection segment this earlier revision leaves the second diffuse segment unchanged.
- **Temporal resolve** also replaces `pull/440/head` with `pull/434/head` and checks out `46dd206c0bc35e3172a467c6ede076399f4a9251` before the same five merges. The first two rows of the image gallery use this configuration for the middle column.

Follow the [path renderer setup](lighting.md#reproduce) and run the commands below from EdinburghRT. Save `out/offline` before running the other revision. For the earlier resolve, use [the street lighting revision and its SDK](https://github.com/threert/EdinburghRT/blob/0f8a6ed/README.md#native-hybrid-ray-tracing). Run the stability test on the temporal branch.

```sh
npm run build
npm run test:stability
npm run compare:lighting -- --offline
npm run compare:lighting -- --offline --lights
npm run compare:lighting -- --offline --day-night
```

The stability test uses the regular display path with clouds, fog, bloom and grading. It presses **N** three times during a 128-frame hold on the Royal Mile. Each switch must reset history, leave the geometry intact and make the first frame closer to its new settled image than to the previous one. The console also reports the mean absolute change between consecutive displayed frames from 13 to 31 in each hold.
