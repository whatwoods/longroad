# 冰岛环线

《冰岛环线》是一款以冰岛真实地形和路网为基础的 3D 公路赛车游戏。沿 1 号环线自由驾驶，也可以离开公路探索高地、黑沙滩和峡湾，参加沿途赛事与挑战，收集车辆和地标明信片。

![冰岛南岸的驾驶画面](docs/art-direction/coast-road-preview.jpg)

## 本地运行

准备 Node.js 22.12 或更新版本及 pnpm，然后运行：

```sh
pnpm install --frozen-lockfile
pnpm dev
```

打开 <http://localhost:5351>。用方向键或 WASD 驾驶，空格是手刹。移动设备可使用屏幕上的触控操作。

## 构建

安装 Python 3 后运行 `pnpm build`。网页构建产物在 `dist/`，小红书小工具包在 `release/iceland-ring.zip`。

游戏代码在 `src/`，运行所需的资源和地理数据随仓库提供。开发资料在 `docs/`。地图数据、摄影素材及第三方代码的出处见 [CREDITS.md](CREDITS.md)。
