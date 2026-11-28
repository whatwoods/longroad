# M5 打磨与落地

发行包 [iceland-ring.zip](../../release/iceland-ring.zip) 共 **9,031,854 字节（8.613 MiB）**。8 场环赛的所有对手均完赛。流畅档在指定 CDP 条件下的首次可操控时间见下表。M1 回归有一次通过，独立复跑出现了超出 3 ms 的场景生成峰值。本轮 Apple M3 Metal 七车成绩待验。

## 改动

- **南岸。** 在雷尼斯、维克和迪霍拉埃，近岸地形和水面共用潮线。涌浪在浅水变陡，白沫从浪头散开，冲上黑沙后水线回退；湿沙保留前面浪峰的反光。岬角用近海来浪方向穿过礁石，避免围绕孤立礁石生出一圈圈白线。远海叠加两组不同波长的涌浪，其法线参与天空反射。雷尼斯停车场按本地 OSM 轮廓铺砾石，并清除停车区地被。
- **镇内道路。** 沿用原路网的 28,317 条边及其编号，将 OSM 的 highway 分类带入运行时。住宅街、生活街、服务道路全宽 5.5 m，未分类街道 6 m，其余镇内主路 7 m。一号公路保留原宽，维克既有环岛及狭窄入口保留原尺寸。原先合并的连续边取其中段的 OSM 分类。单向单车道及环岛上，自动驾驶和民用车都走车道中线，修复了去维克途中巴士与玩家在海拉入口互相等待的问题。
- **流畅档启动。** 首屏准备出生点周围 85 km 的基础地形与道路细节。离开出生点 10 km 后分片读取其他地区，远距离传送等待补齐后再放车。流畅档使用轻量车身和地表着色，延后附近地标和比赛专用几何，关闭多重采样与实时阴影。多重采样在 WebGL 上下文建立时确定，流畅启动后同一会话切换精致，材质及分辨率立即切换，多重采样在下次启动生效。每次冷启动都等实际游戏画面通过 GPU 栅栏、进入驾驶界面并挂接输入后记录。
- **声音。** 引擎与轮胎、音乐、环境、界面依次安排音量。音效和音乐各用独立增益。海浪、河水、瀑布和提示音均由 Web Audio 合成。比赛进入倒数时音乐平滑降低 6 dB，结算及离场时恢复。保留原 MUSIC 路径和原音乐脚本。
- **打包。** 发行文件名固定为 iceland-ring.zip。构建中用 ES2017 文法重新解析每个产物脚本，并检查禁用 API。旧 WebView 缺少 flat、replaceChildren 或 Promise.finally 时，入口只补上缺失的方法。

## 海岸与城镇截图

以 [ImageGen 黑沙滩追车参考图](../ref/m5_reynisfjara.png) 对照黑沙、湿沙反光和碎浪的层次。停车场距水线约 180 m，近岸细节在单独的水线近景中更清楚。维克海岸和三镇街道均在按住油门实际行驶时截取。

| 地点和机位 | 横屏 844×390 | 竖屏 390×844 |
|---|---|---|
| 雷尼斯，停车场静止朝海 | [查看](../../shots/m5_landscape_reynisfjara.jpg) | [查看](../../shots/m5_portrait_reynisfjara.jpg) |
| 维克，黑沙滩行驶 | [查看](../../shots/m5_landscape_vik_coast.jpg) | [查看](../../shots/m5_portrait_vik_coast.jpg) |
| 雷尼斯，补充水线近景 | [查看](../../shots/m5_landscape_reynis_shore.jpg) | — |
| 迪霍拉埃，俯看岬角下方碎浪 | [查看](../../shots/m5_landscape_dyrholaey.jpg) | — |
| 维克住宅街 | [查看](../../shots/m5_landscape_vik_town.jpg) | — |
| 塞尔福斯住宅街 | [查看](../../shots/m5_landscape_selfoss.jpg) | — |
| 阿库雷里住宅街 | [查看](../../shots/m5_landscape_akureyri.jpg) | — |

[同机位海浪时序对照](../../shots/m5_surf_cycle.jpg) 从上到下为约 0、2.4、4.8 秒，各取自同一静止机位的同一裁切区域。可沿黑沙与白沫的交界对照冲刷与回退。


