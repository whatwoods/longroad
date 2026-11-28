"""提取 ArcticDEM 小窗，对齐游戏高程基准，分米量化为两通道 PNG。"""
from pathlib import Path
import json
import math
import numpy as np
from PIL import Image
from pyproj import Transformer
import rasterio
from rasterio.transform import from_origin
from rasterio.warp import reproject, Resampling

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / "public/data"
SITES = [
    ("keflavik-airport", 63.9957, -22.6236, 65),
    ("eskifjordur-harbour", 65.07223,-14.01788, 65),
    ("husavik-harbour", 66.04552,-17.34442, 65),
    ("harpa", 64.1504,-21.9328, 65),
    ("reynisfjall", 63.4054, -19.036, 169),
    ("dyrholaey", 63.4010, -19.1247, 145),
    ("eyjafjoll", 63.534, -19.512, 161),
    ("seljalandsfoss", 63.616, -19.989, 113),
    ("almannagja", 64.2579, -21.1260, 113),
    ("vikurfjara", 63.4165, -19.0122, 113),
    ("diamond-beach", 64.0438, -16.1775, 97),
    ("gatklettur", 64.7657, -23.6216, 65),
    ("vestrahorn", 64.2740, -14.956, 209),
    ("kerid", 64.0409, -20.8846, 65),
    ("fjadrargljufur", 63.7726, -18.1737, 145),
    ("geysir", 64.3134, -20.3001, 65),
    ("gullfoss", 64.3267, -20.1216, 81),
    ("dettifoss", 65.8146, -16.3845, 81),
    ("godafoss", 65.6828, -17.5506, 65),
    ("kirkjufellsfoss", 64.9262, -23.3124, 65),
    ("hengifoss", 65.0952, -14.8895, 97),
    ("svartifoss", 64.0277, -16.9753, 81),
]
local = Transformer.from_crs(4326, 3057, always_xy=True)
polar = Transformer.from_crs(4326, 3413, always_xy=True)
manifest = []
for name, lat, lon, size in SITES:
    px, py = polar.transform(lon, lat)
    tile = f"{math.floor(py/100000)+41:02d}_{math.floor(px/100000)+41:02d}"
    url = f"https://pgc-opendata-dems.s3.us-west-2.amazonaws.com/arcticdem/mosaics/v4.1/10m/{tile}/{tile}_10m_v4.1_dem.tif"
    x, y = local.transform(lon, lat)
    west = round(x/10)*10 - (size//2)*10
    south = round(y/10)*10 - (size//2)*10
    transform = from_origin(west-5, south + size*10-5, 10, 10)
    def sample(source):
        dest = np.full((size,size), np.nan, np.float32)
        with rasterio.open(source) as ds:
            reproject(rasterio.band(ds,1), dest, dst_transform=transform, dst_crs='EPSG:3057',
                      dst_nodata=np.nan, resampling=Resampling.bilinear)
        return dest
    print(name, tile, flush=True)
    raw = sample(url)
    coarse = sample(ROOT / f"data-raw/dem/{math.floor(lat)}_{math.floor(lon)}.tif")
    offset = np.nanmedian(raw-coarse)
    if not np.isfinite(offset): raise ValueError(name)
    height = np.where(np.isfinite(raw), raw-offset, coarse)
    # 岩壁和水帘占据同一剖面，挖出瀑脚、洞后步道和海拱的净空。
    ids = {"eyjafjoll":"skogafoss"}
    records = json.loads((ROOT/"docs/data/landmarks.json").read_text())
    site = next((s for s in records if s["id"]==ids.get(name,name)), None)
    def smooth(a,b,value):
        k=np.clip((value-a)/(b-a),0,1)
        return k*k*(3-2*k)
    j,i=np.indices(height.shape)
    xx,yy=west+i*10,south+(size-1-j)*10
    coastal=name in ["harpa","eskifjordur-harbour","husavik-harbour","reynisfjall","dyrholaey","vikurfjara","diamond-beach","gatklettur"]
    coast=np.zeros_like(height)
    if coastal:
        best=np.full(height.shape,np.inf)
        for line in json.loads((ROOT/"data-raw/m2b-coast.json").read_text()):
            for (ax,ay),(bx,by) in zip(line,line[1:]):
                if max(ax,bx)<west-320 or min(ax,bx)>west+size*10+320 or max(ay,by)<south-320 or min(ay,by)>south+size*10+320: continue
                vx,vy=bx-ax,by-ay
                if vx*vx+vy*vy<.001:continue
                t=np.clip(((xx-ax)*vx+(yy-ay)*vy)/(vx*vx+vy*vy),0,1)
                d=np.hypot(xx-ax-t*vx,yy-ay-t*vy)
                closer=d<best
                coast[closer]=(np.sign(vx*(yy-ay)-vy*(xx-ax))*d)[closer]
                best=np.minimum(best,d)
        if not np.all(np.isfinite(best)):raise ValueError("缺少岸线 "+name)
        if name in ["reynisfjall","vikurfjara","diamond-beach"]:
            beach=(1-smooth(10,30,height))*(1-smooth(32,95,coast))
            height=height*(1-beach)+np.maximum(0,coast*.055)*beach
        height=np.where(coast<-3,0,height)
    if site and (site["type"]=="waterfall" or name in ["dyrholaey","gatklettur","geysir"]):
        cx,cy=local.transform(site["lon"],site["lat"])
        j,i=np.indices(height.shape)
        dx,dy=west+i*10-cx,south+(size-1-j)*10-cy
        a=math.radians(site["facing_deg"]-.906*(site["lon"]+19))
        side=dx*math.cos(a)-dy*math.sin(a)
        along=dx*math.sin(a)+dy*math.cos(a)
        h,w=site["size"]["height_m"],site["size"]["width_m"]
        if site["type"]=="waterfall":
            reach=max(35,h*2.3)
            near=(abs(side)<max(w*.45,12)) & (along>h*.35) & (along<reach)
            floor=float(np.percentile(height[near],12))
            width=max(w*.62,14)+(np.maximum(0,along)*.18)
            mask=(1-smooth(width,width+max(10,h*.25),abs(side)))*smooth(-max(18,h*.36),-6,along)*(1-smooth(reach,reach+40,along))
            if name in ["gullfoss","dettifoss"]:
                mask*=1-smooth(w*.22,w*.45,abs(side))
                px,py=local.transform(site["camera"]["lon"],site["camera"]["lat"])
                mask*=smooth(18,42,np.hypot(xx-px,yy-py))
            target=floor-.006*np.maximum(0,along)
            height=np.minimum(height,height*(1-mask)+target*mask)
            if name in ["eyjafjoll","seljalandsfoss","kirkjufellsfoss"]:
                px,py=local.transform(site["camera"]["lon"],site["camera"]["lat"])
                fx,fy=cx+math.sin(a)*h*.18,cy+math.cos(a)*h*.18
                vx,vy=fx-px,fy-py
                t=np.clip(((xx-px)*vx+(yy-py)*vy)/(vx*vx+vy*vy),0,1)
                lateral=np.hypot(xx-px-t*vx,yy-py-t*vy)
                channel=(1-smooth(5,17,lateral))*smooth(0,.13,t)
                height=np.minimum(height,height*(1-channel)+(floor-.22)*(channel))
        elif name in ["dyrholaey","gatklettur"]:
            scale=1 if name=="dyrholaey" else .35
            mask=(1-smooth(39*scale,66*scale,abs(side)))*(1-smooth(22*scale,53*scale,abs(along)))
            height=height*(1-mask)
        else:
            near=dx*dx+dy*dy<100**2
            floor=float(np.percentile(height[near],25))
            mask=1-smooth(45,100,np.hypot(dx,dy))
            height=height*(1-mask)+floor*mask
    if name in ["harpa","eskifjordur-harbour","husavik-harbour"]:
        # 雷达会读到屋顶和吊臂，靠海的硬质码头以岸线约束地面。
        blend=(1-smooth(90,180,np.hypot(xx-x,yy-y)))
        target=0.12+1.35*smooth(-2,5,coast)+np.maximum(0,coast-30)*.018
        height=height*(1-blend)+target*blend
    if name=="keflavik-airport":
        flat=float(np.nanmedian(coarse))
        mask=(1-smooth(157,232,abs(xx-x)))*(1-smooth(142,245,abs(yy-y)))
        height=height*(1-mask)+flat*mask
    code = np.rint((np.maximum(0,np.nan_to_num(height))*10)).astype(np.uint16)[::-1]
    img = np.zeros((size,size,3),np.uint8)
    img[:,:,0] = code >> 8
    img[:,:,1] = code & 255
    if coastal: img[:,:,2]=np.clip(np.rint(coast[::-1])+128,0,255).astype(np.uint8)
    Image.fromarray(img).save(OUT / f"relief-{name}.png", optimize=True)
    manifest.append(dict(name=name,x=west,y=south,size=size,coastal=coastal))
(ROOT / "src/generated/relief.json").write_text(json.dumps(manifest,indent=2)+"\n")

# 按最终崖模和河道开口裁出近景地形。
import subprocess
import sys
subprocess.run([sys.executable, str(ROOT / "tools/heroes/terrain.py")], check=True)
