# 任务 M0：冰岛真实数据与地形验证

## 背景

这个目录原来是赛车游戏《一百公里》，现在整体改做新游戏《冰岛环线》：在 1:1 真实地形的冰岛上开放世界自由驾驶，1 号环线（约 1320 km）是主干，也能离开公路开上高地砂石路、黑沙滩、熔岩原。平台是小红书小工具（离线 H5，手机为主，打成 zip 上传，上限 10 MiB，不能联网）。

旧代码已经清走，`src/` 里只留了以后会用的几个模块（见下）。M0 只做一件事：**证明全岛真实数据能压进包里、在浏览器里跑得动、看起来像冰岛**。M0 的代码是新游戏的地基，按正式代码的标准写，不要写一次性的演示代码。

## 留下的模块（可以改，不要删）

- `src/host.js` 宿主能力，`src/quality.js` 画质档位，`src/share.js` 分享图合成，`src/store.js` 存档（依赖的 progress.js 已删，后面里程碑会重写）。
- `src/cargen.js` 代码生成的车模型（`buildCar`），`src/gtaudio/` 合成引擎声，`src/gt/skid.js`、`src/gt/rain.js`。
- `tools/cdp.mjs`（起有头 Chrome 跑表达式）、`tools/realtime.js`、`tools/gpu.js`。
- `vite.config.js`（IIFE 构建、`/__shot/` 存图接口）、`public/mini_tool.json`、`public/img/xhs-wordmark.png`。

**可以只读参考、复制代码的项目**：`../../GT赛车/app/src/render/`（另一个写实赛车小工具的渲染器：`atmos.js` 大气散射、`sky.js`、`clouds.js`、`sea.js` 海面、`paint.js` 车漆、`shadow.js`、`env.js` 环境反射、`pipeline.js` 后处理）。不要改那个目录。

## 要做的事

### 1. 数据管线（`tools/data/`，Node 脚本）

可以给 `tools/data/` 加开发依赖（如 `geotiff`、`proj4`、`pngjs`、OSM pbf 解析库），**运行时代码不加新依赖**。机器上没有 GDAL 和 osmium，用纯 Node 或 Python 标准库解决。

1. 下载到 `data-raw/`（不进包，体积大没关系）：
   - OSM 冰岛导出：`https://download.geofabrik.de/europe/iceland-latest.osm.pbf`
   - 哥白尼 DEM GLO-30 覆盖冰岛的瓦片（北纬 63–67、西经 13–25；AWS 公开桶 `copernicus-dem-30m`，海上的瓦片不存在，404 跳过）
   - ESA WorldCover 2021 v200 覆盖冰岛的瓦片（AWS 公开桶 `esa-worldcover`）
2. 投影统一到 ISN93（EPSG:3057，米）。
3. 产出到 `public/data/`：
   - **全岛高程**：200 m 网格。高度编码进无损 PNG：R、G 两个通道拼成 16 位，精度 0.1 m，B 通道留给海陆掩码或空着。PNG 不写 gAMA、iCCP、sRGB 等颜色块。可以切成几张大瓦片。
   - **细节高程**：30 m 网格，只覆盖道路两侧各 1 km。M0 先只做 1 号公路全程加 M0 的试驾区，记录体积，再按体积外推到 GDD 设想的约 3000 km 路网。格式和切片方式你定，要能按需解码（不必启动时全部解开）。
   - **地表类型**：100 m 网格，调色板 PNG。类别至少分出：海、湖河、冰川、裸岩/熔岩、黑沙/沙地、苔藓、草地、农田、城镇、雪。WorldCover 分不清的熔岩、黑沙，用 OSM 的 `natural=*`、`landuse=*` 多边形补。
   - **路网**：OSM 的 motorway、trunk、primary、secondary、tertiary 加 `highway=track` 里带 F 编号的路，以及 1 号公路全程。抽稀到 2 m 误差，合并成节点和边的图，带路号 `ref`、名字、路面（铺装/砂石）、车道数、桥、隧道。坐标量化后做差分编码，存 JSON。
   - **海岸线、湖、河、冰川**：海陆用高程 PNG 的掩码；大湖和冰川的轮廓可以存简化多边形。
   - 一张 `public/data/manifest.json`：每个文件的范围、分辨率、字节数、校验和。
4. 打印体积报告：每层多少字节、合计、按 3000 km 路网外推后的合计。**预算：数据合计 ≤ 6 MB**（全岛高程 ≤ 2.5 MB、细节高程 ≤ 2.5 MB、地表 ≤ 0.6 MB、路网 ≤ 0.4 MB）。超了就说明超在哪、你建议怎么取舍。

小工具包里只允许 html、css、js、png/jpg/webp/gif/svg、woff、json，其他后缀（`.bin` 等）会让整包被拒。不要靠改后缀伪装。

### 2. 运行时：在真实冰岛上开车

新写 `src/` 的地基，分模块写清楚。M0 的范围：