三张镇内追车图分别位于维克 Bakkabraut、塞尔福斯 Sigtún 和阿库雷里 Eyrarlandsvegur。三条路的 OSM 分类均为 residential，实际行驶面全宽均为 5.5 m。塞尔福斯的 Tryggvagata 和阿库雷里的 Kaupvangsstræti 两条镇内主路均为 7.0 m。最近的一号公路过境路段分别为 8.0、6.0、6.0 m。[道路边号与宽度](../../data-raw/m5-widths.json)。


## 环赛模拟

普通难度，固定 1/30 秒步长，使用赛事对应车级。以下八场所有 AI 均抵达，持续停车、AI 重叠和玩家与 AI 重叠的计数均为零。新手八场均获铜牌。完整 48 场常规赛、150 项挑战及六场奇景赛另见[模拟原始记录](../../data-raw/m3-check.json)。

| 赛事 | 车级 | 熟练用时 | 名次／奖牌 | 新手用时 | AI 最快–最慢 | 铜 | 银 | 金 |
|---|:---:|---:|:---:|---:|---:|---:|---:|---:|
| circuit-01 雷克雅未克中心环赛 | D | 4:25.2 | 1／金 | 5:54.2 | 5:02.8–5:08.8 | 6:34 | 5:09 | 4:31 |
| circuit-02 阿库雷里中心环赛 | D | 4:15.1 | 1／金 | 6:08.5 | 5:11.3–5:17.3 | 6:48 | 5:15 | 4:30 |
| circuit-03 塞尔福斯中心环赛 | D | 3:26.6 | 1／金 | 5:01.2 | 4:13.7–4:17.9 | 5:35 | 4:17 | 3:39 |
| circuit-04 哈夫纳菲厄泽东街环赛 | C | 4:50.4 | 1／金 | 6:39.1 | 5:33.0–5:50.1 | 7:23 | 5:48 | 5:07 |
| circuit-05 埃伊尔斯塔济中心环赛 | C | 3:37.6 | 1／金 | 4:58.8 | 4:14.0–4:21.3 | 5:32 | 4:19 | 3:46 |
| circuit-06 雷克雅未克东街环赛 | C | 4:38.4 | 1／金 | 6:48.6 | 5:40.8–5:53.6 | 7:35 | 5:50 | 4:57 |
| circuit-07 阿库雷里东街环赛 | C | 6:42.8 | 1／金 | 9:42.4 | 8:17.6–8:21.3 | 10:47 | 8:19 | 7:06 |
| circuit-08 塞尔福斯东街环赛 | B | 4:39.8 | 1／金 | 6:58.0 | 5:50.3–6:01.8 | 7:44 | 5:54 | 4:56 |

## 手机冷启动模拟

视口 390×844，DPR 2，CPU 4 倍降速。每个样本使用全新浏览器进程和配置目录，关闭 HTTP 缓存和 GPU 着色器磁盘缓存，发行文件从该机回环地址读取。加载页 FCP、首个已呈现游戏帧、输入可用分别计时，单位为秒。本机数据来自 M3 上的 SwiftShader；另用 RTX 5070 Ti／D3D11 硬件加速重复相同 CDP 条件。两者均为桌面模拟。

| 后端／档位 | 3 次可操控 | FCP | 基础数据 | 场景准备完毕¹ | 绘制提交 | 提交后等待 | 游戏首帧¹ | 可操控¹ |
|---|---|---:|---:|---:|---:|---:|---:|---:|
| M3 软件／流畅 | 3.192、3.129、3.215 | 0.056 | 0.709 | 1.288 | 0.203 | 1.694 | 3.184 | 3.192 |
| M3 软件／精致 | 7.746、7.696、7.762 | 0.048 | 1.331 | 1.978 | 0.343 | 5.382 | 7.743 | 7.746 |
| RTX 硬件／流畅 | 3.953、5.255、5.742 | 0.176 | 1.811 | 3.262 | 1.970 | 0.011 | 5.243 | 5.255 |
| RTX 硬件／精致 | 7.832、9.368、7.698 | 0.160 | 3.083 | 4.677 | 2.749 | 0.021 | 7.825 | 7.832 |

¹ 自导航开始累计。分阶段列取可操控耗时居中的那次运行，基础数据阶段包含并行下载、路网、像素解码和校验。调整前本机流畅档游戏首帧为 8.310 秒。远端硬件加速最终三次使用三个新流畅档目录和三个新精致档目录，流畅三次均低于 6 秒。早先重复使用配置目录的一组远端数据已排除。[本机原始样本](../../data-raw/m5-cold-local-repeat.jsonl) · [硬件样本一](../../data-raw/m5-cold-clean-1.jsonl) · [二](../../data-raw/m5-cold-clean-2.jsonl) · [三](../../data-raw/m5-cold-clean-3.jsonl)。

