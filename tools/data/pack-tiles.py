"""将发行目录的地形数据瓦片转为逐像素相同的无损 WebP。"""
import sys
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

from PIL import Image


def encode(path):
    target = path.with_suffix('.webp')
    with Image.open(path) as original:
        original.save(target, format='WEBP', lossless=True, method=5)
        with Image.open(target) as packed:
            if packed.size != original.size or packed.convert('RGB').tobytes() != original.convert('RGB').tobytes():
                raise ValueError(f'地形像素复核失败 {path.name}')
    path.unlink()


folder = Path(sys.argv[1])
with ThreadPoolExecutor(max_workers=4) as pool:
    tiles = [path for layer in ('height','detail','base','surface','coast') for path in folder.glob(layer+'-*.png')]
    list(pool.map(encode, tiles))
