import json
import math
import sys
from itertools import groupby
from pathlib import Path
from PIL import Image

points = json.load(sys.stdin)
samples = [0] * len(points)
def tile(row):
    return tuple(map(math.floor, row[1]))
for (lat, lon), rows in groupby(sorted(enumerate(points), key=tile), key=tile):
    with Image.open(Path('data-raw/dem') / f'{lat}_{lon}.tif') as image:
        data = image.load()
        for index, (y, x) in rows:
            h = data[min(image.width-1, int((x-lon)*image.width)), min(image.height-1, int((lat+1-y)*image.height))]
            samples[index] = round(max(0, h), 1)
json.dump(samples, sys.stdout)
