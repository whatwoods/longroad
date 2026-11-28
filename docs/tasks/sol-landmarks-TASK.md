# 任务：整理冰岛环线的地标与发现点清单

你只写一个文件：`docs/data/landmarks.json`（目录不存在就建）。**不要改其他任何文件**，另一个执行方正在同一目录里改代码。

先读 `docs/GDD.md` 的「世界」「发现与收集」两节。游戏是 1:1 真实冰岛，坐标用 WGS84 经纬度。可以联网查资料核实坐标。

## 要列的东西

1. **景点 40 个**：GDD「世界」表里的全部地标，加上其他著名的冰岛景点补到 40。覆盖八个区域（西峡湾除外），每个区域至少 3 个。例如：塞里亚兰瀑布、斯科加瀑布、雷尼斯黑沙滩和海蚀柱、迪霍拉里海岬拱门、飞机残骸、杰古沙龙冰河湖、钻石沙滩、斯卡塔菲尔、黑瀑布、羽毛峡谷、西角山（Vestrahorn）、塞济斯菲厄泽蓝教堂、黛提瀑布、众神瀑布、米湖伪火山口、纳马山地热区、阿库雷里教堂、胡萨维克、草帽山和草帽山瀑布、布迪尔黑教堂、辛格维利尔、盖希尔间歇泉、古佛斯瀑布、克里斯火山口湖、雷克雅未克大教堂、哈帕音乐厅、雷克尼斯灯塔、地热湖（不要写商业品牌名）、朗曼纳劳加、黑尔德布雷斯山等。
2. **野温泉 20 个**：真实存在、公众可去的天然温泉。
3. **荒原遗车 12 个**：放置点。不要求真实存在，选在真实的废弃农场、海滩、山谷附近，离公路 0.3–3 km、车能开到的地方。

## 每一项的字段

```json
{
  "id": "skogafoss",
  "kind": "sight | hotspring | relic",
  "region": "south",
  "name_zh": "斯科加瀑布",
  "name_is": "Skógafoss",
  "lat": 63.5321,
  "lon": -19.5114,
  "type": "waterfall | lagoon | beach | sea_stack | arch | canyon | church | lighthouse | crater | geothermal | geyser | rift | mountain | glacier | wreck | building | hotspring | relic",
  "size": { "height_m": 60, "width_m": 25 },
  "facing_deg": 0,
  "camera": { "lat": 63.5285, "lon": -19.5118, "height_m": 1.6, "heading_deg": 0, "focal_mm": 24, "hour": 21.5 },
  "note": "一句话说明画面上要看到什么"
}
```

- `region`：`capital`（雷克雅未克与雷克尼斯半岛）、`golden`、`south`、`southeast`、`eastfjords`、`north`、`snaefellsnes`、`highlands`。
- `size`、`facing_deg` 按真实情况估（瀑布的高宽、朝向是水流落下的方向）。
- `camera` 是明信片的预设机位：站在游客常拍的位置，`heading_deg` 是镜头朝向（正北 0，顺时针），`hour` 是好看的时刻（夏天）。
- 坐标精确到小数点后 4 位，自己核实，不要编。

## 交付

`docs/data/landmarks.json`（一个数组，共 72 项），以及 `docs/data/landmarks-NOTES.md`：每项坐标的依据（一行一个，写来源网站名），哪些不确定。
