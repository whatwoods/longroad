# M2a2 画面返工结果

## 实现

地表近处用苔藓熔岩、黑沙、砂石、草皮、玄武岩、流纹岩、地热黏土、雪和冰川冰九层材质。每层 512²，两张数组分别保存颜色与高度、法线 XY 与粗糙度及 AO。苔藓、黑沙和草皮各有独立原图。近处在三角格的三个角点错开采样，按高度决定相邻地类的覆盖。中远景另用 250 m 尺度的俯拍底图，叠流域色差和湿度。秋季苔藓转红褐色。数组先显示 32² 预览层，首帧之后再分帧从图片画到纵向画布，精致、均衡、流畅分别上传 512、256、128²。照片底材均由本轮 image_gen 生成，原图在 [docs/tex-src](../tex-src)，拼缝、打包和导出脚本在 [tools/tex](../../tools/tex)。

150 m 内的草、枯穗和夏季鲁冰花用带透明通道的交叉面片。距车 28 m 内加密，在苔藓地使用按照片高度塑形的四块连生苔枕，侧面和顶面分别投影，外圈用低面数岩块。碎石避开路面。两圈在边缘缩小，流畅档关闭近景实例。

山体保留 DEM 法线和沿太阳方向的山影。构建时从同源的 800 m DEM 向八个方位查询 0.8 至约 27 km 内的遮挡，烘成全岛 AO。陡坡混入层状玄武岩，缓坡和坡上局部保留草皮。晴天、阴天与低太阳角混合日景、暮色两张云图，地平线暖霭和距离雾随天气变化。冬夜保留极光。

D 租赁小车、C 拉力掀背和 B 超级吉普改用 Blender 离线网格。车身有轮拱、腰线、门缝、门把、灯腔和独立玻璃，座舱内有座椅、头枕、方向盘与仪表台。C 有尾翼，B 有升高的车身、行李架和后备胎。尾门、灯组和座椅使用生成的照片细节，车漆保留清漆、地平线反射、积泥和湿痕。对不透明车身每个采样点投 16 条半球射线，AO 随顶点色进 JS 网格。三个车型的索引、法线、坐标和四轮挂点均已解码核验。本机 Blender 5.2 的 Metal 初始化失败，成品网格用 Blender 3.6.23 的后台 OpenGL 模式导出。

实际渡点按河向流动的法线扰动砂石河床，浅处透出石头。渡点周边的内陆水也减少倒影，F224 机位能看见砂石底。米湖地热区加了赭黄、灰白矿壳和七组泥池、蒸汽。东峡湾终版取 Berufjörður 南岸实际 1 号路，向西北拍摄。冰河湖的漂冰容量从 96 增至 218，单块基础尺度从 3–25 m 增至 5–53 m，按湖域筛选，表面采样带火山灰纹的冰层。

## 纹理清单

字节取自发行 zip 中各条目的压缩大小。地表两张 1536² WebP 各含 3×3 个 512² 方格。小图同样随包提供。

| 包内纹理 | 像素 | 格式 | zip 内字节 |
| --- | ---: | --- | ---: |
| tex/cabin-lamps-preview.webp | 128×128 | WebP | 3,545 |
| tex/cabin-lamps.webp | 512×512 | WebP | 86,102 |
| tex/cloud-preview.webp | 384×192 | WebP | 7,933 |
| tex/cloud.webp | 1536×768 | WebP | 86,684 |
| tex/dusk-preview.webp | 320×160 | WebP | 5,047 |
| tex/dusk.webp | 1280×640 | WebP | 42,237 |
| tex/flora-preview.webp | 288×96 | WebP | 20,406 |
| tex/flora.webp | 1152×384 | WebP | 224,270 |
| tex/ground-preview.webp | 96×96 | WebP | 9,395 |
| tex/ground.webp | 1536×1536 | WebP | 470,152 |
| tex/horizon-ao.webp | 688×512 | WebP | 125,348 |
| tex/lichen-preview.webp | 96×96 | WebP | 2,573 |
| tex/lichen.webp | 768×768 | WebP | 210,575 |
| tex/response-preview.webp | 96×96 | WebP | 6,385 |
| tex/response.webp | 1536×1536 | WebP | 285,814 |
| tex/tailgate-preview.webp | 192×96 | WebP | 1,887 |
| tex/tailgate.webp | 768×384 | WebP | 13,421 |
| tex/upland-preview.webp | 256×256 | WebP | 14,293 |
| tex/upland.webp | 1024×1024 | WebP | 237,965 |

