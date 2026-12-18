<h1 align="center">EdinburghRT</h1>

<p align="center">
  <strong>Three.js + Hybrid RT Renderer (Live)</strong><br>
  用 <a href="https://github.com/meshy-dev/ThreeRT"><strong>ThreeRT</strong></a> 漫步爱丁堡皇家一英里。
</p>

<p align="center">
  <a href="https://edinburgh.threert.app/"><strong>在线体验</strong></a> &nbsp;·&nbsp;
  <a href="#开始探索">快速开始</a> &nbsp;·&nbsp;
  <a href="#原生混合光追">原生版</a> &nbsp;·&nbsp;
  <a href="#操作">操作</a> &nbsp;·&nbsp;
  <a href="https://github.com/w1379/Edinburgh-Through-the-Lens">原作</a> &nbsp;·&nbsp;
  <a href="README.md">English</a>
</p>

<a href="docs/royal-mile.webp"><img src="docs/royal-mile.webp" width="100%" alt="雨后的皇家一英里，圣吉尔斯大教堂、石柱与街道在同一画面中"></a>

从市集十字碑旁出发，沿雨后的石板路向前走。按 **5** 看雕花尖拱，按 **7** 转到街道对面的拱廊。原生版里按 **F6**，可以在同一机位对比光追开关前后的光照。

