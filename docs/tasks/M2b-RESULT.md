# M2b 地标、城镇、车流和羊

## 实现

40 个景点均可通过 `await __g.postcard(id)` 取景。使用清单的经纬度、离地高度、地理朝向、全画幅等效焦距和夏季时刻，返回 720×405 JPEG。取景时暂停驾驶并隐藏界面，结束后恢复车辆、相机、季节和天气。20 处野温泉有岩池、矿物边缘、蒸汽和夜间微光，12 辆遗车沿用原车模管线，加上沉陷与锈蚀外观。

八处瀑布分别调整了瀑唇、宽高和岩壁。古佛斯分两级，塞里亚兰留下帘后岩凹，黑瀑布用悬垂玄武岩柱，亨吉瀑布加了红色岩层。水帘流动，瀑脚有白水和漂移水雾，日光与视线接近成虹角时，雾中出现颜色。斯特罗克尔的喷发周期为 421 秒。黑沙滩按 OSM 岸线布置碎浪，退浪留下反光湿沙。冰河湖保留近岸与远处两组浮冰，钻石沙滩另布置带裂纹的碎冰。

单独建了雷尼斯海蚀柱、两处海拱、海边柱崖、七座指定建筑与无涂装的飞机残骸。机场和渔港加了航站楼、码头及船。地标进入范围后先通过生成队列安装低模，精致档在 1.45 km 内换细模。南岸、裂谷、火口、羽毛峡谷、黑瀑布谷等地的渲染与驾驶共用局部高程。远山另保留山脊采样。

城镇沿用已有 OSM 建筑，向外围增补 944 个有建筑的 256 米网格。市中心与维克的 409 栋凹形建筑按原轮廓拆出侧翼。其余房屋按外墙方向、长宽和位置实例化。缺轮廓的聚落沿路布置，929 个 OSM 农场点用于补放房屋、仓库和马栏。精致档房屋半径 1,850 米、上限 3,200 组；流畅档 820 米、上限 750 组。屋顶随冬季变白，入夜后部分窗户亮灯。远处镇区道路收窄并降低对比度。

五种车流共用车道图，分别生成小车、露营车、货车、大巴和四驱车。按 OSM 单行方向和环岛出口行驶，弯前减速，靠右会车，玩家与其他车身用有高度判断的定向包围盒处理接触。在 41 号公路与 Strandgata 交叠处，车辆持续跟随已驶入的桥面或下层道路。3 km 之外移除。精致档首都区、1 号路、F 路分别以 18、8、2 辆为上限，流畅档减量。夏秋羊群会低头吃草，玩家接近时跑开，少数羊起始就在路面；农场围栏里放置冰岛马。

草坡加了草丘起伏、枯黄斑和坡向明暗。高地河按流向扰动法线，渡点有浅水河床、浑浊白水、石边泡沫和车后水迹。C 级拉力车降低座舱、加宽肩线、改变前风挡斜率与窗框，前灯压扁并向翼子板延伸。两车继续使用原有行驶与音频配置。

## 数据与许可