<details>
<summary>沿用 M2a 的数据 PNG 和界面图片，逐张列出</summary>

| 文件 | 像素 | 格式 | zip 内字节 |
| --- | ---: | --- | ---: |
| data/base-0.png | 512×384 | PNG | 171,494 |
| data/base-1.png | 176×384 | PNG | 45,489 |
| data/base-2.png | 512×128 | PNG | 31,256 |
| data/base-3.png | 176×128 | PNG | 8,535 |
| data/coast-59.png | 512×384 | PNG | 1,212 |
| data/coast-60.png | 512×384 | PNG | 3,750 |
| data/coast-61.png | 512×384 | PNG | 2,159 |
| data/coast-62.png | 512×384 | PNG | 2,492 |
| data/coast-63.png | 512×384 | PNG | 11,414 |
| data/coast-64.png | 512×384 | PNG | 132 |
| data/coast-65.png | 512×384 | PNG | 1,486 |
| data/coast-66.png | 512×384 | PNG | 5,609 |
| data/coast-67.png | 512×384 | PNG | 8,548 |
| data/coast-68.png | 512×384 | PNG | 13,625 |
| data/coast-69.png | 512×384 | PNG | 132 |
| data/coast-70.png | 512×384 | PNG | 132 |
| data/coast-71.png | 512×384 | PNG | 6,636 |
| data/coast-72.png | 192×384 | PNG | 4,266 |
| data/coast-73.png | 512×384 | PNG | 14,647 |
| data/coast-74.png | 512×384 | PNG | 25,085 |
| data/coast-75.png | 512×384 | PNG | 2,823 |
| data/coast-76.png | 512×384 | PNG | 1,877 |
| data/coast-77.png | 512×384 | PNG | 3,217 |
| data/coast-78.png | 192×384 | PNG | 5,409 |
| data/coast-79.png | 512×384 | PNG | 11,548 |
| data/coast-80.png | 512×384 | PNG | 15,555 |
| data/coast-81.png | 512×384 | PNG | 7,902 |
| data/coast-82.png | 512×384 | PNG | 8,324 |
| data/coast-83.png | 512×384 | PNG | 8,333 |
| data/coast-84.png | 512×128 | PNG | 858 |
| data/coast-85.png | 512×128 | PNG | 171 |
| data/detail-0.png | 512×512 | PNG | 22,132 |
| data/detail-1.png | 512×512 | PNG | 47,006 |
| data/detail-10.png | 512×512 | PNG | 28,337 |
| data/detail-11.png | 512×512 | PNG | 27,867 |
| data/detail-12.png | 512×512 | PNG | 18,596 |
| data/detail-13.png | 512×512 | PNG | 32,674 |
| data/detail-14.png | 512×512 | PNG | 25,834 |
| data/detail-15.png | 512×512 | PNG | 32,804 |
| data/detail-16.png | 512×512 | PNG | 24,543 |
| data/detail-17.png | 512×512 | PNG | 23,727 |
| data/detail-18.png | 512×512 | PNG | 44,860 |
| data/detail-19.png | 512×512 | PNG | 16,585 |
| data/detail-2.png | 512×512 | PNG | 14,706 |
| data/detail-20.png | 512×512 | PNG | 21,371 |
| data/detail-21.png | 512×512 | PNG | 26,333 |
| data/detail-22.png | 512×512 | PNG | 28,730 |
| data/detail-23.png | 512×512 | PNG | 29,922 |
| data/detail-24.png | 512×512 | PNG | 25,155 |
| data/detail-25.png | 512×512 | PNG | 23,467 |
| data/detail-26.png | 512×512 | PNG | 32,196 |
| data/detail-27.png | 512×512 | PNG | 24,947 |
| data/detail-28.png | 512×512 | PNG | 42,776 |
| data/detail-29.png | 512×512 | PNG | 40,209 |
| data/detail-3.png | 512×512 | PNG | 27,574 |
| data/detail-30.png | 512×512 | PNG | 30,524 |
| data/detail-31.png | 512×512 | PNG | 17,300 |
| data/detail-32.png | 512×512 | PNG | 25,968 |
| data/detail-33.png | 512×512 | PNG | 31,528 |
| data/detail-34.png | 512×512 | PNG | 28,620 |
| data/detail-35.png | 512×512 | PNG | 24,911 |
| data/detail-36.png | 512×512 | PNG | 28,947 |
| data/detail-37.png | 512×512 | PNG | 31,685 |
| data/detail-38.png | 512×512 | PNG | 25,698 |
| data/detail-39.png | 512×512 | PNG | 23,512 |
| data/detail-4.png | 512×512 | PNG | 23,035 |
| data/detail-40.png | 512×512 | PNG | 25,923 |
| data/detail-41.png | 512×512 | PNG | 25,647 |
| data/detail-42.png | 512×512 | PNG | 28,662 |
| data/detail-43.png | 512×512 | PNG | 27,333 |
| data/detail-44.png | 512×512 | PNG | 33,582 |
| data/detail-45.png | 512×512 | PNG | 32,254 |
| data/detail-46.png | 512×512 | PNG | 17,287 |
| data/detail-47.png | 512×512 | PNG | 18,751 |
| data/detail-48.png | 512×512 | PNG | 26,683 |
| data/detail-49.png | 512×512 | PNG | 25,151 |
| data/detail-5.png | 512×512 | PNG | 28,861 |
| data/detail-50.png | 512×512 | PNG | 38,896 |
| data/detail-51.png | 512×512 | PNG | 29,048 |
| data/detail-52.png | 512×512 | PNG | 32,048 |
| data/detail-53.png | 512×512 | PNG | 28,779 |
| data/detail-54.png | 512×512 | PNG | 38,545 |
| data/detail-55.png | 512×512 | PNG | 21,167 |
| data/detail-56.png | 512×512 | PNG | 25,770 |
| data/detail-57.png | 512×512 | PNG | 28,132 |
| data/detail-58.png | 512×512 | PNG | 24,755 |
| data/detail-59.png | 512×512 | PNG | 28,411 |
| data/detail-6.png | 512×512 | PNG | 26,701 |
| data/detail-60.png | 512×512 | PNG | 22,106 |
| data/detail-61.png | 512×512 | PNG | 33,397 |
| data/detail-62.png | 512×512 | PNG | 31,310 |
| data/detail-63.png | 512×512 | PNG | 22,306 |
| data/detail-64.png | 512×512 | PNG | 27,020 |
| data/detail-65.png | 512×512 | PNG | 25,253 |
| data/detail-66.png | 512×512 | PNG | 30,157 |
| data/detail-67.png | 512×512 | PNG | 27,669 |
| data/detail-68.png | 512×512 | PNG | 34,229 |
| data/detail-69.png | 512×512 | PNG | 33,123 |
| data/detail-7.png | 512×512 | PNG | 29,358 |
| data/detail-70.png | 512×512 | PNG | 25,593 |
| data/detail-71.png | 512×512 | PNG | 26,828 |
| data/detail-72.png | 512×512 | PNG | 28,887 |
| data/detail-73.png | 512×512 | PNG | 29,970 |
| data/detail-74.png | 512×512 | PNG | 32,253 |
| data/detail-75.png | 512×512 | PNG | 28,280 |
| data/detail-76.png | 512×512 | PNG | 32,156 |
| data/detail-77.png | 512×512 | PNG | 33,770 |
| data/detail-78.png | 512×512 | PNG | 25,201 |
| data/detail-79.png | 512×512 | PNG | 29,843 |
| data/detail-8.png | 512×512 | PNG | 20,825 |
| data/detail-80.png | 512×512 | PNG | 28,874 |
| data/detail-81.png | 512×512 | PNG | 17,084 |
| data/detail-82.png | 512×512 | PNG | 32,202 |
| data/detail-83.png | 512×512 | PNG | 26,255 |
| data/detail-84.png | 512×512 | PNG | 25,686 |
| data/detail-85.png | 512×512 | PNG | 25,671 |
| data/detail-86.png | 512×512 | PNG | 25,980 |
| data/detail-87.png | 512×512 | PNG | 19,845 |
| data/detail-88.png | 512×512 | PNG | 24,849 |
| data/detail-89.png | 512×512 | PNG | 20,794 |
| data/detail-9.png | 512×512 | PNG | 21,418 |
| data/detail-90.png | 512×512 | PNG | 32,739 |
| data/detail-91.png | 512×512 | PNG | 17,239 |
| data/detail-92.png | 512×512 | PNG | 1,943 |
| data/height-10.png | 512×384 | PNG | 83,376 |
| data/height-11.png | 512×384 | PNG | 27,681 |
| data/height-12.png | 512×384 | PNG | 21,089 |
| data/height-13.png | 512×384 | PNG | 98,777 |
| data/height-14.png | 512×384 | PNG | 97,472 |
| data/height-15.png | 512×384 | PNG | 92,133 |
| data/height-16.png | 512×384 | PNG | 107,523 |
| data/height-17.png | 192×384 | PNG | 7,677 |
| data/height-18.png | 512×384 | PNG | 36,986 |
| data/height-19.png | 512×384 | PNG | 87,300 |
| data/height-20.png | 512×384 | PNG | 117,496 |
| data/height-21.png | 512×384 | PNG | 104,409 |
| data/height-22.png | 512×384 | PNG | 106,774 |
| data/height-23.png | 192×384 | PNG | 14,371 |
| data/height-24.png | 512×384 | PNG | 34,783 |
| data/height-25.png | 512×384 | PNG | 52,898 |
| data/height-26.png | 512×384 | PNG | 36,002 |
| data/height-27.png | 512×384 | PNG | 60,566 |
| data/height-28.png | 512×384 | PNG | 44,924 |
| data/height-29.png | 512×128 | PNG | 580 |
| data/height-30.png | 512×128 | PNG | 109 |
| data/height-4.png | 512×384 | PNG | 1,252 |
| data/height-5.png | 512×384 | PNG | 45,994 |
| data/height-6.png | 512×384 | PNG | 8,027 |
| data/height-7.png | 512×384 | PNG | 3,732 |
| data/height-8.png | 512×384 | PNG | 76,748 |
| data/height-9.png | 512×384 | PNG | 116,771 |
| data/map.png | 688×512 | PNG | 176,965 |
| data/surface-31.png | 256×93 | PNG | 10,292 |
| data/surface-32.png | 256×33 | PNG | 1,662 |
| data/surface-33.png | 256×43 | PNG | 3,382 |
| data/surface-34.png | 256×343 | PNG | 47,077 |
| data/surface-35.png | 256×179 | PNG | 21,343 |
| data/surface-36.png | 256×80 | PNG | 8,893 |
| data/surface-37.png | 256×301 | PNG | 38,241 |
| data/surface-38.png | 256×210 | PNG | 28,644 |
| data/surface-39.png | 256×38 | PNG | 3,777 |
| data/surface-40.png | 256×156 | PNG | 18,652 |
| data/surface-41.png | 256×308 | PNG | 40,753 |
| data/surface-42.png | 256×221 | PNG | 28,028 |
| data/surface-43.png | 256×158 | PNG | 21,390 |
| data/surface-44.png | 256×169 | PNG | 20,711 |
| data/surface-45.png | 256×348 | PNG | 41,285 |
| data/surface-46.png | 256×227 | PNG | 26,375 |
| data/surface-47.png | 256×159 | PNG | 19,637 |
| data/surface-48.png | 256×235 | PNG | 29,253 |
| data/surface-49.png | 256×321 | PNG | 37,942 |
| data/surface-50.png | 256×314 | PNG | 36,046 |
| data/surface-51.png | 256×146 | PNG | 17,574 |
| data/surface-52.png | 256×225 | PNG | 27,096 |
| data/surface-53.png | 256×154 | PNG | 17,573 |
| data/surface-54.png | 256×294 | PNG | 35,250 |
| data/surface-55.png | 256×33 | PNG | 2,656 |
| data/surface-56.png | 256×61 | PNG | 5,826 |
| data/surface-57.png | 256×76 | PNG | 7,309 |
| data/surface-58.png | 256×19 | PNG | 934 |
| img/xhs-wordmark.png | 205×96 | PNG | 3,450 |

