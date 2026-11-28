import json
import os
import sys
from pathlib import Path

from PIL import Image, ImageOps

stage = sys.argv[1]
label = sys.argv[2] if len(sys.argv) > 2 else "m2b"
shots = Path("shots")
size = (720, 405)

if stage == "final" and not os.environ.get("M2B_SIGHTS"):
    sites = json.loads(Path("docs/data/landmarks.json").read_text())
    for site in sites:
        if site["kind"] == "sight":
            file = shots / f"{label}_postcard_{site['id']}.jpg"
            with Image.open(file) as card:
                if card.format != "JPEG" or card.size != size:
                    raise ValueError(f"明信片格式或尺寸错误 {file}")
                card.verify()

if stage == "final" and label in ("m2b2", "m2b3") and not os.environ.get("M2B_SIGHTS"):
    for key in ["skogafoss", "reynisdrangar", "solheimasandur-dc3", "reykjavik-street"] + (["gullfoss"] if label == "m2b3" else []):
        with Image.open(shots / f"{label}_close_{key}.jpg") as near:
            if near.size != size or near.format != "JPEG":
                raise ValueError(f"近景截图尺寸或格式错误 {key}")
            near.verify()

for file in sorted(shots.glob(f"{label}_{stage}_*.jpg")):
    key = file.stem[len(f"{label}_{stage}_"):]
    if key.endswith("_cmp"):
        continue
    ref = Path("docs/ref") / f"ref_lm_{key}.png"
    if not ref.exists():
        ref = Path("docs/ref") / f"ref_{key}.png"
    with Image.open(ref) as original, Image.open(file) as rendered:
        if rendered.size != size:
            raise ValueError(f"对照截图尺寸错误 {file}")
        canvas = Image.new("RGB", (1440, 405))
        canvas.paste(ImageOps.fit(original, size), (0, 0))
        canvas.paste(rendered, (720, 0))
        canvas.save(file.with_stem(file.stem + "_cmp"), quality=89)