- **数据加载**：读 manifest，解码 PNG。浏览器解码 PNG 后用 canvas 读像素时，要用校验和确认和原始数据逐位一致；不一致就改用你自己写的 JS PNG 解码（inflate）。启动时只解码全岛低精度数据，细节瓦片按玩家位置分帧解码。
- **地形**：四叉树分级网格（CDLOD 或几何裁剪图，你选），高度从高程纹理采样，视距 40 km，远处能看到真实的冰川和山。数据精度以下用确定性噪声补细节，**物理和渲染用同一个高度函数**。地表按地表类型、坡度、海拔上色和混合材质（M0 只要能分清苔藓、黑沙、草、岩、冰川、雪，不要求精致）。海面先用 GT赛车的 `sea.js` 或简单的海面。
- **道路**：玩家周围 2 km 内按路网实时生成路面网格，铺装和砂石两种外观，带路肩、中线、路口（先做简单的拼接，不要求完美），路基下的地形压平。桥先做成平板加护栏。
- **天空和光照**：大气散射天空、太阳、雾、阴影，参考 GT赛车 的渲染器。固定在夏天傍晚的低角度阳光。
- **车**：用 `cargen.js` 的车。四轮射线悬挂贴地形，引擎、转向、刹车、手刹，路面不同抓地力不同（柏油、砂石、黑沙、苔藓、草）。能离开公路越野，能飞跃落地。撞到地形陡坡会被挡住。先不做车流、涉水和损坏。
- **镜头**：追尾镜头，跟随平滑，能被手指或鼠标拖动转一圈，松手回正。
- **操控**：键盘（方向键/WASD、空格手刹）和触屏（左半屏拖动转向，右半屏油门、刹车）。
- **坐标**：浮动原点，全岛坐标用双精度。
- **线程**：**不能用 Worker**（会把小工具标成高消耗，限制 Android 13+）。解码和生成都在主线程上每帧分片做，每帧 ≤ 3 ms。
- **出生点**：南岸 1 号公路上，斯科加瀑布（Skógafoss）以西不远，车头朝东。往东开约 30 km 是维克（Vík），能看到右手边的海、左手边的米达尔斯冰川（Mýrdalsjökull），以及维克西边的雷尼斯山（Reynisfjall）。

### 3. 测量手段（必须留下）

- `window.__g`：`stats()`（帧时、draw call、三角形、几何体/纹理数、JS 堆、当前位置的经纬度和 ISN93 坐标、所在路号、地表类型、待解码瓦片数）、`teleport(lat, lon, headingDeg)`、`setTime(h)`、`auto(on)`（自动驾驶：沿当前道路开，用来跑测量）、`shot(name)`（存 `/__shot/<name>.jpg`）。
- URL 参数：`?at=<lat>,<lon>,<heading>` 出生点，`?auto` 自动驾驶，`?t=<小时>` 时间，`?debug` 读数，`?quality=流畅|均衡|精致`。
- 加载过程的分阶段计时（下载、解码、首帧）打印到控制台并能从 `__g.stats()` 读到。

## 完成标准

- `pnpm build` 通过，无控制台报错和着色器编译错误；产物是 IIFE、`es2017`/`chrome61`，`mini_tool.json` 里 `is_high_consumption_scene` 为 `false`。
- 数据合计 ≤ 6 MB（外推到 3000 km 路网后），dist 整个 zip ≤ 8 MiB。
- 自动驾驶从出生点开到维克（约 30 km）：不掉进地里、不穿模、前方瓦片不需要等待。生成峰值每帧 ≤ 3 ms。
- 传送到岛的另一头（如阿库雷里 65.68,-18.09）后 3 秒内能开车。
- 截图（存到 `shots/`，720×405 横向）：
  - `m0_skogafoss.jpg`：出生点追尾视角。
  - `m0_vik_approach.jpg`：快到维克时，海、雷尼斯山、冰川都在画面里。
  - `m0_vik_overview.jpg`：维克上空 600 m 往西看。
  - `m0_akureyri.jpg`：阿库雷里的峡湾。
  - `m0_highland.jpg`：中央高地任意一处，看得出是荒原。
  - 同样的位置各存一张俯视的地表类型调试图，用来检查数据对不对。
- 我会在 M3 MacBook 真 GPU 上测：精致档帧时稳定 ≤ 16.6 ms，没有超过 33 ms 的帧。你只能跑 SwiftShader，帧时数字仅供参考，但 draw call、三角形数、每帧生成耗时要如实记录。

## 约束

- 只在当前目录里改。`../prototype/`、`../../GT赛车/` 只读。
- 运行时不加新依赖，不加模型、音频文件。数据只用上面三个公开来源。
- 开发服务器 5351 端口（`pnpm dev --port 5351 --strictPort`）。
- 注释写中文，单独一行。不要 git commit。
- `package.json` 的 name 改成 `iceland-ring`。`CREDITS.md` 加上数据来源署名：© OpenStreetMap contributors（ODbL）、Copernicus DEM（© DLR e.V. 2010–2014 and © Airbus Defence and Space GmbH 2014–2018 provided under COPERNICUS by the European Union and ESA）、ESA WorldCover 2021（CC BY 4.0）。
- 界面不写标语、说明文字、副标签（M0 基本没有界面，加载时只画一个进度条图形）。

## 交付

`docs/tasks/M0-RESULT.md`，中文，只写：

- 数据管线怎么跑（一条命令从下载到产出）。
- 每层数据的格式、精度、字节数，3000 km 外推。
- 地形、道路、车各用了什么方案，为什么。
- 你测到的数字和条件（加载各阶段耗时、draw call、三角形、每帧生成峰值、JS 堆）。
- 截图清单。
- 没做完或妥协的地方，以及你认为 M1 前必须解决的风险。