本机冷启动中位样本拆分如下。下载与 CPU 工作并行，不能将整行直接相加。单位为毫秒。

| 档位 | 导航至资源启动 | 图片请求活跃 | 像素解码及校验 CPU | 路网构建 CPU | 上下文创建 | 核心就绪至场景就绪 | 显式预编译 |
|---|---:|---:|---:|---:|---:|---:|---:|
| 流畅 | 122 | 13 | 162 | 362 | 14 | 456 | 0 |
| 精致 | 115 | 53 | 641 | 368 | 15 | 533 | 40 |

冷启动后直接传送到三镇与雷尼斯停车场，用精致档完整地形作对照。四处接触面分类一致，落车高程差均小于 0.01 m。[远区加载对照](../../data-raw/m5-stream-compare.json)。

## 混音与强制刷新

在 circuit-03 实际录到三次 440 Hz 倒数、880 Hz 起跑、双音检查点、三音末圈提醒、完赛及金牌音序。音乐默认值 0.55 时，赛前增益 0.198、赛中 0.099235、结算恢复 0.198。用设置页滑条实测，音效 0.26 的效果总线目标为 0.156，音乐 0.75 的音乐总线目标为 0.270。海边浪声增益采到 0.233，斯科加瀑布旁水声增益 0.146，内陆对照点两者均为零。此处是音频图中的增益及频率记录。

比赛结算后在营地切到 C 车，选颜色 6、条纹 2 后驶离，随后强制刷新。重新载入后车辆、两项涂装、环赛金牌、1025 XP 和 7800 克朗均恢复，位置偏差 5.14e-08 m。[音频与存档记录](../../data-raw/m5-runtime.json)。

## 自由驾驶耐久与界面循环

流畅档、真实时间 1 倍，不用后台快进。第 10、20 分钟采样后分别传送到维克、阿库雷里，三个区域各自开启道路导航和自动驾驶。记录到第 30 分钟（墙钟 1800.06 秒），行驶 32.15 km，世界上下文丢失 0 次。表中堆为浏览器上报的 JS 堆，GC 后列为每分钟显式回收后的 V8 usedSize，两者统计范围不同。[逐分钟 JSONL](../../data-raw/m5-endurance-release.jsonl)。

| 分钟 | 区域 | 累计 km | 堆 MiB | GC 后 MiB | draw calls | 程序 | 纹理 |
|---:|---|---:|---:|---:|---:|---:|---:|
| 0 | Reykjanes | 0.00 | 119.65 | 40.01 | 31 | 22 | 20 |
| 1 | Reykjanes | 0.86 | 115.35 | 40.38 | 29 | 22 | 20 |
| 2 | Reykjanes | 1.99 | 110.54 | 40.82 | 29 | 23 | 20 |
| 3 | Reykjanes | 3.12 | 115.11 | 40.81 | 29 | 24 | 20 |
| 4 | Reykjanes | 4.20 | 115.88 | 41.25 | 29 | 29 | 20 |
| 5 | Reykjanes | 5.32 | 115.02 | 41.34 | 31 | 29 | 20 |
| 6 | Reykjanes | 6.40 | 111.78 | 41.43 | 30 | 29 | 20 |
| 7 | Reykjanes | 7.74 | 109.24 | 42.02 | 27 | 29 | 20 |
| 8 | Reykjanes | 9.09 | 107.32 | 41.84 | 27 | 29 | 20 |
| 9 | Reykjanes | 10.42 | 107.73 | 41.44 | 24 | 29 | 20 |
| 10 | Reykjanes | 11.77 | 106.80 | 41.97 | 27 | 29 | 20 |
| 11 | Suðurland | 12.88 | 106.93 | 41.77 | 31 | 29 | 21 |
| 12 | Suðurland | 14.16 | 106.63 | 41.77 | 29 | 29 | 21 |
| 13 | Suðurland | 15.23 | 104.55 | 41.70 | 27 | 29 | 21 |
| 14 | Suðurland | 16.14 | 102.74 | 42.02 | 27 | 29 | 21 |
| 15 | Suðurland | 16.93 | 101.06 | 41.62 | 28 | 29 | 20 |
| 16 | Suðurland | 17.58 | 100.89 | 42.10 | 28 | 29 | 20 |
| 17 | Suðurland | 18.47 | 101.98 | 41.65 | 26 | 29 | 20 |
| 18 | Suðurland | 19.42 | 102.82 | 42.50 | 26 | 29 | 20 |
| 19 | Suðurland | 20.30 | 101.57 | 42.03 | 26 | 29 | 20 |
| 20 | Suðurland | 21.33 | 102.81 | 41.86 | 28 | 29 | 20 |
| 21 | Norðurland | 22.30 | 119.17 | 42.06 | 32 | 29 | 20 |
| 22 | Norðurland | 23.21 | 120.27 | 42.40 | 31 | 29 | 20 |
| 23 | Norðurland | 24.37 | 120.36 | 41.92 | 30 | 29 | 20 |
| 24 | Norðurland | 25.39 | 109.73 | 41.82 | 28 | 29 | 20 |
| 25 | Norðurland | 26.59 | 102.85 | 43.02 | 27 | 29 | 20 |
| 26 | Norðurland | 27.93 | 101.86 | 41.93 | 28 | 29 | 20 |
| 27 | Norðurland | 29.11 | 101.62 | 41.96 | 28 | 29 | 20 |
| 28 | Norðurland | 30.16 | 102.19 | 42.01 | 27 | 29 | 20 |
| 29 | Norðurland | 31.18 | 102.01 | 42.01 | 29 | 29 | 20 |
| 30 | Norðurland | 32.15 | 100.64 | 42.01 | 29 | 29 | 20 |

