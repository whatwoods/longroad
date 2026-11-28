"""按崖模外廓修整局部高程，保留观景岸和远处的原始 DEM。"""

import json, math, subprocess
from pathlib import Path
from PIL import Image
import numpy as np

root = Path(__file__).resolve().parents[2]
sites = json.loads((root / "docs/data/landmarks.json").read_text())
projection = """import {project,convergence} from './src/world/projection.js';
import fs from 'node:fs';
console.log(JSON.stringify(JSON.parse(fs.readFileSync('docs/data/landmarks.json')).filter(s=>s.camera).map(s=>
[s.id,[...project(s.lat,s.lon),Math.PI-(s.facing_deg-convergence(s.lon))*Math.PI/180,...project(s.camera.lat,s.camera.lon)]])))"""
coords = dict(
    json.loads(subprocess.check_output(["node", "--input-type=module", "-e", projection], cwd=root))
)


def ramp(lo, hi, v):
    t = np.clip((v - lo) / (hi - lo), 0, 1)
    return t * t * (3 - 2 * t)


for p in json.loads((root / "src/generated/relief.json").read_text()):
    name = p["name"]
    key = "skogafoss" if name == "eyjafjoll" else name
    s = next((s for s in sites if s["id"] == key), None)
    if not s or not (s["type"] == "waterfall" or key == "dyrholaey"):
        continue
    f = root / "public/data" / ("relief-" + name + ".png")
    img = np.array(Image.open(f).convert("RGB"))
    height = (img[:, :, 0].astype(float) * 256 + img[:, :, 1]) * 0.1
    cx, cy, a, px, py = coords[key]
    j, i = np.indices(height.shape)
    xx = p["x"] + 10 * i
    yy = p["y"] + 10 * j
    x = (xx - cx) * math.cos(a) + (yy - cy) * math.sin(a)
    z = (xx - cx) * math.sin(a) - (yy - cy) * math.cos(a)
    if key == "dyrholaey":
        mask = (1 - ramp(70, 98, abs(x))) * (1 - ramp(31, 52, abs(z)))
        sea = img[:, :, 2].astype(float) - 128
        mask = np.maximum(mask, (1 - ramp(-8, 2, sea)) * (1 - ramp(105, 178, np.hypot(x, z))))
        level = 0
    else:
        w = s["size"]["width_m"]
        h = s["size"]["height_m"]
        span = max(72, 2.8 * w, 3.7 * h)
        floor = np.min(height[(abs(x) < w * 0.5 + 10) & (z > h * 0.28) & (z < h * 0.98 + 12)])
        far = 225 if key == "skogafoss" else max(65, h * 1.9)
        mask = (
            (1 - ramp(span * 0.42, span * 0.60, abs(x)))
            * ramp(-h * 0.70, -h * 0.3, z)
            * (1 - ramp(far, far + 45, z))
        )
        if key in ["gullfoss", "dettifoss"]:
            # 在相机所在一岸保留高程，沿主槽降至瀑底。
            mask *= ramp(14, 38, np.hypot(xx - px, yy - py))
            if key == "gullfoss":
                mask *= 1 - ramp(w * 0.30, w * 0.42, abs(x))
                # 从观景岸朝下级落口切出斜向槽口，保留相机脚下岩台。
                vx, vy = cx - px, cy - py
                t = np.clip(((xx - px) * vx + (yy - py) * vy) / (vx * vx + vy * vy), 0, 1)
                side = np.hypot(xx - px - t * vx, yy - py - t * vy)
                cut = (1 - ramp(21, 46, side)) * ramp(0.04, 0.23, t)
                mask = np.maximum(mask, cut)
        level = (
            floor
            + np.maximum(0, -z) * 0.28
            + np.maximum(0, abs(x) - w * 0.49) * 0.021
            - np.maximum(z, 0) * 0.005
        )
    graded = np.minimum(height, height * (1 - mask) + level * mask)
    if key == "gullfoss":
        # 按两道斜向瀑唇和下游槽宽限制高程，岩台在水面以下相接。
        along = z - x * (.08 + .25 * np.clip((5 - z) / 47, 0, 1))
        stations = [-160, -40, 8, 40, 110, 173]
        axis = np.interp(along, stations, [-34, -17, 4, 7, 21, 33])
        half = np.interp(along, stations, [83, 76, 58, 51, 26, 22])
        bed = np.interp(along, [-175, -50, -34, 0, 14, 178], [190, 185, 172, 170, 156, 155])
        wall = np.maximum(abs(x - axis) - half, 0) * 1.7
        ends = np.maximum(-158 - along, 0) + np.maximum(along - 164, 0)
        graded = np.minimum(graded, bed + wall + ends * 1.5)
    code = np.rint(np.maximum(0, graded) * 10).astype(np.uint16)
    img[:, :, 0] = code >> 8
    img[:, :, 1] = code & 255
    Image.fromarray(img).save(f, optimize=True)

# 短瀑布两侧的天然河岸在旧裁切范围内，恢复近岸高度和瀑唇下方的岩台。
p = next(p for p in json.loads((root / "src/generated/relief.json").read_text()) if p["name"] == "kirkjufellsfoss")
f = root / "public/data/relief-kirkjufellsfoss.png"
img = np.array(Image.open(f).convert("RGB"))
j, i = np.indices(img.shape[:2])
cx, cy, a, _, _ = coords["kirkjufellsfoss"]
dx, dy = p["x"] + i * 10 - cx, p["y"] + j * 10 - cy
x, z = dx * math.cos(a) + dy * math.sin(a), dx * math.sin(a) - dy * math.cos(a)
height = (img[:, :, 0].astype(float) * 256 + img[:, :, 1]) * .1
bank = 9.3 + 8.6 * np.exp(-((x + 11) / 16) ** 2 - ((z - 27) / 10) ** 2)
shelf = 9.2 + 4.9 * (1 - ramp(-8, 2, z)) * (1 - ramp(9, 24, abs(x))) * ramp(-40, -21, z)
code = np.rint(np.maximum(height, np.maximum(bank, shelf)) * 10)
keep = (abs(x) < 42) & (abs(z) < 51)
code = np.where(keep, code, height * 10).round().astype(np.uint16)
img[:, :, 0], img[:, :, 1] = code >> 8, code & 255
Image.fromarray(img).save(f, optimize=True)
