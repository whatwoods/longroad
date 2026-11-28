"""Pack the CC0 asphalt scan and upper hemispheres from Poly Haven into offline textures."""
from pathlib import Path
from urllib.request import urlretrieve
from PIL import Image, ImageChops

root = Path(__file__).resolve().parents[2]
cache = root/'data-raw'
out = root/'public/tex'

def asset(name, url):
    path = cache/name
    if not path.exists():
        urlretrieve('https://dl.polyhaven.org/file/ph-assets/' + url, path)
    return Image.open(path).convert('RGB')

def hemisphere(name, width):
    im = asset(name+'.jpg', 'HDRIs/extra/Tonemapped%20JPG/'+name+'.jpg')
    im = im.crop((0,0,im.width,im.height//2)).resize((width,width//4),Image.Resampling.LANCZOS)
    return ImageChops.offset(im,round(-.098*width),0)

# 晴空覆盖的屏幕面积最大，把同一张全景的经度左右半幅分行保存。
atlas = Image.new('RGB',(2048,2560))
atlas.paste(hemisphere('kloofendal_overcast_puresky',2048))
atlas.paste(hemisphere('kloppenheim_03_puresky',2048),(0,512))
clear = hemisphere('kloofendal_48d_partly_cloudy_puresky',4096).resize((4096,768),Image.Resampling.LANCZOS)
atlas.paste(clear.crop((0,0,2048,768)),(0,1024))
atlas.paste(clear.crop((2048,0,4096,768)),(0,1792))
atlas.save(out/'cloud.webp',quality=84,method=6)
atlas.resize((512,640),Image.Resampling.LANCZOS).save(out/'cloud-preview.webp',quality=77)
im = asset('asphalt_04_diff_1k.jpg','Textures/jpg/1k/asphalt_04/asphalt_04_diff_1k.jpg')
im.resize((512,512),Image.Resampling.LANCZOS).save(out/'asphalt.webp',quality=84,method=6)
