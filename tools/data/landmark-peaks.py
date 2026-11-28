"""从游戏已有 Copernicus 原始瓦片裁出远山山脊，保留远摄时的轮廓。"""
import json
import math
from pathlib import Path
import numpy as np
from PIL import Image
from pyproj import Transformer
import rasterio
from rasterio.transform import from_origin
from rasterio.warp import reproject,Resampling

root=Path(__file__).resolve().parents[2]
data=root/"data-raw/dem"
index=root/"src/generated/relief.json"
sites=json.loads((root/"docs/data/landmarks.json").read_text())
manifest=[p for p in json.loads(index.read_text()) if "step" not in p]
forward=Transformer.from_crs(4326,3057,always_xy=True)
inverse=Transformer.from_crs(3057,4326,always_xy=True)
for id,size,step,reach in [("landmannalaugar",77,40,4200),("herdubreid",81,65,8500),
                          ("hvannadalshnukur",81,75,16000),("oxi-pass",73,45,4400)]:
    site=next(s for s in sites if s["id"]==id)
    x,y=forward.transform(site["lon"],site["lat"])
    west=round(x/step)*step-(size//2)*step
    south=round(y/step)*step-(size//2)*step
    extent=size*step
    transform=from_origin(west-step*.5,south+extent-step*.5,step,step)
    elev=np.full((size,size),np.nan,dtype=np.float32)
    corners=[inverse.transform(west+i*extent,south+j*extent) for i in [0,1] for j in [0,1]]
    for lon in range(math.floor(min(c[0] for c in corners)),math.ceil(max(c[0] for c in corners))):
        for lat in range(math.floor(min(c[1] for c in corners)),math.ceil(max(c[1] for c in corners))):
            with rasterio.open(data/f"{lat}_{lon}.tif") as tile:
                reproject(rasterio.band(tile,1),elev,dst_transform=transform,dst_crs="EPSG:3057",
                          resampling=Resampling.bilinear,dst_nodata=np.nan,init_dest_nodata=False)
    if not np.isfinite(elev).all():raise ValueError(id)
    code=np.rint(elev[::-1])*10
    image=np.zeros((size,size,3),np.uint8)
    image[:,:,0]=code.astype(np.uint16)>>8
    image[:,:,1]=code.astype(np.uint16)&255
    Image.fromarray(image).save(root/f"public/data/relief-{id}.png",optimize=True)
    manifest.append(dict(name=id,x=west,y=south,size=size,coastal=False,step=step,reach=reach))
index.write_text(json.dumps(manifest,indent=2)+"\n")