</details>

## 两轮对照

每行三个链接依次是第一轮、第二轮和终版的并排图。左边是参考，右边是 720×405 实机。第一轮已接入照片地材和日景云图，保留 M2a 的车。第二轮换车、增加近景苔枕和暮色云，检查同一机位。终版按第二轮调整侧面纹理、草丛尺度、车尾、湿滩和岸线。

| 机位 | 第一轮发现与第二轮调整 | 第二轮发现、终版调整及差距 |
| --- | --- | --- |
| 南岸 1 号路 [一](../../shots/m2a2_r1_s1_cmp.jpg) · [二](../../shots/m2a2_r2_s1_cmp.jpg) · [终](../../shots/m2a2_final_s1_cmp.jpg) | 草坡沉暗，低太阳的天空灰白，换暮色云并加强坡向光。 | 草丛太亮、车尾过方。收小草丛、补钣金和灯腔。左侧山体仍比参考圆。 |
| 维克入口 [一](../../shots/m2a2_r1_s3_cmp.jpg) · [二](../../shots/m2a2_r2_s3_cmp.jpg) · [终](../../shots/m2a2_final_s3_cmp.jpg) | 地面开始有草纹，村口仍平。换近景植被，区分崖面与草坡。 | 加中景俯拍地表，压小路边花丛。能看到村口，教堂和海蚀柱仍缺。 |
| 维克上空 [一](../../shots/m2a2_r1_s4_cmp.jpg) · [二](../../shots/m2a2_r2_s4_cmp.jpg) · [终](../../shots/m2a2_final_s4_cmp.jpg) | 海岸能辨认，远坡像色块。第二轮加强岩面与草坡分布。 | 中景看不到沟纹。加俯拍地貌，修天空接缝和爬坡的白沫。镇区仍疏，黑沙带窄。 |
| 雷克尼斯 41 号路 [一](../../shots/m2a2_r1_r1_cmp.jpg) · [二](../../shots/m2a2_r2_r1_cmp.jpg) · [终](../../shots/m2a2_final_r1_cmp.jpg) | 熔岩大多贴地，换连生苔枕。 | 苔块太大、侧面纹理拉伸。缩小网格、分面投影。远景仍缺参考里的火山锥。 |
| 低位苔藓 [一](../../shots/m2a2_r1_m2_lava_cmp.jpg) · [二](../../shots/m2a2_r2_m2_lava_cmp.jpg) · [终](../../shots/m2a2_final_m2_lava_cmp.jpg) | 平面有照片颜色，近处看不到苔团侧缘。加密近圈，用四块高低不同的苔枕。 | 块体一度挡住地平线。降低高度，增加独立细节图。深裂沟和苔毛仍弱于参考。 |
| 低位黑沙 [一](../../shots/m2a2_r1_m2_blacksand_cmp.jpg) · [二](../../shots/m2a2_r2_m2_blacksand_cmp.jpg) · [终](../../shots/m2a2_final_m2_blacksand_cmp.jpg) | 沙滩和水面灰度接近。保留沙纹，拉开近处干湿差。 | 湿滩反光弱。加局部水膜和破浪白沫。机位内仍缺海蚀柱，浪头较小。 |
| 斯科加瀑布附近 [一](../../shots/m2a2_r1_s2_cmp.jpg) · [二](../../shots/m2a2_r2_s2_cmp.jpg) · [终](../../shots/m2a2_final_s2_cmp.jpg) | 车灯和草坡都平，第二轮换模型和草卡。 | 草卡尺度抢眼，终版压低。能看清前灯，背景缺瀑布和水雾。 |
| 雷克雅未克 [一](../../shots/m2a2_r1_r2_cmp.jpg) · [二](../../shots/m2a2_r2_r2_cmp.jpg) · [终](../../shots/m2a2_final_r2_cmp.jpg) | 街道车窗与尾门缺少层次。换座舱与暮色云。 | 补车尾反光件和漆面起伏，两旁建筑仍同形。 |
| 辛格维利尔 [一](../../shots/m2a2_r1_g1_cmp.jpg) · [二](../../shots/m2a2_r2_g1_cmp.jpg) · [终](../../shots/m2a2_final_g1_cmp.jpg) | 近路砂石糊成一片。重取纹理、增加小块碎石。 | 补中景地表和车尾。公路位置正确，参考中的近岩壁与湖面缺失。 |
| 古佛斯河谷 [一](../../shots/m2a2_r1_g2_cmp.jpg) · [二](../../shots/m2a2_r2_g2_cmp.jpg) · [终](../../shots/m2a2_final_g2_cmp.jpg) | 草坡均匀，用草卡增加坡上层次。 | 降低草卡密度感，增加坡上色差。河谷可见，仍缺两级瀑布。 |
| 东南沙源平原 [一](../../shots/m2a2_r1_e1_cmp.jpg) · [二](../../shots/m2a2_r2_e1_cmp.jpg) · [终](../../shots/m2a2_final_e1_cmp.jpg) | 干沙偏单色。加强砂砾和干湿分区。 | 加入航拍沙地变化。能看到暗色平原，冰舌仍远小于参考。 |
| 冰河湖 [一](../../shots/m2a2_r1_e2_cmp.jpg) · [二](../../shots/m2a2_r2_e2_cmp.jpg) · [终](../../shots/m2a2_final_e2_cmp.jpg) | 蓝冰已经能辨认，湖岸有突兀草团。第二轮加强晚霞与冰块体积。 | 压下湖岸低处的草，保留暗砂和蓝冰倒影。浮冰仍多为相近的圆钝轮廓。 |
| 东峡湾 [一](../../shots/m2a2_r1_f1_cmp.jpg) · [二](../../shots/m2a2_r2_f1_cmp.jpg) · [终](../../shots/m2a2_final_f1_cmp.jpg) | 原机位基本看到公路和草坡，第二轮移到峡湾中段。 | 第二轮水面仍窄。终版改到南岸，近岸、公路和对岸同框。近壁仍比参考缓。 |
| 米湖地热区 [一](../../shots/m2a2_r1_n1_cmp.jpg) · [二](../../shots/m2a2_r2_n1_cmp.jpg) · [终](../../shots/m2a2_final_n1_cmp.jpg) | 矿色可见，缺少喷气。加泥池和随风升高的蒸汽。 | 蒸汽出现，但底部暗池偏小。加大尺度矿物色变，蒸汽柱仍比参考稀。 |
| 黛提河谷 [一](../../shots/m2a2_r1_n2_cmp.jpg) · [二](../../shots/m2a2_r2_n2_cmp.jpg) · [终](../../shots/m2a2_final_n2_cmp.jpg) | 能看到河水，岸坡地表模糊。换近景石块。 | 加入草坡与岩壁的大尺度差异，仍是河谷，缺少瀑布断面。 |
| 草帽山 [一](../../shots/m2a2_r1_w1_cmp.jpg) · [二](../../shots/m2a2_r2_w1_cmp.jpg) · [终](../../shots/m2a2_final_w1_cmp.jpg) | 山形容易认，山麓过平。加强坡向和暮色。 | 补山麓地表。山峰仍偏暗，前景缺参考中的溪瀑。 |
| F224 渡点 [一](../../shots/m2a2_r1_h1_cmp.jpg) · [二](../../shots/m2a2_r2_h1_cmp.jpg) · [终](../../shots/m2a2_final_h1_cmp.jpg) | 水面反射盖住部分河床。压低渡点附近反射，采样碎石底。 | 保留河床，修岸边白沫。水层厚度和车侧飞溅仍弱于参考。 |
| 米湖冬夜 [一](../../shots/m2a2_r1_w2_cmp.jpg) · [二](../../shots/m2a2_r2_w2_cmp.jpg) · [终](../../shots/m2a2_final_w2_cmp.jpg) | 极光可辨，雪地纹理和尾部细节弱。换颗粒雪和新车。 | 加尾门反光和光学纹理。灯束与雪堆仍较弱。 |
| 秋季熔岩 [一](../../shots/m2a2_r1_m2_autumn_cmp.jpg) · [二](../../shots/m2a2_r2_m2_autumn_cmp.jpg) · [终](../../shots/m2a2_final_m2_autumn_cmp.jpg) | 红褐色较平，第二轮增加体积。 | 近景苔枕太圆太亮。调整尺度和贴图方向，秋色仍偏整齐。 |
| 南岸雨路 [一](../../shots/m2a2_r1_m2_rain_cmp.jpg) · [二](../../shots/m2a2_r2_m2_rain_cmp.jpg) · [终](../../shots/m2a2_final_m2_rain_cmp.jpg) | 雾雨可辨，道路反光不足。换地表及车窗。 | 收小路边草，保留湿路掠射反光。积水和轮胎带水仍少。 |
| 风沙 [一](../../shots/m2a2_r1_m2_sandstorm_cmp.jpg) · [二](../../shots/m2a2_r2_m2_sandstorm_cmp.jpg) · [终](../../shots/m2a2_final_m2_sandstorm_cmp.jpg) | 风沙遮住远山，前景碎料模糊。补近景。 | 加入更大尺度的沙地变化。仍缺掠过路面的厚沙带。 |
| 雾峡湾 [一](../../shots/m2a2_r1_m2_fog_cmp.jpg) · [二](../../shots/m2a2_r2_m2_fog_cmp.jpg) · [终](../../shots/m2a2_final_m2_fog_cmp.jpg) | 原机位难辨水面，随 F1 调整机位。 | 终版沿南岸拍摄。能见度降低，但局部贴住山脊的云雾仍少。 |