到北部后 GC 堆范围为 41.82–43.02 MiB，末次为 42.01 MiB。末十分钟逐次下降的采样有 4 次。另一次本机软件后端也跑满真实 1,800 秒、三地区及两次传送，主场景零丢失。[独立耐久记录](../../data-raw/m5-endurance.jsonl)。


车库实际装备 C／D 交替切换，关闭后分别打开地图和手记再返回。100 轮前后 GC 堆为 39.65 → 41.14 MiB，增加 **1.56 MB**。观测到 100 个车库上下文新建及 100 个 webglcontextlost，主场景丢失及恢复计数均为零，存活上下文首尾均为 1。[100 轮记录](../../data-raw/m5-shell-release.json)。

## 回归与运行能力

| 检查 | 结果 |
|---|---|
| m1-check | 一次完整运行通过。三线抵达，机场至维克实际 229.01 km，生成峰值 2.4 ms，近处及前方缺细节帧均为 0。冷启动首帧 3.297 秒，27 处传送均在门槛内。[原始记录](../../data-raw/m5-m1-release.json)。 |
| m2a-check measure | 通过。独立运行及 M2b 调用均跑完机场至维克、黄金圈和 F35，行驶、天气及季节切换新增着色器链接数为 0。[独立运行记录](../../data-raw/m5-m2a-release.json)。 |
| m2b-check measure | 通过。三条线路和地标采样均已完成，驾驶堆峰值 158.6 MB。 |
| m3-check | 48 场常规赛、150 项挑战、6 场奇景赛和浏览器中的竖屏新手赛事通过。 |
| Apple M3 Metal，road-01 七车 | 无本轮实测值。沙箱启动的本机 Chrome 无法建立 Metal EGL display，桌面控制也未获得 Google Chrome 授权。[本机 EGL 日志](../../data-raw/m5-metal-startup.log)。 |

并行运行另一套回归时，M1 的机场路线曾测到 7.6 ms 的生成峰值，超过原判据 3 ms。表中达标的运行使用新浏览器进程及隔离页面，但磁盘配置目录曾使用过，GPU 着色器磁盘缓存已禁用。三次测量沿用相同判据。[并行运行记录](../../data-raw/m5-m1-clean.json)。


移除 IndexedDB、振动接口和上文三项旧浏览器缺失的方法后，驾驶及手记仍可打开。分别模拟 WebGL 2 类型缺失和 getContext 返回 null，页面在两种情况下均显示“加载失败 · 此设备无法使用 WebGL 2”。[能力检测记录](../../data-raw/m5-capabilities.json) · [M2 驾驶](../../data-raw/m2b3-driving.json) · [M2 地标](../../data-raw/m2b3-check.json)。

