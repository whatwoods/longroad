"""Bake the 2021 Sentinel-2 true-colour mosaic into the game's ISN93 terrain atlas."""
from concurrent.futures import ThreadPoolExecutor
from io import BytesIO
import json
from pathlib import Path
from urllib.parse import urlencode
from urllib.request import urlopen

import numpy as np
from PIL import Image
from pyproj import Transformer
from scipy.ndimage import map_coordinates

root = Path(__file__).resolve().parents[2]
cache = root / 'data-raw/sentinel-color'
cache.mkdir(exist_ok=True, parents=True)
layout = json.loads((root / 'src/world/imagery-layout.json').read_text())
island = layout['island']
to_geo = Transformer.from_crs(3057, 4326, always_xy=True)
tiles = [(lat, lon) for lat in range(63, 67) for lon in range(-25, -12)]

def fetch_map(path, bounds, w, h):
    if not path.exists():
        query = urlencode(dict(SERVICE='WMS', VERSION='1.3.0', REQUEST='GetMap', STYLES='',
                               LAYERS='esa-worldcover-s2rgbnir-10m-2021-v2_tcc', TIME='2021-01-01',
                               CRS='EPSG:4326', BBOX=','.join(map(str,bounds)),
                               WIDTH=w, HEIGHT=h, FORMAT='image/png'))
        with urlopen('https://titiler.terrascope.be/wms?' + query, timeout=100) as response:
            data = response.read()
        with Image.open(BytesIO(data)) as im:
            im.verify()
        path.write_bytes(data)
    return path

def download(tile):
    lat, lon = tile
    dense = ((lat == 63 and -23 <= lon <= -19) or (lat == 64 and -18 <= lon <= -15)
             or (lat == 65 and -20 <= lon <= -18))
    width = 1024 if dense else 384
    return fetch_map(cache / f'{lat}_{lon}.png', (lat,lon,lat+1,lon+1),width,width*2)

def detail(center):
    x,y = center
    dx,dy = layout['width']*.5, layout['height']*.5
    yy,xx = np.indices((512, 684))
    lon,lat = to_geo.transform(x-dx+(xx+.5)*dx*2/684, y+dy-(yy+.5)*dy*2/512)
    bounds = (lat.min()-.001,lon.min()-.002,lat.max()+.001,lon.max()+.002)
    path = fetch_map(cache / f'local-{x}-{y}.png', bounds, 1100, 900)
    with Image.open(path) as im:
        img = np.asarray(im.convert('RGB'))
    s,w,n,e = bounds
    p = [(n-lat)/(n-s)*900-.5,(lon-w)/(e-w)*1100-.5]
    return Image.fromarray(np.stack([map_coordinates(img[:,:,i],p,order=1) for i in range(3)],axis=2))

def project(bounds, width, height):
    west, south, east, north = bounds
    yy, xx = np.indices((height, width), dtype='float64')
    lon, lat = to_geo.transform(west+(xx+.5)*(east-west)/width, north-(yy+.5)*(north-south)/height)
    result = np.zeros((height, width, 3), np.uint8)
    for a,b in tiles:
        use = (lat >= a) & (lat < a+1) & (lon >= b) & (lon < b+1)
        if not np.any(use):
            continue
        with Image.open(cache / f'{a}_{b}.png') as im:
            source = np.asarray(im.convert('RGB'))
        h,w = source.shape[:2]
        p = [(a+1-lat[use])*h-.5, (lon[use]-b)*w-.5]
        result[use] = np.stack([map_coordinates(source[:,:,i], p, order=1, mode='nearest') for i in range(3)],axis=1)
    return Image.fromarray(result)

if __name__ == '__main__':
    with ThreadPoolExecutor(max_workers=8) as pool:
        for path in pool.map(download, tiles):
            print(path.name, flush=True)
    atlas = Image.new('RGB', (2048, 2048))
    atlas.paste(project(island, 2048, 1024))
    with ThreadPoolExecutor(max_workers=3) as pool:
        for i, im in enumerate(pool.map(detail,layout['centers'])):
            left, right = round(i%3*2048/3), round((i%3+1)*2048/3)
            atlas.paste(im.resize((right-left,512),Image.Resampling.LANCZOS),(left,1024+i//3*512))
    out = root / 'public/tex'
    atlas.save(out/'island-color.webp', quality=58, method=6)
    atlas.resize((384,384),Image.Resampling.LANCZOS).save(out/'island-color-preview.webp', quality=69)
