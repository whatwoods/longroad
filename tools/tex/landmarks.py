from pathlib import Path
from PIL import Image, ImageOps
root = Path(__file__).resolve().parents[2]
img = Image.open(root/'docs/tex-src/landmarks.png').convert('RGB')
ImageOps.fit(img,(512,512),method=Image.Resampling.LANCZOS).save(root/'public/tex/landmarks.webp', quality=78,method=6)