使用 redapp-cli 1.0.6 启动本地工作台，在平台模拟器 0.2.0 的嵌入页核实游戏标题、世界画布、加载层隐藏及驾驶 HUD 可见。[模拟器记录](../../data-raw/m5-simulator.log)。

复测脚本默认使用 5354 端口。[冷启动](../../tools/m5-cold.mjs) 接受“流畅 精致”两个档位参数；[耐久](../../tools/m5-endurance.mjs)、[界面循环](../../tools/m5-shell.mjs) 与[音频及存档](../../tools/m5-runtime.mjs) 各自建立独立页面。旧版回归显式传入 LONGROAD_PORT=5354。

关闭其他回归后，独立浏览器进程和空配置目录下，机场至维克的生成峰值为 3.4 ms，超过 3 ms。同一次运行各任务单次切片最大值为地标 2.5 ms、像素解码 1.8 ms、场景生成 0.6 ms。三条路线均已抵达，机场路线前方缺细节、近处缺细节和结构碰撞均为零。M1 未能稳定达到 3 ms 门槛。[独立复跑记录](../../data-raw/m5-m1-solo.json)。

## 包体与合规

ZIP 共 285 项，距 8.95 MiB 上限还有 352,901 字节。入口脚本 ZIP 压缩后 394,699 字节，增量预算 60,000 字节。31 个普通 JS 文件经 Acorn 的 ES2017 模式逐一解析，可选链、空值合并、类字段、正则后顾和禁用 API 扫描通过。包内无 Worker、WebAssembly、OffscreenCanvas 和独立音频文件，mini_tool.json 的 is_high_consumption_scene 为 false。音乐脚本 SHA-256 为 `d3c8d2343dd8b4579084b4fa4e90afdad13a0fa52491afb448c72b45704df893`，与原文件和已验收 M4 包逐字节相同。

按 HTML 入口、86 张基础数据图、1,474 块细节对应的图集、局部高程清单、地标模型及烘焙贴图、两档材质加载路径核对包内文件。删除重复的 public/img/xhs-wordmark.png，界面已从模块内联同一图标。最终 285 项全部能对应到加载路径或宿主清单。

发行包 SHA-256 为 `4844be1a1784e5b281603f21ce060ac3d159d5f8f3fbb0111aacc51b592e1065`。大小列为 ZIP 条目的压缩负载，归档头与中央目录另计。

<details>
<summary>展开全部 285 个文件及压缩大小</summary>

