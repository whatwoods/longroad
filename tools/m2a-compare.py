from pathlib import Path
from PIL import Image, ImageOps
import sys
stage = sys.argv[1]
label = sys.argv[2] if len(sys.argv) > 2 else "m2a"
for ref in sorted(Path('docs/ref').glob('ref_*.png')):
    name = ref.stem[4:]
    if len(sys.argv) > 3 and name not in sys.argv[3:]:
        continue
    shot = Path(f'shots/{label}_{stage}_{name}.jpg')
    with Image.open(ref) as reference, Image.open(shot) as frame:
        pair = Image.new('RGB', (1440,405))
        pair.paste(ImageOps.fit(reference,(720,405)), (0,0))
        pair.paste(frame,(720,0))
        pair.save(shot.with_stem(shot.stem+'_cmp'),quality=91)
