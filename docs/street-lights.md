# Street lights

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