维克五张终版共用车辆位置、朝向和焦距。[正午晴](../../shots/m2a2_final_vik_noon.jpg) · [夏夜低太阳](../../shots/m2a2_final_vik_sunset.jpg) · [小雨](../../shots/m2a2_final_vik_rain.jpg) · [雾](../../shots/m2a2_final_vik_fog.jpg) · [冬夜极光](../../shots/m2a2_final_vik_aurora.jpg)。

## 体积与运行测量

发行包 **8,412,159 字节（8.022 MiB）**。相对 M2a 新增 2,037,134 字节（1.943 MiB），距 9.5 MiB 上限还剩 1.478 MiB。归档包含 208 项，CRC 校验通过。发行模式排除了工作区并行新增的背景音乐和加载入口。

| zip 构成 | 压缩字节 |
| --- | ---: |
| 已有地理、路网和地点数据 | 6,124,429 |
| 应用代码、界面及清单 | 205,090 |
| 车模、顶点 AO、内饰和灯组 | 310,219 |
| 天空和云 | 141,901 |
| 植被、近景岩块贴图 | 457,824 |
| 地表和地形 AO | 1,149,352 |
| zip 目录及文件头 | 23,344 |

苔枕网格编入应用 JS。表中近景项列出单独的 WebP，主包里的网格没有独立 zip 条目。

