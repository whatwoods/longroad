"""将发行目录的地形数据瓦片合并成图集，再转为逐像素相同的无损 WebP。

小工具代码包限 200 个文件，所以发行包里：
- 道路细节高程每 4 张合成一张 1024 图集（按 2×2 排，序号 j 落在第 j//4 张的 j%4 格）。
- 海岸图接在同位置的高程图下方，两张同尺寸的灰度图竖着叠成一张。
- 地标局部地形按 relief.json 的顺序从上到下叠成一张 relief.png。
src/world/data.js 和 local-relief.js 在发行模式下按同样的规则算出裁剪位置。
"""
import json
import sys
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

from PIL import Image

root = Path(__file__).resolve().parents[2]


def same(a, b):
    return a.size == b.size and a.convert('RGB').tobytes() == b.convert('RGB').tobytes()


def merge(target, parts, size, mode):
    """parts 为 (源文件, x, y)。合成后逐块复核，再删除源文件。"""
    sheet = Image.new(mode, size)
    for path, x, y in parts:
        with Image.open(path) as tile:
            sheet.paste(tile.convert(mode), (x, y))
    for path, x, y in parts:
        with Image.open(path) as tile:
            if not same(sheet.crop((x, y, x + tile.width, y + tile.height)), tile):
                raise ValueError(f'图集复核失败 {path.name}')
    sheet.save(target)
    for path, _, _ in parts:
        if path != target:
            path.unlink()


def pack_detail(folder):
    files = sorted(folder.glob('detail-*.png'), key=lambda p: int(p.stem.split('-')[1]))
    if not files:
        return
    side = Image.open(files[0]).width
    for group in range(0, len(files), 4):
        members = files[group:group + 4]
        parts = [(p, (k % 2) * side, (k // 2) * side) for k, p in enumerate(members)]
        size = (side * (2 if len(members) > 1 else 1), side * (2 if len(members) > 2 else 1))
        staged = folder / f'detail-pack-{group // 4}.png'
        merge(staged, parts, size, 'L')
    for staged in folder.glob('detail-pack-*.png'):
        staged.rename(folder / staged.name.replace('detail-pack-', 'detail-'))


def pack_coast(folder):
    text = (root / 'src/generated/manifest.js').read_text()
    core = json.loads(text[text.index('{'):text.rindex('}') + 1])['core']
    heights = {tuple(entry[1:5]): i for i, entry in enumerate(core) if entry[0] == 'height'}
    for i, entry in enumerate(core):
        if entry[0] != 'coast':
            continue
        h = heights[tuple(entry[1:5])]
        height, coast = folder / f'height-{h}.png', folder / f'coast-{i}.png'
        w, rows = entry[3], entry[4]
        merge(height, [(height, 0, 0), (coast, 0, rows)], (w, rows * 2), 'L')


def pack_relief(folder):
    patches = json.loads((root / 'src/generated/relief.json').read_text())
    width = max(p['size'] for p in patches)
    parts, y = [], 0
    for p in patches:
        parts.append((folder / f"relief-{p['name']}.png", 0, y))
        y += p['size']
    merge(folder / 'relief.png', parts, (width, y), 'RGB')


def encode(path):
    target = path.with_suffix('.webp')
    with Image.open(path) as original:
        original.save(target, format='WEBP', lossless=True, method=5)
        with Image.open(target) as packed:
            if not same(packed, original):
                raise ValueError(f'地形像素复核失败 {path.name}')
    path.unlink()


folder = Path(sys.argv[1])
pack_detail(folder)
pack_coast(folder)
pack_relief(folder)
with ThreadPoolExecutor(max_workers=4) as pool:
    tiles = [path for layer in ('height', 'detail', 'base', 'surface') for path in folder.glob(layer + '-*.png')]
    list(pool.map(encode, tiles))