| 包内路径 | 压缩字节 |
|---|---:|
| `data/base-0.png` | 171,494 |
| `data/base-1.png` | 45,489 |
| `data/base-2.png` | 31,256 |
| `data/base-3.png` | 8,535 |
| `data/coast-59.png` | 1,212 |
| `data/coast-60.png` | 3,750 |
| `data/coast-61.png` | 2,159 |
| `data/coast-62.png` | 2,492 |
| `data/coast-63.png` | 11,414 |
| `data/coast-64.png` | 132 |
| `data/coast-65.png` | 1,486 |
| `data/coast-66.png` | 5,609 |
| `data/coast-67.png` | 8,548 |
| `data/coast-68.png` | 13,625 |
| `data/coast-69.png` | 132 |
| `data/coast-70.png` | 132 |
| `data/coast-71.png` | 6,636 |
| `data/coast-72.png` | 4,266 |
| `data/coast-73.png` | 14,647 |
| `data/coast-74.png` | 25,085 |
| `data/coast-75.png` | 2,823 |
| `data/coast-76.png` | 1,877 |
| `data/coast-77.png` | 3,217 |
| `data/coast-78.png` | 5,409 |
| `data/coast-79.png` | 11,548 |
| `data/coast-80.png` | 15,555 |
| `data/coast-81.png` | 7,902 |
| `data/coast-82.png` | 8,324 |
| `data/coast-83.png` | 8,333 |
| `data/coast-84.png` | 858 |
| `data/coast-85.png` | 171 |
| `data/detail-0.png` | 7,824 |
| `data/detail-1.png` | 14,544 |
| `data/detail-10.png` | 7,771 |
| `data/detail-11.png` | 7,017 |
| `data/detail-12.png` | 4,478 |
| `data/detail-13.png` | 13,273 |
| `data/detail-14.png` | 12,761 |
| `data/detail-15.png` | 10,226 |
| `data/detail-16.png` | 7,123 |
| `data/detail-17.png` | 5,529 |
| `data/detail-18.png` | 10,882 |
| `data/detail-19.png` | 3,883 |
| `data/detail-2.png` | 3,851 |
| `data/detail-20.png` | 5,078 |
| `data/detail-21.png` | 18,987 |
| `data/detail-22.png` | 14,028 |
| `data/detail-23.png` | 8,204 |
| `data/detail-24.png` | 7,740 |
| `data/detail-25.png` | 5,674 |
| `data/detail-26.png` | 8,328 |
| `data/detail-27.png` | 6,997 |
| `data/detail-28.png` | 12,842 |
| `data/detail-29.png` | 12,787 |
| `data/detail-3.png` | 7,037 |
| `data/detail-30.png` | 8,340 |
| `data/detail-31.png` | 5,234 |
| `data/detail-32.png` | 7,311 |
| `data/detail-33.png` | 8,219 |
| `data/detail-34.png` | 6,984 |
| `data/detail-35.png` | 7,016 |
| `data/detail-36.png` | 8,942 |
| `data/detail-37.png` | 8,188 |
| `data/detail-38.png` | 6,552 |
| `data/detail-39.png` | 6,401 |
| `data/detail-4.png` | 7,115 |
| `data/detail-40.png` | 7,527 |
| `data/detail-41.png` | 8,182 |
| `data/detail-42.png` | 7,790 |
| `data/detail-43.png` | 6,529 |
| `data/detail-44.png` | 9,445 |
| `data/detail-45.png` | 8,234 |
| `data/detail-46.png` | 4,782 |
| `data/detail-47.png` | 5,269 |
| `data/detail-48.png` | 8,410 |
| `data/detail-49.png` | 6,862 |
| `data/detail-5.png` | 7,347 |
| `data/detail-50.png` | 9,960 |
| `data/detail-51.png` | 8,522 |
| `data/detail-52.png` | 9,099 |
| `data/detail-53.png` | 7,425 |
| `data/detail-54.png` | 10,609 |
| `data/detail-55.png` | 5,225 |
| `data/detail-56.png` | 6,796 |
| `data/detail-57.png` | 7,442 |
| `data/detail-58.png` | 6,227 |
| `data/detail-59.png` | 8,644 |
| `data/detail-6.png` | 9,767 |
| `data/detail-60.png` | 5,630 |
| `data/detail-61.png` | 8,783 |
| `data/detail-62.png` | 10,182 |
| `data/detail-63.png` | 6,098 |
| `data/detail-64.png` | 7,156 |
| `data/detail-65.png` | 6,496 |
| `data/detail-66.png` | 9,597 |
| `data/detail-67.png` | 6,318 |
| `data/detail-68.png` | 9,192 |
| `data/detail-69.png` | 11,388 |
| `data/detail-7.png` | 7,925 |
| `data/detail-70.png` | 6,905 |
| `data/detail-71.png` | 7,582 |
| `data/detail-72.png` | 7,128 |
| `data/detail-73.png` | 8,114 |
| `data/detail-74.png` | 7,348 |
| `data/detail-75.png` | 8,642 |
| `data/detail-76.png` | 16,658 |
| `data/detail-77.png` | 12,157 |
| `data/detail-78.png` | 8,586 |
| `data/detail-79.png` | 7,850 |
| `data/detail-8.png` | 5,310 |
| `data/detail-80.png` | 7,344 |
| `data/detail-81.png` | 4,654 |
| `data/detail-82.png` | 8,628 |
| `data/detail-83.png` | 7,644 |
| `data/detail-84.png` | 7,787 |
| `data/detail-85.png` | 7,200 |
| `data/detail-86.png` | 7,134 |
| `data/detail-87.png` | 6,183 |
| `data/detail-88.png` | 6,823 |
| `data/detail-89.png` | 6,055 |
| `data/detail-9.png` | 9,323 |
| `data/detail-90.png` | 8,191 |
| `data/detail-91.png` | 4,849 |
| `data/detail-92.png` | 789 |
| `data/height-10.png` | 83,376 |
| `data/height-11.png` | 27,681 |
| `data/height-12.png` | 21,089 |
| `data/height-13.png` | 98,777 |
| `data/height-14.png` | 97,472 |
| `data/height-15.png` | 92,133 |
| `data/height-16.png` | 107,523 |
| `data/height-17.png` | 7,677 |
| `data/height-18.png` | 36,986 |
| `data/height-19.png` | 87,300 |
| `data/height-20.png` | 117,496 |
| `data/height-21.png` | 104,409 |
| `data/height-22.png` | 106,774 |
| `data/height-23.png` | 14,371 |
| `data/height-24.png` | 34,783 |
| `data/height-25.png` | 52,898 |
| `data/height-26.png` | 36,002 |
| `data/height-27.png` | 60,566 |
| `data/height-28.png` | 44,924 |
| `data/height-29.png` | 580 |
| `data/height-30.png` | 109 |
| `data/height-4.png` | 1,252 |
| `data/height-5.png` | 45,994 |
| `data/height-6.png` | 8,027 |
| `data/height-7.png` | 3,732 |
| `data/height-8.png` | 76,748 |
| `data/height-9.png` | 116,771 |
| `data/map.png` | 176,965 |
| `data/relief-almannagja.png` | 9,290 |
| `data/relief-dettifoss.png` | 5,961 |
| `data/relief-diamond-beach.png` | 5,272 |
| `data/relief-dyrholaey.png` | 12,139 |
| `data/relief-eskifjordur-harbour.png` | 2,942 |
| `data/relief-eyjafjoll.png` | 24,790 |
| `data/relief-fjadrargljufur.png` | 18,811 |
| `data/relief-gatklettur.png` | 3,912 |
| `data/relief-geysir.png` | 3,527 |
| `data/relief-godafoss.png` | 3,014 |
| `data/relief-gullfoss.png` | 5,274 |
| `data/relief-harpa.png` | 3,668 |
| `data/relief-hengifoss.png` | 9,841 |
| `data/relief-herdubreid.png` | 8,001 |
| `data/relief-husavik-harbour.png` | 4,424 |
| `data/relief-hvannadalshnukur.png` | 7,408 |
| `data/relief-keflavik-airport.png` | 1,842 |
| `data/relief-kerid.png` | 3,698 |
| `data/relief-kirkjufellsfoss.png` | 3,248 |
| `data/relief-landmannalaugar.png` | 6,593 |
| `data/relief-oxi-pass.png` | 3,998 |
| `data/relief-reynisfjall.png` | 19,765 |
| `data/relief-seljalandsfoss.png` | 10,154 |
| `data/relief-svartifoss.png` | 5,918 |
| `data/relief-vestrahorn.png` | 53,906 |
| `data/relief-vikurfjara.png` | 10,893 |
| `data/surface-31.png` | 10,292 |
| `data/surface-32.png` | 1,662 |
| `data/surface-33.png` | 3,382 |
| `data/surface-34.png` | 47,077 |
| `data/surface-35.png` | 21,343 |
| `data/surface-36.png` | 8,893 |
| `data/surface-37.png` | 38,241 |
| `data/surface-38.png` | 28,644 |
| `data/surface-39.png` | 3,777 |
| `data/surface-40.png` | 18,652 |
| `data/surface-41.png` | 40,753 |
| `data/surface-42.png` | 28,028 |
| `data/surface-43.png` | 21,390 |
| `data/surface-44.png` | 20,711 |
| `data/surface-45.png` | 41,285 |
| `data/surface-46.png` | 26,375 |
| `data/surface-47.png` | 19,637 |
| `data/surface-48.png` | 29,253 |
| `data/surface-49.png` | 37,942 |
| `data/surface-50.png` | 36,046 |
| `data/surface-51.png` | 17,574 |
| `data/surface-52.png` | 27,096 |
| `data/surface-53.png` | 17,573 |
| `data/surface-54.png` | 35,250 |
| `data/surface-55.png` | 2,656 |
| `data/surface-56.png` | 5,826 |
| `data/surface-57.png` | 7,309 |
| `data/surface-58.png` | 934 |
| `hero/akureyrarkirkja.js` | 1,046 |
| `hero/akureyrarkirkja.webp` | 3,271 |
| `hero/budakirkja.js` | 1,212 |
| `hero/budakirkja.webp` | 4,093 |
| `hero/dettifoss.js` | 37,414 |
| `hero/dettifoss.webp` | 25,430 |
| `hero/dyrholaey.js` | 49,520 |
| `hero/dyrholaey.webp` | 19,980 |
| `hero/godafoss.js` | 32,391 |
| `hero/godafoss.webp` | 17,170 |
| `hero/gullfoss.js` | 60,078 |
| `hero/gullfoss.webp` | 24,432 |
| `hero/hallgrimskirkja.js` | 3,929 |
| `hero/hallgrimskirkja.webp` | 4,639 |
| `hero/hengifoss.js` | 43,802 |
| `hero/hengifoss.webp` | 36,573 |
| `hero/ice-floe.js` | 4,832 |
| `hero/ice-floe.webp` | 10,223 |
| `hero/jokulsarlon.js` | 58,155 |
| `hero/jokulsarlon.webp` | 10,509 |
| `hero/kirkjufell.js` | 20,345 |
| `hero/kirkjufell.webp` | 10,247 |
| `hero/kirkjufellsfoss.js` | 23,376 |
| `hero/kirkjufellsfoss.webp` | 16,848 |
| `hero/reynisdrangar.js` | 26,520 |
| `hero/reynisdrangar.webp` | 8,549 |
| `hero/reynisfjall.js` | 32,440 |
| `hero/reynisfjall.webp` | 22,302 |
| `hero/seljalandsfoss.js` | 47,089 |
| `hero/seljalandsfoss.webp` | 29,842 |
| `hero/seydisfjardarkirkja.js` | 1,234 |
| `hero/seydisfjardarkirkja.webp` | 3,721 |
| `hero/skogafoss.js` | 29,710 |
| `hero/skogafoss.webp` | 29,974 |
| `hero/solheimasandur-dc3.js` | 10,222 |
| `hero/solheimasandur-dc3.webp` | 11,511 |
| `hero/spring-basin.js` | 12,040 |
| `hero/svartifoss.js` | 36,142 |
| `hero/svartifoss.webp` | 19,414 |
| `hero/vikurkirkja.js` | 1,138 |
| `hero/vikurkirkja.webp` | 3,577 |
| `index.html` | 1,276 |
| `js/events-2396d6871d.js` | 33,468 |
| `js/fleet-caff3f36bd.js` | 205,264 |
| `js/index-D4euIzkC.js` | 394,699 |
| `js/manifest-d8898cb808.js` | 14,830 |
| `js/places-62d64f2265.js` | 179,036 |
| `js/rivals-1ecd3f1952.js` | 60,115 |
| `js/rivers-b7f63f7c1a.js` | 92,020 |
| `js/roads-ab2ba8e630.js` | 625,638 |
| `js/touring-1a3b06577d.js` | 212,513 |
| `mini_tool.json` | 38 |
| `music/coast.js` | 242,758 |
| `tex/birch.webp` | 102,485 |
| `tex/cabin-lamps-preview.webp` | 3,545 |
| `tex/cabin-lamps.webp` | 86,102 |
| `tex/cloud-preview.webp` | 7,933 |
| `tex/cloud.webp` | 86,684 |
| `tex/dusk-preview.webp` | 5,047 |
| `tex/dusk.webp` | 42,237 |
| `tex/facade-0.webp` | 56,678 |
| `tex/facade-1.webp` | 40,227 |
| `tex/flora-preview.webp` | 20,406 |
| `tex/flora.webp` | 224,270 |
| `tex/ground-preview.webp` | 9,395 |
| `tex/ground.webp` | 470,152 |
| `tex/hero-cliff.webp` | 93,766 |
| `tex/hero-surfaces.webp` | 104,459 |
| `tex/hero-water-metal.webp` | 98,481 |
| `tex/horizon-ao.webp` | 125,348 |
| `tex/landmarks.webp` | 65,126 |
| `tex/lichen-preview.webp` | 2,573 |
| `tex/lichen.webp` | 210,575 |
| `tex/response-preview.webp` | 6,385 |
| `tex/response.webp` | 285,814 |
| `tex/tailgate-preview.webp` | 1,887 |
| `tex/tailgate.webp` | 13,421 |
| `tex/upland-preview.webp` | 14,293 |
| `tex/upland.webp` | 237,965 |

</details>

## 没做到的地方

M1 的机场路线生成峰值在一次完整运行中达标，后续复跑超出原门槛。逐次值见回归表及其原始记录。

未取得本轮 Apple M3 Metal 的 5,401 帧记录，不能确认中位 ≤16.7 ms 且零帧超过 33 ms。可在开放本机 Metal CDP 端口后用 `LONGROAD_PORT=5354 CDP_PORT=<端口> node tools/m5-road01.mjs` 重测，脚本先核对渲染器。冷启动数据来自指定的 CDP 模拟条件，安卓、iOS 真机尚待验证。交付止于本地发行包。