帧时在 720×405、DPR 1、精致档测量。浏览器为新配置的 Headless Chrome，关闭着色器磁盘缓存，渲染后端为 ANGLE Vulkan SwiftShader。冷启动到可驾驶首帧 **4.744 s**，M1 检查独立冷启动 4.641 s。常速自动驾驶 90 秒，共 434 帧。下表同时保留用户提供的上一版 M3 真机成绩，两个后端的帧时不能直接换算。

| 版本和后端 | 中位 ms | p99 ms | 最大 ms | 超过 33 ms | 末帧绘制 / 三角形 |
| --- | ---: | ---: | ---: | ---: | ---: |
| M2a2 精致，SwiftShader | 200.1 | 250.0 | 300.0 | 433 | 50 / 163,500 |
| M2a 精致，用户 M3 | 16.7 | 18.6 | 18.7 | 0 | 53 / 约 226,000 |

竖屏按 390×844、DPR 3 请求，每档查询 36 帧 GPU 时间，弃前四帧。纹理按 WebGL 显式分配的像素格式、层数和 mip 层求和，含纹理形式的深度图、镜像和数据图。表中为该次页面加载的峰值，单位 MB 按十进制；驱动私有开销、默认帧缓冲和几何缓冲另计。

| 档位 | 实际渲染像素 | GPU 中位 ms | 纹理显存峰值 MB |
| --- | --- | ---: | ---: |
| 精致 | 585×1266 | 261.43 | 104.72 |
| 流畅 | 257×557 | 41.71 | 56.20 |

