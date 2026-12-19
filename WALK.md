# Edinburgh Walk

[中文](#中文) · [Character credits](notices/character/README.md) · [Art sources](art/README.md)

Edinburgh Walk is a separate native third-person entry. Launch into free play on the Royal Mile. Press **M** for one uninterrupted 57-second walk. Cross the road, take cover under the arcade, turn towards the rain, follow the setting sun along the wet pavement and walk back past the lit windows. Move or look around to take over at any point.

## Run on desktop

Use Node 22.18 or later, a ray-query capable GPU and a local ThreeRT checkout with the Hybrid lighting and reconstruction changes. Install the SDK's dependencies and native toolchain as described in its desktop build instructions. Put ThreeRT next to this repository or set `THREERT_DIR` to its root.

```sh
npm ci
npm test
npm run walk:build
npm run walk:start
```

`walk:build` verifies and restores the shared survey plus the seven walking assets and writes `dist-walk/`. Keep the included credits, sources and licence notices with the desktop build. The standard `npm run build`, `npm start`, browser preview and hosted launch manifest still use the original viewer. No art service or API key is required.

## Controls

| Action | Keys |
|---|---|
| Walk, run | WASD, hold Shift |
| Look around | Drag or use arrow keys. Click for mouse look where supported. Escape releases the pointer. |
| Change distance, re-centre | Wheel, Q/E or F. Press C to centre behind the character. |
| Return to the start, cycle locations | R or Home, Tab |
| Walk the route, run the clock alone | M, Enter |
| Pause time and traffic, resume | Space or P |
| Afternoon, overcast, shower, clearing, dusk, night | 1 through 6 |
| Cycle the weather at the current time | X |
| Scrub time, step by 15 minutes | Hold J or K, tap [ or ] |
| Jump between afternoon and night, jump to dusk | N, T |
| Toggle the first arch lamp, all lamps, street circuit, porch fixtures | 0, L, B, Y |
| Headlights, bring a car past | U, H |
| Indirect diffuse, indirect specular, scattering, local exposure | G, I, V, Z |

For a short lighting check, press **R**, **Tab** and **6**. Let the sky settle, then press **Space**. Toggle **0** while watching the helmet, stone and wet paving. Restore the lamp and toggle **G** to isolate the bounced diffuse contribution. Orbit the camera and try the same test facing out of the arch. Use **I** to check the view-dependent reflection separately. Each key toggles the corresponding contribution back on.

## Reproduce the capture

Install FFmpeg with H.264 encoding support or set `FFMPEG` to its executable. These native runs replay input events. They record a frame sequence, a state log and an MP4 under `out/`. Each recording uses a fixed simulation step. Measure interactive frame times in a separate window run.

```sh
npm run walk:record -- passage 1280x720 30
npm run walk:record -- shelter 1280x720 30
npm run walk:record -- controls 1280x720 30
```

The first run follows the walk. The second isolates the weather, lamp and indirect-light switches under the arch. The last covers walking, sprinting, orbit, zoom and taking a different view. The recorder rejects raster fallback, missing geometry and pending textures.

## Compare light transport

Build the SDK's path sample in release mode. Set `THREERT_PATH_HOST` to its executable if using a custom build directory. The native Hybrid app must already be built.

```sh
npm run walk:reference -- --resolved
npm run walk:reference -- --both arch-off arch-on sunset
```

The six views are `arch-off`, `arch-on`, `stroll`, `sunset`, `windows` and `display`. The output under `out/walk-reference/` contains ungraded comparisons with a fixed exposure and common AgX tone mapping. Both renderers use the same scene state, pose, camera and environment. The script checks the input records, mesh counts and geometry totals. The path run uses four bounces and disables the denoiser. The default is 96 samples at 640 × 360. Use `THREERT_REFERENCE_SPP=192` and `THREERT_REFERENCE_SIZE=896x504` for a larger comparison.

The paired test uses the intersection of the two shading paths. A continuous wet film and shared normal maps replace the live puddle cutouts and procedural rain normals on both sides. View the moving raindrops, ripples, local exposure and camera handling in the native recording. The route and inspection cameras live in the project. The renderer only receives geometry, materials, lights, camera matrices and generic render settings.

## 中文

这是单独的原生第三人称入口。准备好支持硬件光追的 ThreeRT 桌面开发环境，在本仓库旁放置 ThreeRT，或设置 `THREERT_DIR`。依次执行上面的 `npm ci`、`npm run walk:build` 和 `npm run walk:start`。已有浏览器预览、线上场景包和默认原生入口保持独立。

- **M** 播放 57 秒连续漫步。移动或转动视角可以随时接管。**Enter** 只推进天气和时间。
- **WASD** 行走，**Shift** 跑，拖动鼠标或用方向键环看，**F** 切换距离，**C** 回正。
- **1–6** 依次选择午后、阴天、阵雨、雨后夕照、暮色和入夜。**X** 保持时间切换天气，**J / K** 连续调整时间。
- **R** 回起点，**Tab** 切换位置。先按 **R → Tab → 6** 进入夜间拱廊，等天空稳定后按空格暂停时间。用 **0** 单独开关头顶的灯，**L** 切换整条街的照明。分别用 **G** 和 **I** 检查漫反射间接光和反射。再次按下对应按键即可恢复。
- 可玩版使用一套白甲角色和四套市民模型。角色由成品 GLB 导入，授权和来源见[资产说明](notices/character/README.md)。