- Polar Geospatial Center 的 ArcticDEM Mosaic v4.1 提供 22 个 10 米窗口。变换到 ISN93 后按与 GLO-30 的局部中位高差对齐，边缘过渡 60 米，瀑脚、拱下、地热盆、海滩和码头有局部雕刻。原始 COG 与卫星影像均不进包，设置页已列署名及 CC BY 4.0。[ArcticDEM](https://www.pgc.umn.edu/data/arcticdem/) · [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)
- Geofabrik 冰岛切片提供建筑轮廓、农场、单行路、环岛和岸线，© OpenStreetMap contributors，ODbL 1.0。四个远山窗口沿用 Copernicus GLO-30，按 40–75 米采样。Esri World Imagery 仅用于核对坐标，未用作游戏贴图。[OSM 许可](https://www.openstreetmap.org/copyright) · [坐标复核记录](../data/landmarks-NOTES.md)
- 14 张参考图由 ImageGen 生成。12 张英雄图按清单指定机位、焦距和光照生成，另有维克航拍和首都街景。玄武岩、水帘、旧铝皮和锈蚀共用一张独立生成的材质原图，裁切缩放后打包为 512×512 WebP。[参考图](../ref/) · [材质原图](../tex-src/landmarks.png)

## 40 张明信片

| 景点 | 与参考图或实景的差距 |
| --- | --- |
| [凯夫拉维克国际机场](../../shots/m2b_postcard_keflavik-airport.jpg) | 玻璃立面和锯齿形屋顶已能辨认。前场比实景空，登机廊桥在这个角度不明显。 |
| [哈尔格林姆斯大教堂](../../shots/m2b_postcard_hallgrimskirkja.jpg) | 正面台阶状塔翼和钟塔清楚。柱束比照片粗，广场雕像的细节少。 |
| [雷克尼斯灯塔](../../shots/m2b_postcard_reykjanesviti.jpg) | 红顶白塔立在岩丘上。塔身在画面里偏小，护栏与附属房屋较少。 |
| [哈帕音乐厅](../../shots/m2b_postcard_harpa.jpg) | 倾斜的多面玻璃立面可见。重复的玻璃单元过于整齐，岸边建筑仍遮住画面左侧。 |
| [斯瓦特森吉地热湖](../../shots/m2b_postcard_svartsengi-geothermal-lagoon.jpg) | 能看到浅色水面、低矮岩岸和蒸汽。岸线比实景平直，水色偏灰。 |
| [辛格维利尔裂谷](../../shots/m2b_postcard_almannagja.jpg) | 两侧的断崖形成向东北延伸的夹道。近处碎石路不够平，断面缺少实景的大块节理。 |
| [盖希尔间歇泉](../../shots/m2b_postcard_geysir.jpg) | 硅华盆、浅蓝泉眼和蒸汽进入画面。池缘的石块偏大。镜头对着大盖希尔，定时喷发的是西南侧的斯特罗克尔。 |
| [古佛斯瀑布](../../shots/m2b_postcard_gullfoss.jpg) | 两级落差间有连续的流水平台。上级瀑唇仍太整齐，下级被观景岸遮住一部分。 |
| [克里斯火山口湖](../../shots/m2b_postcard_kerid.jpg) | 北缘俯视可见红褐色内壁和蓝绿湖。湖面边缘偏硬，火山渣的色差比照片强。 |
| [塞里亚兰瀑布](../../shots/m2b_postcard_seljalandsfoss.jpg) | 细长水柱从岩凹前落下，侧面可见阴影。照片里的水柱透光更明显，洞内层理更复杂。 |
| [斯科加瀑布](../../shots/m2b_postcard_skogafoss.jpg) | 整面水帘、两侧崖壁和瀑脚可见。实景宽度感和下游弥漫的雾更强，岩壁上的苔藓更厚。 |
| [雷尼斯黑沙滩](../../shots/m2b_postcard_reynisfjara.jpg) | 黑沙、斜向白浪和湿滩可见。镜头朝西，玄武岩柱崖位于入口另一侧；远浪重复感仍明显。 |
| [雷尼斯海蚀柱](../../shots/m2b_postcard_reynisdrangar.jpg) | 海面上能分出高低、分叉的海蚀柱。岩针仍偏规整，实景底部的海浪更厚。 |
| [迪霍拉里海岬拱门](../../shots/m2b_postcard_dyrholaey.jpg) | 海岬的洞下可见海面。两侧岩脊过尖，实景拱顶更平、更厚。 |
| [索尔黑马沙原飞机残骸](../../shots/m2b_postcard_solheimasandur-dc3.jpg) | 无涂装的破损机身、开口和翼根落在黑沙上。机身轮廓仍比照片完整，金属蒙皮缺少大面积撕裂。 |
| [维克黑沙滩](../../shots/m2b_postcard_vikurfjara.jpg) | 维克东岸黑沙占前景，远处有海蚀柱和山脚。湿沙倒影的连续性与实景有差距。 |
| [杰古沙龙冰河湖](../../shots/m2b_postcard_jokulsarlon.jpg) | 岸边有数米尺度的冰块，后方能见更远的碎冰。冰舌、条纹和密集冰群的层次比照片少。 |
| [钻石沙滩](../../shots/m2b_postcard_diamond-beach.jpg) | 黑沙上的冰块有明暗面和细裂纹。较大的冰块棱面仍规则，透射出的环境颜色弱。 |
| [斯卡塔菲尔冰川舌](../../shots/m2b_postcard_skaftafell.jpg) | 谷壁之间能看到冰川舌。远处偏平滑，缺少冰裂隙和冰碛带的细线。 |
| [黑瀑布](../../shots/m2b_postcard_svartifoss.jpg) | 水柱、悬垂六棱柱和瀑脚白水清楚。柱径与颜色的变化少于照片。 |
| [羽毛峡谷](../../shots/m2b_postcard_fjadrargljufur.jpg) | 青苔崖头、陡壁和谷底河流同框。近处苔帽棱角偏硬，谷底的蛇形弯道不够连续。 |
| [西角山](../../shots/m2b_postcard_vestrahorn.jpg) | 黑沙前景上方能分辨山脊的尖峰。近岸水洼和山体倒影不明显。 |
| [华纳达尔斯赫努克峰](../../shots/m2b_postcard_hvannadalshnukur.jpg) | 雪峰已露出营地建筑上方，前后两层山脊可分。冰盖颜色与云层仍容易混在一起。 |
| [埃斯基菲厄泽渔港](../../shots/m2b_postcard_eskifjordur-harbour.jpg) | 从突堤能看到船、仓库和岸后山坡。堤面的公路过宽，船具和渔网较少。 |
| [厄克西碎石山口](../../shots/m2b_postcard_oxi-pass.jpg) | 能看到砂石路穿过高地坡面。远处垭口轮廓较浅，实景的盘山落差更明显。 |
| [塞济斯菲厄泽蓝教堂](../../shots/m2b_postcard_seydisfjardarkirkja.jpg) | 蓝墙、浅色钟塔和入口彩虹路清楚。路面过于平整，周边木屋与街景偏少。 |
| [亨吉瀑布](../../shots/m2b_postcard_hengifoss.jpg) | 长瀑和岩壁红色夹层可辨。两岸山壁比照片光滑，红色夹层在远处较难读。 |
| [黛提瀑布](../../shots/m2b_postcard_dettifoss.jpg) | 灰白宽瀑和下游崖壁入镜。水帘横向变化偏少，水汽没有形成实景那样厚的云团。 |
| [众神瀑布](../../shots/m2b_postcard_godafoss.jpg) | 青蓝水潭上有几股并排跌水。实景的马蹄弧更宽，中间的岩岛更突出。 |
| [阿库雷里教堂](../../shots/m2b_postcard_akureyrarkirkja.jpg) | 双塔、中央长窗及坡前街区可见。前排房屋较抢眼，台阶纵深较浅。 |
| [米湖斯库图斯塔济伪火山口](../../shots/m2b_postcard_skutustadagigar.jpg) | 草地上有多个低矮的环形假火口。视平线附近的火口内壁不够清晰。 |
| [纳马山地热区](../../shots/m2b_postcard_hverir.jpg) | 硫黄色地表上有几处独立的蒸汽。实景的泥池边缘和矿物纹路更密。 |
| [胡萨维克港](../../shots/m2b_postcard_husavik-harbour.jpg) | 船身、上层舱室和桅杆位于港池前。船型变化较少，岸边仓库排得太齐。 |
| [草帽山](../../shots/m2b_postcard_kirkjufell.jpg) | 锥形山与前景跌水同框。峰顶缺少草帽山的层状岩带，河岸也比照片平直。 |
| [草帽山瀑布](../../shots/m2b_postcard_kirkjufellsfoss.jpg) | 能看到多股低瀑，山峰位于背后。瀑布在这个机位占幅较小，水阶侧面的粗糙度不足。 |
| [布迪尔黑教堂](../../shots/m2b_postcard_budakirkja.jpg) | 黑墙黑顶与浅色窗框清楚。前景的草甸、墓地石墙和实景仍有差距。 |
| [阿尔纳斯塔皮海蚀拱](../../shots/m2b_postcard_gatklettur.jpg) | 崖间的海拱已经露出，洞口后方可见海水。前景斜坡遮住了一个桥脚，洞缘较钝。 |
| [朗曼纳劳加彩山](../../shots/m2b_postcard_landmannalaugar.jpg) | 远处彩山露在黑色熔岩后的天际线，近处有山屋。彩带较淡，视野中的山体层数较少。 |
| [克约吕尔高地涉水点](../../shots/m2b_postcard_kjalvegur-ford.jpg) | 砂石路与低矮的横向河槽相交。常态水面贴近路面，明信片中的水花比行车涉水时弱。 |
| [黑尔德布雷斯山](../../shots/m2b_postcard_herdubreid.jpg) | 能看到覆雪顶部与暗色台地山腰。台肩比实景圆，侧壁垂直感仍不足。 |

## 两轮对照

第一轮暴露了瀑脚被高程遮挡、海拱被封住、海蚀柱前有房屋，以及远处聚落只有路线的问题。第二轮修剪瀑脚、补上岩壁，并扩大建筑覆盖。对照第二轮后，用卫星图与岸线校正了海边和地热区机位，保护古佛斯观景岸高程，并补上近岸浮冰。维克航拍移到真实教堂东北坡，能同时看见红顶、镇区和海蚀柱。首都街景沿 Skólavörðustígur 望向大教堂。下表每幅拼图左边是生成参考，右边是引擎截图。

| 机位 | 第一轮 | 第二轮 | 定稿 |
| --- | --- | --- | --- |
| 斯科加瀑布 | [看图](../../shots/m2b_r1_skogafoss_cmp.jpg) | [看图](../../shots/m2b_r2_skogafoss_cmp.jpg) | [看图](../../shots/m2b_final_skogafoss_cmp.jpg) |
| 塞里亚兰瀑布 | [看图](../../shots/m2b_r1_seljalandsfoss_cmp.jpg) | [看图](../../shots/m2b_r2_seljalandsfoss_cmp.jpg) | [看图](../../shots/m2b_final_seljalandsfoss_cmp.jpg) |
| 古佛斯瀑布 | [看图](../../shots/m2b_r1_gullfoss_cmp.jpg) | [看图](../../shots/m2b_r2_gullfoss_cmp.jpg) | [看图](../../shots/m2b_final_gullfoss_cmp.jpg) |
| 黛提瀑布 | [看图](../../shots/m2b_r1_dettifoss_cmp.jpg) | [看图](../../shots/m2b_r2_dettifoss_cmp.jpg) | [看图](../../shots/m2b_final_dettifoss_cmp.jpg) |
| 黑瀑布 | [看图](../../shots/m2b_r1_svartifoss_cmp.jpg) | [看图](../../shots/m2b_r2_svartifoss_cmp.jpg) | [看图](../../shots/m2b_final_svartifoss_cmp.jpg) |
| 雷尼斯海蚀柱 | [看图](../../shots/m2b_r1_reynisdrangar_cmp.jpg) | [看图](../../shots/m2b_r2_reynisdrangar_cmp.jpg) | [看图](../../shots/m2b_final_reynisdrangar_cmp.jpg) |
| 迪霍拉里海岬拱门 | [看图](../../shots/m2b_r1_dyrholaey_cmp.jpg) | [看图](../../shots/m2b_r2_dyrholaey_cmp.jpg) | [看图](../../shots/m2b_final_dyrholaey_cmp.jpg) |
| 哈尔格林姆斯大教堂 | [看图](../../shots/m2b_r1_hallgrimskirkja_cmp.jpg) | [看图](../../shots/m2b_r2_hallgrimskirkja_cmp.jpg) | [看图](../../shots/m2b_final_hallgrimskirkja_cmp.jpg) |
| 草帽山 | [看图](../../shots/m2b_r1_kirkjufell_cmp.jpg) | [看图](../../shots/m2b_r2_kirkjufell_cmp.jpg) | [看图](../../shots/m2b_final_kirkjufell_cmp.jpg) |
| 杰古沙龙冰河湖 | [看图](../../shots/m2b_r1_jokulsarlon_cmp.jpg) | [看图](../../shots/m2b_r2_jokulsarlon_cmp.jpg) | [看图](../../shots/m2b_final_jokulsarlon_cmp.jpg) |
| 盖希尔间歇泉 | [看图](../../shots/m2b_r1_geysir_cmp.jpg) | [看图](../../shots/m2b_r2_geysir_cmp.jpg) | [看图](../../shots/m2b_final_geysir_cmp.jpg) |
| 索尔黑马沙原飞机残骸 | [看图](../../shots/m2b_r1_solheimasandur-dc3_cmp.jpg) | [看图](../../shots/m2b_r2_solheimasandur-dc3_cmp.jpg) | [看图](../../shots/m2b_final_solheimasandur-dc3_cmp.jpg) |
| 维克教堂与镇区航拍 | [看图](../../shots/m2b_r1_vik-aerial_cmp.jpg) | [看图](../../shots/m2b_r2_vik-aerial_cmp.jpg) | [看图](../../shots/m2b_final_vik-aerial_cmp.jpg) |
| 雷克雅未克市中心街道 | [看图](../../shots/m2b_r1_reykjavik-street_cmp.jpg) | [看图](../../shots/m2b_r2_reykjavik-street_cmp.jpg) | [看图](../../shots/m2b_final_reykjavik-street_cmp.jpg) |

M2a 原有 22 个机位另按原位置、时刻与天气重拍，包含下列并排图。

- [s1](../../shots/m2b_final_s1_cmp.jpg) · [s2](../../shots/m2b_final_s2_cmp.jpg) · [s3](../../shots/m2b_final_s3_cmp.jpg) · [s4](../../shots/m2b_final_s4_cmp.jpg) · [r1](../../shots/m2b_final_r1_cmp.jpg) · [r2](../../shots/m2b_final_r2_cmp.jpg) · [g1](../../shots/m2b_final_g1_cmp.jpg) · [g2](../../shots/m2b_final_g2_cmp.jpg)
- [e1](../../shots/m2b_final_e1_cmp.jpg) · [e2](../../shots/m2b_final_e2_cmp.jpg) · [f1](../../shots/m2b_final_f1_cmp.jpg) · [n1](../../shots/m2b_final_n1_cmp.jpg) · [n2](../../shots/m2b_final_n2_cmp.jpg) · [w1](../../shots/m2b_final_w1_cmp.jpg) · [h1](../../shots/m2b_final_h1_cmp.jpg) · [w2](../../shots/m2b_final_w2_cmp.jpg)
- [m2_autumn](../../shots/m2b_final_m2_autumn_cmp.jpg) · [m2_rain](../../shots/m2b_final_m2_rain_cmp.jpg) · [m2_sandstorm](../../shots/m2b_final_m2_sandstorm_cmp.jpg) · [m2_fog](../../shots/m2b_final_m2_fog_cmp.jpg) · [m2_lava](../../shots/m2b_final_m2_lava_cmp.jpg) · [m2_blacksand](../../shots/m2b_final_m2_blacksand_cmp.jpg)

## 体积、帧时、内存与冷启动

发行包 9,042,305 字节（8.6234 MiB），距 8.65 MiB 上限还有 27,877 字节。音乐已逐字节与工作区文件比对。`src/gtaudio/index.js` 未改。16 张原有高程图重新无损压缩，原有像素 CRC 校验通过。路网的 351,946 个路段共享相邻端点，以双精度存储坐标和里程。下表按 ZIP 成员的实际压缩字节统计。

| ZIP 成员分组 | 压缩字节 |
| --- | ---: |
| 道路 30 米细节高程 | 2,473,143 |
| 地表、天空与地标贴图 | 1,919,158 |
| 基础高程 | 1,485,450 |
| 路网 | 616,471 |
| 地表分类 | 597,601 |
| 主程序、Three.js 与新增城镇数据 | 334,531 |
| 基础地形 | 256,774 |
| 地标局部高程与岸线 | 247,958 |
| 背景音乐 coast.js | 242,758 |
| 车辆几何 | 205,264 |
| 原有建筑与涉水点 | 179,036 |
| 其他地理资源 | 176,965 |
| 全岛岸线 | 167,342 |
| 河流 | 92,020 |
| 地理索引 | 16,192 |
| 界面图片 | 3,450 |
| 入口、样式与配置 | 1,256 |
| ZIP 文件头与目录 | 26,936 |
| 合计 | 9,042,305 |

精致档在 720×405、DPR 1 的无缓存 Headless Chrome 中运行。SwiftShader 常速驾驶 90 秒共 365 帧，中位 250.0 ms，P95 266.7 ms，P99 283.3 ms，最大 366.6 ms，364 帧超过 33 ms。采样末帧 57 次绘制，244,018 个三角形。上版 M2a2 的用户 M3 实测中位 16.7 ms、最大 17.8 ms、零帧超过 33 ms，本版尚无相同硬件实测。

首次可驾驶画面用时 4.780 秒。M2a2 在同一软件后端记录为 4.744 秒。单次加载依次完成常速和三条路线，每秒采样一次 JS 堆，峰值 168.82 MB（十进制）。常速行驶新增 0 个着色器程序，夏秋冬各切七种天气共新增 0 个。

| 路线 | 终点 | 实驶 km | 累计生成车辆 | 同时车辆峰值 | 玩家车流接触 | 车流之间回退步次 | 解算后穿模步数 | 新增着色器 | 堆峰值 MB |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 机场至维克 | 抵达 | 229.01 | 528 | 18 | 14 | 8 | 0 | 0 | 165.99 |
| 黄金圈 | 抵达 | 219.89 | 526 | 18 | 17 | 31877 | 0 | 0 | 168.82 |
| F35 高地 | 抵达 | 121.31 | 48 | 17 | 8 | 0 | 0 | 0 | 138.74 |

一次接触按车体首次相交计数。车流之间发生相交时，当前车辆退回本物理步的起点，排队会连续多步计数。穿模统计在物理步结束时仍重叠超过 12 厘米的玩家与车流车对。F35 这条完整路线含铺装进出段，车辆峰值统计覆盖全程。三条路线使用相同的车流、转向、碰撞与让行代码，驾驶模拟按 160 倍速推进。

M1 回归通过，独立冷启动 5.489 秒，地图传送后实驶 3.17 米，机场线生成任务峰值 2.5 ms。完成这次 M1 回归后，地形顶点着色器合并了接缝及坡向计算中重复的高程采样。本节的 M2a、M2b 驾驶测量和定稿截图使用这个版本。M2a 驾驶回归通过。M2b 车流与体积检查通过。

M1 检查了 27 次传送，最长 191.3 ms。三条路线静态碰撞分别为 0, 0, 0。桥栏专项测试记录 2 次接触，F35 记录 1 次驶入水面。

竖屏请求 390×844、DPR 3，每档测 36 帧 GPU 时间并弃前四帧。

| 档位 | 实际画布 | 软件 GPU 中位 ms | 纹理峰值 MB |
| --- | ---: | ---: | ---: |
| 精致 | 585×1266 | 259.33 | 104.72 |
| 流畅 | 257×557 | 41.62 | 56.20 |

## 未完成或妥协

照片里的水雾密度、海浪破碎、透明冰块与真实玻璃折射还未达到。低速近看时，瀑帘、海岸尖塔和部分冰块仍有规则的几何边缘。首都与其他城镇都有实体建筑，屋顶和立面使用有限的形状与颜色，多数建筑的层数由占地估计。车流在环岛依次放行，自动驾驶经过窄路仍有车身接触，次数见路线表。沉车、马栏及房屋摆放依据游戏地形与地图，人造细节没有逐处实地测量。塞里亚兰的水帘后留有可穿过的空间，现有游戏只提供车辆操控，没有徒步模式。地下泉洞和林内池缘在卫星图上不可见，保留了原估点。

M1 的地图与存档回归会打开界面样张后再加载驾驶页，本机在这次重复加载后读到过 239.28 MB。上表 200 MB 预算按单次加载的驾驶采样验收。

本机帧时由 SwiftShader 得出。M3 精致档 16.6 ms 和零帧超过 33 ms 留待真机复测。未加入 M3 的发现、收集与记录玩法。