街景改编自 **w1379** 的 [Edinburgh Through the Lens](https://github.com/w1379/Edinburgh-Through-the-Lens)。原生版将 Three.js 的 WebGPU 场景交给 [ThreeRT](https://github.com/meshy-dev/ThreeRT)，用硬件光线查询处理阴影、反射和间接光。

## 从清晨走到深夜

### 试试六个光影场景

从教堂前的落日开始，点底部场景或按 **G** 就能在同一机位切换暮雨、晨雾、雪夜、正午和晴朗月夜。按 **7** 走近街灯，再切到「暮雨蓝调」，看灯影在湿石板上拉长。按 **H** 隐藏或恢复界面。

- 选「暮雨蓝调」，按 **9**，再按 **Z** 贴近石板路。看右边的灯影被雨点打散，再按 **B** 让雨停下来。手机上展开「调光」，点「贴地」。也可以在预览地址加上 `?view=9&scene=rain&low=1&lang=zh` 直接打开这个角度。
- 按 **Shift+X** 贴近午夜的雪地。按住 **W** 两秒，松开后按 **9**，就能看到刚才走过的脚印。按 **X** 让积雪消融，再按一次可以反向。
- 按 **Shift+K** 跳到 **19:15** 的教堂前，定格长街尽头的闪电。按 **K** 让雷光退去。平时轻按 **K** 触发一次，长按可以停住看。触屏可按住「雷光」。普通雨景不会自行闪电。
- 按 **Shift+B** 跳到 **06:32** 的石街，看阳光穿过雨幕，在撑伞的行人脚下铺开。按 **B** 可以随时反向。晴天和细雨时，拖动「雨—晴」滑杆可以停在云层刚散开的瞬间。雨停后路面依然湿润，直到切换天气或场景。
- 在本地预览地址加上 `?view=9&scene=rain&time=06:32&clearing=play` 可直接观看晨雨放晴。试试 `?view=4&scene=rain&time=17:14&clearing=45`，让落日停在雨幕里。参数 `clearing` 可选 0 到 100，填 `play` 则自动播放七秒的过渡。
- **V** 只切换天气。也可使用时间滑杆下的天气按钮，保留当前时刻、播放状态和街灯设置。
- **G** 同时切换天气和时间，暂停时钟并将街灯恢复为自动。按 **P** 可以让当前天气持续一整天。
- 在本地开发服务器的预览地址加上 `?scene=gold&view=4&lang=zh`，可以直接看到夕阳从树枝间穿过。支持 `gold`、`rain`、`mist`、`snow`、`cloud`、`moon` 六个场景，机位可选 1–9。加上 `&time=23:45` 可以指定时刻。

下图来自 ThreeRT 的 Mac 原生光追版。浏览器版根据画面内的物体估算湿路面的倒影，转身后画面外的灯可能会从倒影中消失。原生光追版也能反射画面外的光源。

<details>
<summary>观看同一时刻、同一机位的晨雨放晴过程（原生光追）</summary>

![晨雨渐停，金色的阳光落在皇家一英里街道上，照亮行人脚下的石板](docs/clearing.webp)

</details>

<details>
<summary>贴近路面看雨点打散灯影（原生光追，3 秒循环）</summary>

![雨点落在教堂前的湿石路上，圆形涟漪穿过一条金色的街灯倒影](docs/ripples.webp)

</details>

<table>
  <tr>
    <td width="50%"><a href="docs/forecast-gold.webp"><img src="docs/forecast-gold.webp" alt="落日熔金 · 17:15"></a><br><strong>落日熔金 · 17:15</strong></td>
    <td width="50%"><a href="docs/forecast-rain.webp"><img src="docs/forecast-rain.webp" alt="暮雨蓝调 · 18:30"></a><br><strong>暮雨蓝调 · 18:30</strong></td>
  </tr>
  <tr>
    <td width="50%"><a href="docs/forecast-mist.webp"><img src="docs/forecast-mist.webp" alt="晨雾初散 · 06:30"></a><br><strong>晨雾初散 · 06:30</strong></td>
    <td width="50%"><a href="docs/forecast-snow.webp"><img src="docs/forecast-snow.webp" alt="初雪夜灯 · 00:00"></a><br><strong>初雪夜灯 · 00:00</strong></td>
  </tr>
  <tr>
    <td width="50%"><a href="docs/forecast-4-gold.webp"><img src="docs/forecast-4-gold.webp" alt="长街尽头的斜阳 · 4 号机位"></a><br><strong>长街尽头的斜阳 · 4 号机位</strong></td>
    <td width="50%"><a href="docs/forecast-7-rain.webp"><img src="docs/forecast-7-rain.webp" alt="拱廊街灯 · 7 号机位"></a><br><strong>拱廊街灯 · 7 号机位</strong></td>
  </tr>
  <tr>
    <td width="50%"><a href="docs/forecast-cloud.webp"><img src="docs/forecast-cloud.webp" alt="正午云影 · 12:00"></a><br><strong>正午云影 · 12:00</strong></td>
    <td width="50%"><a href="docs/forecast-4-moon.webp"><img src="docs/forecast-4-moon.webp" alt="月照长街 · 4 号机位"></a><br><strong>月照长街 · 4 号机位</strong></td>
  </tr>
</table>

### 长街远雷

| [细雨 · 19:15](docs/forecast-9-1915.webp) | [雷光 · 19:15](docs/forecast-9-lightning.webp) |
| --- | --- |
| ![教堂前暮色中的细雨](docs/forecast-9-1915.webp) | ![冷光照亮石墙，湿路上仍映着暖色街灯](docs/forecast-9-lightning.webp) |

按 **4** 面向街道另一头，再按住 **K**。雷光会留在原来的方向，转身也能看到背后的光照亮石墙和雨丝。闪电分叉由程序生成，云层的余光比闪电消退得慢。阴影和间接光来自临时改变方向的主光源和环境光，逐条分叉只出现在天空中。

本地首页打开 `?light=storm#light` 可以拖动两张原生光追画面的分界线。打开漫游地址 `?view=9&scene=rain&time=19:15&lightning=hold&lang=zh` 可以直接从定格时刻开始。

### 雪地里的第一串脚印

按 **8** 站到拱门下，选「初雪夜灯」。拖动「石板 → 积雪」滑杆，看看街上慢慢变白时，屋檐下的石板如何留住灯光。按 **X** 可以在八秒内堆积或融化积雪，随时能反向。时间和街灯可以单独调节。

| [拱门下望雪 · 8](docs/snow-arch.webp) | [走过积雪的石板路 · 9](docs/snow-tracks.webp) |
| --- | --- |
| ![拱廊里的暖光与露天广场的积雪](docs/snow-arch.webp) | ![左右交替的鞋印沿皇家一英里街延伸](docs/snow-tracks.webp) |

在漫游地址加上 `?view=8&scene=snow&cover=play&lang=zh`，可以从拱门下看初雪铺开。加上 `?view=9&scene=snow&low=1&cover=92&lang=zh` 可以直接贴地看雪。手机上用左手滑动行走，展开时间面板，点「回原位」看脚印。把 `cover` 设为 0 到 100 之间的数，可以停在任意雪量。

[积雪](viewer/snow.ts)根据上方的屋顶、表面坡度和斑驳的雪层纹理改变材质，路面高度和建筑几何保持不变。[脚印](viewer/tracks.ts)跟随玩家在积雪路面上的步伐，保留最近 112 步，显示身边约六米内的部分。积雪融尽或切换到其他天气会清除脚印。

### 从拱廊走进雨里

选择「暮雨蓝调」，按 **8** 在拱门下避雨，再按住 **W** 向前走。雨丝或雪花经过街灯时会染上暖光。按 **L** 关灯，可以看到这层光消失。按 **9** 沿着湿石路回望教堂，试着从暮雨切到[晨雾初散](docs/forecast-9-mist.webp)。

| [檐下望雨 · 8](docs/forecast-8-rain.webp) | [石街倒影 · 9](docs/forecast-9-rain.webp) |
| --- | --- |
| ![透过拱门看雨](docs/forecast-8-rain.webp) | ![湿石路上教堂与街灯的反光](docs/forecast-9-rain.webp) |

雨雪根据[街区顶部高度图](tools/shelter.ts)判断上方是否有遮挡。它按竖直方向计算，不模拟横风吹入屋檐的雨雪。修改街区几何后，运行 `node tools/shelter.ts` 再执行 `npm run scene` 生成新的高度图。

### 调整时间和街灯

选落日，按 **4** 看长街，再按 **Shift+N** 或点「入夜」。等石板路上的金光退去，按 **7** 看拱廊亮灯，最后按 **4** 看月光。**17:15** 到 **23:20** 约需 15 秒，设备帧率较低时会放慢。**P** 暂停或继续，再按 **Shift+N** 从当前时刻倒放。**V** 可以在播放中切换天气。

在本地网页版地址加 `?view=4&scene=gold&dusk=play&lang=zh` 从长街落日开始，或加 `?view=7&scene=gold&dusk=reverse&lang=zh` 从拱廊月夜倒放。加上 `&time=18:30` 可以从中途开始。自动模式下，窗灯会在天色变暗时分组亮起。原生版通过 [ThreeRT #450](https://github.com/meshy-dev/ThreeRT/pull/450) 让间接光和反射也随天色变冷。

![从金色落日到月光下的皇家一英里，原生 ThreeRT Hybrid 录制](docs/evening.webp)

按 **N** 在正午与午夜之间切换，或拖动时间滑杆。按 **T** 依次切到黄昏、午夜、清晨和正午。按 **P** 播放或暂停，两分钟走完一天。手动选时间会暂停播放，机位保持不变。

按 **L** 单独开关教堂投光灯、街灯和窗灯。切换灯光不会打断时间播放，换时间后也会保留灯光设置。按 **Shift+L** 恢复自动亮灭。也可以点「街灯」一行的「自动」「开」或「关」。

<table>
  <tr>
    <td width="50%"><a href="docs/dawn.webp"><img src="docs/dawn.webp" alt="清晨 · 06:30"></a><br><strong>06:30 · 清晨</strong></td>
    <td width="50%"><a href="docs/noon.webp"><img src="docs/noon.webp" alt="正午 · 12:00"></a><br><strong>12:00 · 正午</strong></td>
  </tr>
  <tr>
    <td width="50%"><a href="docs/dusk.webp"><img src="docs/dusk.webp" alt="黄昏 · 17:30"></a><br><strong>17:30 · 黄昏</strong></td>
    <td width="50%"><a href="docs/midnight.webp"><img src="docs/midnight.webp" alt="午夜 · 00:00"></a><br><strong>00:00 · 午夜</strong></td>
  </tr>
</table>

<details>
<summary>观看 12 秒昼夜循环（原生 Hybrid，约 1 MB）</summary>

![皇家一英里街道上的日出、日落和夜灯](docs/lighting/day-night.webp)

</details>

场景从 17:15 开始。在 **4** 号机位选择「月照长街」，把时间从午夜拖到凌晨 1 点。月亮移到右侧屋檐后，石板路上的反光也随之移动。日月方向、天空、雾、曝光、教堂泛光灯、街灯和窗户联动。原生版在同一套几何上重新追踪阴影、间接光和反射。浏览器预览使用阴影贴图和环境贴图。昼夜周期是为这个场景设计的，时间与真实日期、时区无关。

## 在浏览器中体验

**[edinburgh.threert.app](https://edinburgh.threert.app/)** 提供可在浏览器中运行的预览版：[直接开始](https://edinburgh.threert.app/play/)。预览版由 Three.js 通过 WebGPU 绘制，没有光线追踪。请使用支持 WebGPU 的桌面浏览器，例如 Chrome 或 Edge。场景下载量约 190 MB。

## 在 ThreeRT 中打开

[ThreeRT](https://threert.dev/download/) 的 macOS、Windows 和 iPhone 版都可以直接打开这个仓库，并用 GPU 的光追硬件计算阴影、反射和间接光。安装后，在 [edinburgh.threert.app](https://edinburgh.threert.app/) 点击 **Open in ThreeRT**，或打开 `threert://github.com/threert/EdinburghRT`。ThreeRT 通过 [threert.json](threert.json) 找到入口、场景和托管的资源包。

## 街景

<table>
  <tr>
    <td width="50%"><a href="docs/rain.webp"><img src="docs/rain.webp" alt="湿路上的伞与行人"></a><br><strong>雨中行人</strong><br><sub>皇家一英里</sub></td>
    <td width="50%"><a href="docs/crown.webp"><img src="docs/crown.webp" alt="从扶壁下仰望教堂的石质塔冠"></a><br><strong>仰望塔冠</strong><br><sub>圣吉尔斯大教堂</sub></td>
  </tr>
  <tr>
    <td width="50%"><a href="docs/entrance.webp"><img src="docs/entrance.webp" alt="两盏灯之间的雕花门廊"></a><br><strong>雕花门廊</strong><br><sub>石材与风化痕迹</sub></td>
    <td width="50%"><a href="docs/arcade.webp"><img src="docs/arcade.webp" alt="石砌拱廊下的暖色街灯"></a><br><strong>拱廊灯影</strong><br><sub>街道对面的砂岩立面</sub></td>
  </tr>
</table>

以上画面均来自原生 Viewer。点击可看大图。

## 开始探索

### 先看入夜光影

执行 `npm ci` 后运行 `npm run preview`，打开终端里 **Evening preview** 的地址。支持 H.264 的浏览器就能看，首屏只载入一段约 2–4 MB 的 ThreeRT 原生光追录像。选「长街」或「拱廊」，拖动时间，再切换晴天、细雨或初雪。点「对照」后在画面上左右拖动，就能看同一时刻两种天气下的街景。点右侧天气标签可以更换对照组。

![同一时刻的皇家一英里，左侧是晴朗落日，右侧是暮雨](docs/evening-split.webp)

**空格** 播放或暂停，**V** 切天气，**C** 开关对照，**H** 隐藏界面。试试 `/evening/?scene=snow&compare=rain&view=7&time=19:30&paused=1&lang=zh`，从拱廊的雨雪对照开始。点「从这里漫游」进入 WebGPU 版，保留时间、机位和左侧的天气。漫游会载入完整场景，使用光栅化渲染。

### 在浏览器里散步

浏览器预览需要 Node.js 24 或更新版本，以及支持 WebGPU 的浏览器。也可以直接[下载源码 ZIP](https://github.com/threert/EdinburghRT/archive/refs/heads/main.zip)，解压后在项目根目录运行下面最后两条命令。

```sh
git clone https://github.com/threert/EdinburghRT.git
cd EdinburghRT
npm ci
npm run dev
```

打开 Vite 在终端输出的本地网址。这个入口使用浏览器的 WebGPU 渲染器。要体验 ThreeRT 硬件光追，请按下一节构建原生版。

仓库包含所需的全部场景资源。首次运行会自动解压 8 个 Brotli 文件，并校验 33 份资源的 SHA-256。还原后场景占约 585 MiB，构建原生版还需要一份场景副本。无需安装 Blender 或 Git LFS。

## 原生混合光追

已在 Apple M5 上用 Metal 验证昼夜切换。macOS 需要 Rust 和 Xcode 命令行工具。Windows 请安装 Rust 的 MSVC 工具链，并在 Visual Studio Build Tools 中选择「使用 C++ 的桌面开发」。其他平台可参阅 [ThreeRT 的桌面构建说明](https://github.com/meshy-dev/ThreeRT/blob/ec02014fbab747b3a969fb857cdef7468797b9c9/webgpu/HYBRID.md)。

在 EdinburghRT 根目录运行过 `npm ci` 后，用 Git 准备[已验证的 ThreeRT 版本](tools/sdk.ts)。这一步只需运行一次。它在 `.local/` 下合并指定的提交，校验合并后的 Git 树，然后安装依赖。已有的 ThreeRT 工作目录保持不变。

```sh
npm run sdk:hybrid
npm run build
npm start
```

也可直接使用自己的 ThreeRT 源码。构建时按顺序查找 `npm run build -- <ThreeRT目录>` 指定的路径、`THREERT_DIR`、上述已验证版本和 `../ThreeRT`。Windows 首次构建会下载编译依赖和 JavaScriptCore。运行时请保留 `dist/` 里的可执行文件、运行库和资源目录。

启动日志中出现 `hardware ray queries: true` 表示显卡支持硬件光线查询。默认使用 balanced 档、Sobol 采样和时域降噪。光线网格的宽高各为输出的一半。默认按窗口分辨率渲染。首次进入时 GPU 需要编译管线，首帧可能慢一些。

希望漫游更流畅时，可以先试 `npm start -- --quality performance`。下列两种方式都保留两段漫反射和动态光照。

- 追加 `--reflection-samples 1`，在原分辨率下减少反射采样。
- 运行 `npm start -- --quality performance --render-scale 0.75`，在默认的 1280×720 窗口中以 960×540 渲染，再由 Three.js 时域升频（TAAU）重建画面。石墙和小招牌会略显柔和，时钟仍按窗口分辨率显示。

需要给光照变化较大的区域保留默认采样上限时，可以试试 `npm start -- --ray-sampling adaptive`。拍静帧时可以运行 `npm start -- --quality quality --diffuse-bounces 3`，在全分辨率的光线网格上追踪三段漫反射。在 Apple M5 上，这一档的帧耗时约为默认档的七倍。八种配置的帧耗时和画质差异见[实测结果](docs/lighting.md#playback-and-frame-time)。

原生版通过 [ThreeRT #424](https://github.com/meshy-dev/ThreeRT/pull/424) 追踪天空遮挡和两段漫反射路径。湿路面的反射会按贴图中的粗糙度采样街景和天空。可用 `npm start -- --diffuse-bounces 3` 调整路径长度，取值 1 到 4。旧版 SDK 会提示并沿用原有间接光算法。

[ThreeRT #434](https://github.com/meshy-dev/ThreeRT/pull/434) 让 8 盏街灯也能投下光追阴影。按 **7** 走到拱廊，按 **N** 切到午夜，再按 **L** 比较开关灯的效果。原生版默认分配 11 个光追阴影名额，`npm start -- --shadow-lights 3` 可恢复原来的配置。网页版和旧 SDK 保留主光源和两盏泛光灯的阴影。详见[街灯对照](docs/street-lights.md)。

[ThreeRT #447](https://github.com/meshy-dev/ThreeRT/pull/447) 让石板和积水上的反射方向随水纹变化。雨点和涟漪共用遮雨高度图，涟漪固定在街面上，随距离淡出。网页版用同一套法线估算屏幕内的倒影，画面外的灯光反射要用原生光追查看。水纹为程序化效果，不改变石板几何形状。

全分辨率下，镜头停稳后，时域抗锯齿会保留更多石铺路面的高光和窗框细节。切换昼夜时，首帧只使用新光照。[ThreeRT #440](https://github.com/meshy-dev/ThreeRT/pull/440) 修复了教堂门钉等细节上的漏光。见[与离线路径追踪的逐机位对比](docs/temporal-lighting.md)。

上面的合并命令引入[原生时间控件修复](https://github.com/meshy-dev/ThreeRT/pull/427)、[首帧网格加速](https://github.com/meshy-dev/ThreeRT/pull/428)和[射线起点精度修复](https://github.com/meshy-dev/ThreeRT/pull/432)。[ThreeRT #436](https://github.com/meshy-dev/ThreeRT/pull/436) 让漫反射路径的第二段能采集金属反射的天光。使用 `npm start -- --bounces 2` 还可以追踪倒影里的间接光。[Metal 修复](https://github.com/meshy-dev/ThreeRT/pull/437)让动画过程中用到的光追数据保持驻留。三灯版的实测结果见[对照说明](docs/lighting.md#tested-sdk)。

[查看 9 组与全路径追踪的同机位对比和复现步骤](docs/lighting.md)。对照时共用 HDR 天空和 AgX，关闭雾效和后期调色，保留街灯、窗光和场景材质。

## 操作

| 按键 | 功能 |
| --- | --- |
| **W A S D** · **Shift** | 行走，按住 Shift 加速 |
| **鼠标拖动** · **方向键** | 转动视角。支持指针锁定的环境下可单击锁定鼠标 |
| **1 – 9** | 跳到九个街景机位 |
| **Z** | 在原地贴近路面或站起，飞行时不可用 |
| **F** · **E / Q** | 切换飞行，升高或降低 |
| **C** | 开关障碍物碰撞 |
| **R** · **Home** | 回到起点 |
| **G** · **V** · **H** | 切换场景 · 只换天气 · 隐藏或恢复界面 |
| **B** · **Shift+B** | 开始或反向播放晴雨变化 · 跳到 9 号机位体验晨雨放晴 |
| **Shift+N** | 播放入夜过程，或从当前时刻倒放 |
| **N** · **T** | 在正午与午夜之间切换 · 下一个光照预设 |
| **X** · **Shift+X** | 积雪堆积或消融 · 跳到午夜看脚印的贴地机位 |
| **K** · **Shift+K** | 触发一次雷光，按住定格 · 跳到教堂前的雷雨定格 |
| **L** · **Shift+L** | 开关城市照明 · 恢复自动亮灭 |
| **P** · **[ / ]** | 播放或暂停昼夜循环 · 前后调一小时 |
| **F6** | 原生版切换混合光追和光栅 |
| **Esc** | 释放已锁定的鼠标，或退出原生窗口 |
| **触屏** | 在屏幕左侧三分之一推动拇指行走，推到边缘可加速。在其他位置拖动环顾，双击切换到下一个机位 |
| **触屏控件** | 点机位编号选景，点 **＋** 调整天气和街灯，点眼睛图标隐藏或恢复界面 |
| 时钟上的 **−** / **+** | 收起或展开光照面板。收起后仍可查看时间、播放和暂停。 |

默认可自由穿行。脚下会跟随道路和台阶起伏，栏杆与墙壁不会挡路。模型覆盖圣吉尔斯大教堂外部和皇家一英里沿街的一段，行人是静态模型。进入建筑内部或走出建模区域时可能看到空白，按 **R** 即可返回。

## 项目结构

查看器、构建工具和测试都使用 **TypeScript**，并开启严格类型检查。Vite 加载[浏览器入口](viewer/browser.ts)，ThreeRT 将同一套[渲染代码](viewer/main.ts)打包为桌面应用。Node.js 直接运行工具和测试的 `.ts` 文件。

[几何与材质](viewer/scene.ts) · [行走与飞行](viewer/navigation.ts) · [场景格式](viewer/assets.ts) · [场景文件校验值](geometry/manifest.json)

静态网格使用[预计算的包围球](geometry/spheres.json)。修改城市几何后，运行 `node tools/bounds.ts` 重新生成。测试会用 Three.js 逐一核对 133 个包围球。

街景含 **395 万个三角形**，分为 **133 个网格组**。相机使用局部原点，减少远处建筑细节抖动。路面高度和障碍物碰撞采用独立的高度图，因此穿过栏杆后仍能沿地面行走。

| 命令 | 功能 |
| --- | --- |
| `npm run typecheck` | 检查查看器、工具和测试的类型，不生成文件 |
| `npm test` | 运行类型检查，验证资源、几何布局、高度图与移动逻辑，无需 GPU |
| `npm run test:native` | 运行 72 帧硬件光追测试，检查漫游、切换预设和播放暂停。加 `-- --scaled` 检查时域升频 |
| `npm run test:weather` | 在同一机位切换六个场景，在 `out/weather-*/` 保存六张 720p 光追截图 |
| `npm run test:stability` | 反复切换昼夜，检查显示画面，测量静止时的逐帧变化 |
| `npm run test:cycle` | 回放完整昼夜，检查时钟、光照历史和几何结构。加 `-- --capture` 可保存 720 张 1280×720 的连续画面 |
| `npm run compare:lighting` | 输出同机位图像、误差表与离线滑动对照页 `out/lighting.html`，需先构建[路径追踪器](docs/lighting.md) |
| `npm run compare:lighting -- --offline` | 从零累积，每像素 2,048 次采样、最多 8 次反弹，关闭路径追踪降噪。打开 `out/offline/lighting.html` 查看 |
| `npm run compare:lighting -- --hd` | 用 1280×720 对照，可配合 `--offline`、`--cycle`、`--day-night`、`--lights` 或 `--tour`。例如 `--offline --hd rain 0` 输出到 `out/offline/hd/lighting.html` |
| `npm run compare:lighting -- --cycle` | 在时钟连续运行时截取 12 个时刻，与全路径追踪逐一对比。打开 `out/playback/lighting.html` 查看 |
| `npm run compare:lighting -- --day-night` | 在四个机位按 **N** 从正午切到午夜再切回。对照切换后第 1 帧、第 13 帧和路径追踪，查看 `out/day-night/lighting.html`。 |
| `npm run compare:lighting -- --lights` | 在四个固定机位开关城市照明，对比切换后第 1 帧、第 13 帧和路径追踪结果。打开 `out/lights/lighting.html` 查看 |
| `npm run compare:lighting -- --tour` | 让镜头和时间一起变化，截取 15 个画面，逐帧对齐路径追踪机位。打开 `out/tour/lighting.html` 查看 |
| `npm run compare:lighting -- --tour --adjacent` | 逐帧对比 5 段镜头移动时的颜色变化。用 `--cycle` 替换 `--tour` 可固定镜头。见[连续帧误差说明](docs/lighting.md#frame-to-frame-changes) |
| `npm run test:tour` | 以每秒 30 帧的固定步长录制 5 段移动镜头，原生输出共 900 张 1280×720 图像 |
| `npm run gallery` | 按上面五个机位生成原生截图，输出到 `out/`。用 `npm run gallery -- --hour 17.5 royal-mile` 拍摄黄昏 |
| `npm run gallery:evening` | 构建原生版后，录制两个机位、三种天气的入夜过程，输出到 `out/evening/`。需要支持 libx264 的 FFmpeg。追加 `-- gold4` 可单独录制长街晴天。 |
| `npm run web` | 将首页、`/evening/` 光影体验和 `/play/` 漫游构建到 `web/dist` |
| `npm run preview` | 构建并在本地预览整个站点，漫游使用本地已校验的场景文件 |
| `npm run deploy` | 把有变化的场景文件上传到 R2，并部署 [Worker](web/worker.ts)（维护者使用） |

`test:native`、`test:stability`、`test:cycle`、`test:tour`、`compare:lighting` 和 `gallery` 需要已构建的原生程序和支持硬件光线查询的显卡。

## 署名

[ThreeRT 原仓库](https://github.com/meshy-dev/ThreeRT) · [Three.js](https://github.com/mrdoob/three.js) · [w1379 的场景原作](https://github.com/w1379/Edinburgh-Through-the-Lens)

原作的场景与模型采用 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)。本项目调整了场景范围、材质、灯光、行走方式和相机位置。地图数据 © [OpenStreetMap 贡献者](https://www.openstreetmap.org/copyright)。Contains Scottish Government data © Crown copyright. Contains OS data © Crown copyright and database right. [完整来源和授权说明](notices/README.md)。