软件后端流畅档耗时为精致档的 16.0%。M2a2 的 M3 ≤16.6 ms、0 帧超过 33 ms 和两档 GPU 比例留给真机验收。

| 驾驶段 | 实测里程 km | 堆峰值 MB | 行驶期间新增程序链接 |
| --- | ---: | ---: | ---: |
| normal | 常速 90 秒 | 176.16 | 0 |
| airport-vik | 228.77 | 173.66 | 0 |
| golden-circle | 219.73 | 153.08 | 0 |
| f35 | 121.12 | 151.66 | 0 |

上表是单次加载游戏后按秒采样的驾驶堆峰值。M1 的存档恢复还会离开游戏打开 UI 样张，再次加载游戏。此时单进程调试浏览器报告两个文档，Chrome 堆读数一度达到 320.40 MB，超过 200 MB。随后浏览器自行回收至一个文档，F35 段观测到 150.79 MB。独立复现时，重新打开游戏读到 266.85 MB，执行浏览器垃圾回收后降到 129.20 MB。重复加载期间仍可能超额。三条加速路线均抵达。三季共 21 次天气切换，链接计数从 38 到 38。M1 检查的车辆切换、存档、桥栏碰撞、深水复位和渡点行驶均通过，27 次传送最慢 176.9 ms。[M1 检查](../../tools/m1-check.mjs) · [M2a 检查](../../tools/m2a-check.mjs)

## 未完成和取舍

并排看，维克航拍和黑沙滩离旅行照的差距最大。另从维克 300 m 上空复核，坡面没有明显的方格平铺，但镇区道路轮廓比地表细节更抢眼。现有高程和岸线限制了南岸崖壁、黑沙宽度和浪头形状，远处草坡仍有大块同色面。海蚀柱、教堂和主要瀑布没有在这次材质返工中建成。三车近照里，后窗能看到座椅和头枕。D 和 C 外形接近，前脸、窗框和内饰仍偏简化。画面是否通过以人工并排验收为准。

九层法线、高度、粗糙度和小尺度 AO 都从颜色与局部对比度估算。苔藓、黑沙和草皮用独立高清原图，其余六类取自 1254² 九宫格，单格裁切后重采样到 512²。为省包体，响应图先低通再存储，高度和微观 AO 降采样后量化。800 m DEM 遮蔽能表现山脚和大沟谷，覆盖不了米级阴影。流畅档使用降分辨率照片并省略草丛、花丛和近景石块。蒸汽用面向相机的粒子，渡点浅水采用河床和反射着色。云的厚薄来自两套照片和天气混合，尚无独立移动的低空雾团。
